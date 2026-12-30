import type { LangId } from '../core/types';
import type { PackMeta } from './schema/shared';
import { CONTENT_SCHEMA_VERSION } from './version';

// 執行期載入 content/<lang>/<file>.json。
// 網址一律從 BASE_URL 組出來（GitHub Pages 是子路徑）。
// 內容在建置時已經過 zod 驗證，這裡不再驗一次，只檢查格式版本。

export type ContentErrorKind = 'network' | 'version' | 'shape';

export class ContentError extends Error {
  constructor(
    readonly kind: ContentErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'ContentError';
  }
}

export type FetchLike = (url: string, init?: { cache?: RequestCache }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export function contentUrl(baseUrl: string, lang: LangId, file: string): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${base}content/${lang}/${file}.json`;
}

export async function fetchContent(baseUrl: string, lang: LangId, file: string, fetchImpl: FetchLike): Promise<unknown> {
  const url = contentUrl(baseUrl, lang, file);
  let response: Awaited<ReturnType<FetchLike>>;
  try {
    // no-cache：每次都跟伺服器確認有沒有新版（沒變就回 304）。離線時由 Service Worker 回快取。
    response = await fetchImpl(url, { cache: 'no-cache' });
  } catch {
    throw new ContentError('network', '載入內容失敗。沒有網路，也還沒有離線的版本。');
  }
  if (!response.ok) throw new ContentError('network', `載入內容失敗（${file}.json：${response.status}）。`);
  try {
    return await response.json();
  } catch {
    throw new ContentError('shape', `${file}.json 不是正確的 JSON。`);
  }
}

/** pack.json 的格式版本要是這個程式認得的。比較新就表示程式該更新了。 */
export function checkPackMeta(raw: unknown, lang: LangId): PackMeta {
  if (!raw || typeof raw !== 'object') throw new ContentError('shape', 'pack.json 的形狀不對。');
  const meta = raw as Partial<PackMeta>;
  const version = Number(meta.schemaVersion);
  if (!Number.isInteger(version)) throw new ContentError('shape', 'pack.json 沒有 schemaVersion。');
  if (version > CONTENT_SCHEMA_VERSION) {
    throw new ContentError('version', '內容比這個版本的程式新。請重新整理，讓程式更新到最新版。');
  }
  if (version < CONTENT_SCHEMA_VERSION) {
    throw new ContentError('version', '離線存的內容是舊格式。請連上網路再打開一次。');
  }
  if (meta.lang !== lang || !Array.isArray(meta.themes)) throw new ContentError('shape', 'pack.json 的形狀不對。');
  return meta as PackMeta;
}

export function asItemArray<T>(raw: unknown, file: string): T[] {
  if (!Array.isArray(raw)) throw new ContentError('shape', `${file}.json 的最外層要是陣列。`);
  return raw as T[];
}
