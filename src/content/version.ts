/**
 * 內容格式的版本。pack.json 的 schemaVersion 比這個新，程式就該更新了。
 * 放在獨立的檔：執行期要用這個數字，但不能因此把 zod 的 schema 一起載進來。
 */
export const CONTENT_SCHEMA_VERSION = 1;

/**
 * 不公開的那一包（登入後從雲端抓的教材）的格式名稱與版本。
 * 版本比這個新，表示程式該更新了：裝置不套用那一包，留著上一份。
 */
export const PRIVATE_PACK_FORMAT = 'langapp.private';
export const PRIVATE_PACK_VERSION = 1;
