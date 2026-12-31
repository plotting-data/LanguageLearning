import type { LangId } from '../core/types';
import { CloudError, type CloudFetch, type CloudResponse, type CloudSession, type PackFetch } from './types';

// 不公開的教材放在 GitHub 上一個不公開的 repo，一個語言一個檔：<lang>/pack.json。
// 站用一把只能讀那個 repo 的鑰匙（fine-grained personal access token）直接問 GitHub 的 API。
//
// 2026-12-31 實測過的（docs/ARCHITECTURE.md 第 18 節）：
// - API 允許別的網站的網頁直接呼叫，下面用到的標頭都在允許的清單裡。
// - 不帶鑰匙問不公開的 repo 是 404；亂編的鑰匙是 401。
// - 檔案沒變時回 304，不算額度。

export const GITHUB_API = 'https://api.github.com';
/** 釘住 API 的版本，GitHub 之後改預設值才不會影響到這裡。 */
const API_VERSION = '2026-03-10';

/**
 * 把使用者填的教材庫整理成「帳號/名字」。也接受整個網址（https://github.com/帳號/名字）。
 * 看不懂就回 undefined。
 */
export function parseRepo(input: string): string | undefined {
  const cleaned = input
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '');
  const match = /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100})$/.exec(cleaned);
  if (!match || match[2] === '.' || match[2] === '..') return undefined;
  return `${match[1]}/${match[2]}`;
}

/**
 * 貼上的東西像不像一把鑰匙：一長串英文、數字、底線，中間沒有空白。
 * 不像的話不送出去：裡面有中文或換行時，瀏覽器會直接拒絕送，看起來就像「連不上」，
 * 使用者會以為是網路壞了。只擋一定不對的；開頭是不是 github_pat_ 不擋，GitHub 之後可能會改。
 */
export function looksLikeKey(token: string): boolean {
  return /^[A-Za-z0-9_.-]{20,}$/.test(token);
}

/**
 * 站放在 GitHub Pages 上時，從自己的網址猜教材庫的預設值：
 * https://<帳號>.github.io/<站名>/ → <帳號>/<站名>-private。
 * 這樣公開的程式裡不用寫任何人的帳號。猜不出來就回 undefined，由使用者自己填。
 */
export function guessRepo(hostname: string, basePath: string): string | undefined {
  const owner = /^([a-z0-9-]+)\.github\.io$/i.exec(hostname)?.[1];
  const site = basePath.split('/').filter(Boolean)[0];
  if (!owner || !site) return undefined;
  return parseRepo(`${owner}/${site}-private`);
}

/**
 * 開一把新鑰匙的表單，先填好名字、不到期、「Contents：唯讀」。
 * 「只選哪一個 repo」沒辦法先填，要使用者自己選。
 */
export function newTokenUrl(): string {
  const fields: Record<string, string> = {
    name: 'language-practice-read',
    description: 'Read-only key for the language practice site',
    expires_in: 'none',
    contents: 'read',
  };
  const query = Object.entries(fields)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  return `https://github.com/settings/personal-access-tokens/new?${query}`;
}

function headers(token: string, accept: string, etag?: string): Record<string, string> {
  return {
    Accept: accept,
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': API_VERSION,
    ...(etag !== undefined ? { 'If-None-Match': etag } : {}),
  };
}

async function ask(fetchImpl: CloudFetch, url: string, init: { headers: Record<string, string> }): Promise<CloudResponse> {
  try {
    return await fetchImpl(url, init);
  } catch {
    throw new CloudError('network', '現在連不上雲端。');
  }
}

/** 短時間問太多次：GitHub 用 403 或 429 回，附上額度用完或多久後再試。這是暫時的，不是鑰匙的問題。 */
function isRateLimited(response: CloudResponse): boolean {
  return response.status === 429 || response.headers.get('retry-after') !== null || response.headers.get('x-ratelimit-remaining') === '0';
}

/** 200、304、404 以外的回應 → 對應的原因。 */
function failure(response: CloudResponse): CloudError {
  if (response.status === 401) return new CloudError('auth', '這把鑰匙不對，或已經失效。');
  if (isRateLimited(response)) return new CloudError('network', '短時間問了太多次，過一陣子再試。');
  if (response.status === 403) return new CloudError('forbidden', '這把鑰匙的權限不夠讀內容。');
  return new CloudError('network', `雲端現在沒有正常回應（${response.status}）。`);
}

function repoUrl(repo: string): string {
  const [owner = '', name = ''] = repo.split('/');
  return `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
}

/**
 * 這把鑰匙讀不讀得到這個教材庫。讀得到就安靜地結束，讀不到就丟 CloudError。
 * 不公開的 repo 對沒有權限的人一律是 404，所以「名字打錯」和「鑰匙讀不到它」分不出來。
 */
export async function checkAccess(fetchImpl: CloudFetch, session: CloudSession): Promise<void> {
  const response = await ask(fetchImpl, repoUrl(session.repo), { headers: headers(session.token, 'application/vnd.github+json') });
  if (response.status === 200) return;
  if (response.status === 404) throw new CloudError('missing', '找不到這個教材庫，或這把鑰匙讀不到它。');
  throw failure(response);
}

/**
 * 問某個語言的那一包。etag 是上次拿到的版本記號：沒變就回 same，不重抓。
 * 404 回 none：可能是這個語言還沒有教材，也可能是整個教材庫讀不到了，由呼叫端用 checkAccess 分。
 */
export async function fetchPack(fetchImpl: CloudFetch, session: CloudSession, lang: LangId, etag?: string): Promise<PackFetch> {
  const url = `${repoUrl(session.repo)}/contents/${lang}/pack.json`;
  // raw：直接回檔案內容，不包一層 base64；檔案到 100 MB 都行。
  const response = await ask(fetchImpl, url, { headers: headers(session.token, 'application/vnd.github.raw+json', etag) });
  if (response.status === 304) return { status: 'same' };
  if (response.status === 404) return { status: 'none' };
  if (response.status !== 200) throw failure(response);
  let raw: unknown;
  try {
    raw = await response.json();
  } catch {
    throw new CloudError('content', '雲端的教材不是正確的 JSON。');
  }
  return { status: 'new', etag: response.headers.get('etag') ?? undefined, raw };
}
