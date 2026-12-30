/**
 * 內容格式的版本。pack.json 的 schemaVersion 比這個新，程式就該更新了。
 * 放在獨立的檔：執行期要用這個數字，但不能因此把 zod 的 schema 一起載進來。
 */
export const CONTENT_SCHEMA_VERSION = 1;
