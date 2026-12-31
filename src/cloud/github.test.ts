import { describe, expect, it } from 'vitest';
import { GITHUB_API, checkAccess, fetchPack, guessRepo, looksLikeKey, newTokenUrl, parseRepo } from './github';
import { CloudError, type CloudFetch, type CloudResponse } from './types';

// 和 GitHub 講話的那一層。fetch 是假的：只看送出去的網址與標頭、各種回應怎麼解讀。

const SESSION = { repo: 'someone/site-private', token: 'not-a-real-key' };

function response(status: number, body?: unknown, headers: Record<string, string> = {}): CloudResponse {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    status,
    headers: { get: (name) => lower[name.toLowerCase()] ?? null },
    json: async () => {
      if (body === undefined) throw new Error('no body');
      return body;
    },
  };
}

function recorder(reply: CloudResponse | Error) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const fetchImpl: CloudFetch = async (url, init) => {
    calls.push({ url, headers: init.headers });
    if (reply instanceof Error) throw reply;
    return reply;
  };
  return { calls, fetchImpl };
}

async function kindOf(work: Promise<unknown>): Promise<string> {
  try {
    await work;
    return 'ok';
  } catch (error) {
    return error instanceof CloudError ? error.kind : `other: ${String(error)}`;
  }
}

describe('教材庫的名字', () => {
  it('「帳號/名字」原樣；前後的空白、整個網址、結尾的 .git 和斜線都整理掉', () => {
    expect(parseRepo('someone/site-private')).toBe('someone/site-private');
    expect(parseRepo('  someone/site-private  ')).toBe('someone/site-private');
    expect(parseRepo('https://github.com/someone/site-private')).toBe('someone/site-private');
    expect(parseRepo('https://github.com/someone/site-private.git')).toBe('someone/site-private');
    expect(parseRepo('someone/site-private/')).toBe('someone/site-private');
    expect(parseRepo('Some-One/My.Repo_1')).toBe('Some-One/My.Repo_1');
  });

  it('看不懂的不收：少一段、多一段、有空白、有奇怪的字', () => {
    for (const bad of ['', 'someone', 'someone/', '/repo', 'a/b/c', 'some one/repo', 'someone/re po', 'someone/..', '-bad/repo', 'someone/repo?x=1', 'https://example.org/a/b']) {
      expect(parseRepo(bad), bad).toBeUndefined();
    }
  });

  it('貼上的東西像不像鑰匙：中文、空白、換行、太短的都不像', () => {
    expect(looksLikeKey(`github_pat_${'A1b2'.repeat(20)}`)).toBe(true);
    expect(looksLikeKey('貼上鑰匙')).toBe(false);
    expect(looksLikeKey('')).toBe(false);
    expect(looksLikeKey('github_pat_')).toBe(false);
    expect(looksLikeKey(`github_pat_${'A1b2'.repeat(10)}\n${'A1b2'.repeat(10)}`)).toBe(false);
    expect(looksLikeKey(`github_pat_ ${'A1b2'.repeat(20)}`)).toBe(false);
    expect(looksLikeKey('https://github.com/settings/personal-access-tokens')).toBe(false);
  });

  it('在 GitHub Pages 上從自己的網址猜預設值；別的地方猜不出來', () => {
    expect(guessRepo('someone.github.io', '/MySite/')).toBe('someone/MySite-private');
    expect(guessRepo('localhost', '/')).toBeUndefined();
    expect(guessRepo('someone.github.io', '/')).toBeUndefined();
    expect(guessRepo('example.org', '/MySite/')).toBeUndefined();
  });

  it('開新鑰匙的連結先填好：唯讀、不到期；裡面沒有任何人的帳號', () => {
    const url = new URL(newTokenUrl());
    expect(url.origin + url.pathname).toBe('https://github.com/settings/personal-access-tokens/new');
    expect(url.searchParams.get('contents')).toBe('read');
    expect(url.searchParams.get('expires_in')).toBe('none');
    expect([...url.searchParams.keys()].sort()).toEqual(['contents', 'description', 'expires_in', 'name']);
  });
});

