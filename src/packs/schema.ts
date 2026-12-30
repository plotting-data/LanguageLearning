import type { Issue } from '../content/schema/base';
import type { LangId } from '../core/types';
import { validateDe } from './de/schema';

// 每個語言包的驗證入口。scripts/validate-content.ts 和測試都走這裡。
// 加新語言時在這裡登記。

export type PackValidator = (files: Record<string, unknown>) => Issue[];

export const VALIDATORS: Partial<Record<LangId, PackValidator>> = {
  de: (files) => validateDe(files).issues,
};
