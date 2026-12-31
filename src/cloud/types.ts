// 和雲端講話用的型別。這一層只管「怎麼問、回了什麼」：不碰儲存、不碰畫面，
// fetch 是傳進來的。把雲端、儲存、內容接在一起的是 src/app/services/cloud.ts。
//
// 不公開的教材放在哪裡、為什麼是這一家：docs/ARCHITECTURE.md 第 18 節。

/**
 * 連不上或讀不到的原因。
 * - auth：鑰匙不對，或已經失效（被刪掉、過期）。要使用者重新登入。
 * - forbidden：鑰匙是對的，但權限不夠讀內容。
 * - missing：找不到那個教材庫，或這把鑰匙讀不到它。
 * - network：現在連不上（離線、太慢、服務暫時有問題、短時間問太多次）。過一陣子再試就好。
 * - content：回來的東西不是看得懂的資料。
 */
export type CloudProblem = 'auth' | 'forbidden' | 'missing' | 'network' | 'content';

export class CloudError extends Error {
  constructor(
    readonly kind: CloudProblem,
    message: string,
  ) {
    super(message);
    this.name = 'CloudError';
  }
}

/** 登入用的東西。只存在使用者的裝置上，只送給那一家服務。 */
export interface CloudSession {
  /** 教材庫：「帳號/名字」。 */
  repo: string;
  /** 鑰匙。不進網址、不印出來。 */
  token: string;
}

export interface CloudResponse {
  status: number;
  headers: { get(name: string): string | null };
  json(): Promise<unknown>;
}

/** 瀏覽器的 fetch 縮到這一層用得到的樣子；測試給假的。 */
export type CloudFetch = (url: string, init: { headers: Record<string, string> }) => Promise<CloudResponse>;

/** 問某個語言的那一包：沒變、沒有這個檔、或新的內容。 */
export type PackFetch =
  | { status: 'same' }
  | { status: 'none' }
  | { status: 'new'; etag: string | undefined; raw: unknown };