describe('這把鑰匙讀不讀得到教材庫', () => {
  it('讀得到：問的是那個 repo，鑰匙放在標頭，不在網址裡', async () => {
    const { calls, fetchImpl } = recorder(response(200, { private: true }));
    await checkAccess(fetchImpl, SESSION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${GITHUB_API}/repos/someone/site-private`);
    expect(calls[0]?.url).not.toContain(SESSION.token);
    expect(calls[0]?.headers.Authorization).toBe(`Bearer ${SESSION.token}`);
    expect(calls[0]?.headers['X-GitHub-Api-Version']).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('各種讀不到分得出原因', async () => {
    expect(await kindOf(checkAccess(recorder(response(401)).fetchImpl, SESSION))).toBe('auth');
    expect(await kindOf(checkAccess(recorder(response(404)).fetchImpl, SESSION))).toBe('missing');
    expect(await kindOf(checkAccess(recorder(response(403)).fetchImpl, SESSION))).toBe('forbidden');
    expect(await kindOf(checkAccess(recorder(response(500)).fetchImpl, SESSION))).toBe('network');
    expect(await kindOf(checkAccess(recorder(new TypeError('Failed to fetch')).fetchImpl, SESSION))).toBe('network');
  });

  it('短時間問太多次是暫時的，不當成鑰匙的問題', async () => {
    expect(await kindOf(checkAccess(recorder(response(403, undefined, { 'x-ratelimit-remaining': '0' })).fetchImpl, SESSION))).toBe('network');
    expect(await kindOf(checkAccess(recorder(response(403, undefined, { 'Retry-After': '60' })).fetchImpl, SESSION))).toBe('network');
    expect(await kindOf(checkAccess(recorder(response(429)).fetchImpl, SESSION))).toBe('network');
  });
});

describe('問某個語言的那一包', () => {
  it('新的內容：回內容和版本記號；要的是原始內容', async () => {
    const { calls, fetchImpl } = recorder(response(200, { format: 'langapp.private' }, { ETag: '"abc"' }));
    expect(await fetchPack(fetchImpl, SESSION, 'de')).toEqual({ status: 'new', etag: '"abc"', raw: { format: 'langapp.private' } });
    expect(calls[0]?.url).toBe(`${GITHUB_API}/repos/someone/site-private/contents/de/pack.json`);
    expect(calls[0]?.headers.Accept).toBe('application/vnd.github.raw+json');
    expect(calls[0]?.headers['If-None-Match']).toBeUndefined();
  });

  it('帶上次的版本記號；沒變就不重抓', async () => {
    const { calls, fetchImpl } = recorder(response(304));
    expect(await fetchPack(fetchImpl, SESSION, 'de', '"abc"')).toEqual({ status: 'same' });
    expect(calls[0]?.headers['If-None-Match']).toBe('"abc"');
  });

  it('沒有這個檔', async () => {
    expect(await fetchPack(recorder(response(404)).fetchImpl, SESSION, 'ja')).toEqual({ status: 'none' });
  });

  it('鑰匙失效、權限不夠、連不上、回來的不是 JSON', async () => {
    expect(await kindOf(fetchPack(recorder(response(401)).fetchImpl, SESSION, 'de'))).toBe('auth');
    expect(await kindOf(fetchPack(recorder(response(403)).fetchImpl, SESSION, 'de'))).toBe('forbidden');
    expect(await kindOf(fetchPack(recorder(response(502)).fetchImpl, SESSION, 'de'))).toBe('network');
    expect(await kindOf(fetchPack(recorder(new Error('offline')).fetchImpl, SESSION, 'de'))).toBe('network');
    expect(await kindOf(fetchPack(recorder(response(200)).fetchImpl, SESSION, 'de'))).toBe('content');
  });
});
