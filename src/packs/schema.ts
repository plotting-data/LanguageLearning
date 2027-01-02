import type { Issue } from '../content/schema/base';
import type { LangId } from '../core/types';
import { DE_LEGACY_PRIVATE_IDS } from './de/consts';
import { validateDe, validateDePrivate, type PrivateReport } from './de/schema';
import { validateEn } from './en/schema';
import { validateFr } from './fr/schema';

// 每個語言包的驗證入口。scripts/validate-content.ts 和測試都走這裡。
// 加新語言時在這裡登記。

export type PackValidator = (files: Record<string, unknown>) => Issue[];

export const VALIDATORS: Partial<Record<LangId, PackValidator>> = {
  de: (files) => validateDe(files).issues,
  fr: (files) => validateFr(files).issues,
  en: (files) => validateEn(files).issues,
};

/**
 * 不公開的那一包的檢查：放上雲端之前，和公開的內容合起來跑同一套。
 * publicFiles 是公開的 content/<lang>，raw 是那一包，file 是回報問題時用的檔名。
 */
export type PrivateValidator = (publicFiles: Record<string, unknown>, raw: unknown, file?: string) => PrivateReport;

export const PRIVATE_VALIDATORS: Partial<Record<LangId, PrivateValidator>> = {
  de: validateDePrivate,
};

/**
 * 每個語言從公開內容拿掉、留給不公開那一包用的舊 id（鍵是型態）。
 * 公開的 content/ 不能再用它們。
 */
export const LEGACY_PRIVATE_IDS: Partial<Record<LangId, Readonly<Record<string, RegExp>>>> = {
  de: DE_LEGACY_PRIVATE_IDS,
};
