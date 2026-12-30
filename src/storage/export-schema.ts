import { z } from 'zod';
import { EXPORT_FORMAT, EXPORT_VERSION, type ExportFile } from '../core/transfer';
import {
  LANG_IDS,
  type Attempt,
  type Flag,
  type ItemState,
  type PackState,
  type RoundRecord,
  type Settings,
  type Touch,
} from '../core/types';

// 匯入檔的驗證。匯入檔是外來的檔案，一定要先過這裡才能交給 StorageAdapter.importAll。

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Lang = z.enum(LANG_IDS);
const Status = z.enum(['weak', 'known']);
const Text = z.string().min(1);

const ItemStateSchema: z.ZodType<ItemState> = z.object({
  lang: Lang,
  itemId: Text,
  axis: z.enum(['say', 'read']),
  status: Status,
  reps: z.number().int().min(0).max(7),
  due: Day,
  retired: Day.optional(),
  lastCorrect: Day.optional(),
  lastSeen: Day,
  statusSince: Day,
  statusFrom: z.enum(['new', 'weak', 'known']),
  variants: z.record(z.string(), z.object({ at: Day, ok: z.boolean() })).optional(),
  updatedAt: Text,
});

const AttemptSchema: z.ZodType<Attempt> = z.object({
  id: Text,
  lang: Lang,
  itemId: Text,
  drill: Text,
  variant: z.string().optional(),
  ok: z.boolean(),
  typed: z.string(),
  expected: z.string(),
  at: Text,
  day: Day,
  roundId: z.string().optional(),
  overridden: Status.optional(),
  fresh: z.literal(true).optional(),
});

const RoundSchema: z.ZodType<RoundRecord> = z.object({
  id: Text,
  lang: Lang,
  at: Text,
  day: Day,
  source: z.enum(['due', 'scope', 'retest', 'exam']),
  scopeLabel: z.string(),
  drills: z.array(z.string()),
  total: z.number().int().min(0),
  correct: z.number().int().min(0),
  itemIds: z.array(z.string()),
  legacy: z.literal(true).optional(),
});

const FlagSchema: z.ZodType<Flag> = z.object({ lang: Lang, itemId: Text, text: z.string(), at: Text });

const PackStateSchema: z.ZodType<PackState> = z.object({
  lang: Lang,
  kind: Text,
  id: Text,
  value: z.unknown(),
  updatedAt: Text,
});

const TouchSchema: z.ZodType<Touch> = z.object({
  lang: Lang,
  day: Day,
  how: z.enum(['tick', 'open']),
  at: Text,
});

const SettingsSchema: z.ZodType<Partial<Settings>> = z.object({
  schedule: z.record(z.string(), z.union([Lang, z.literal('flex')])).optional(),
  anchor: z.string().optional(),
  oldPages: z.partialRecord(Lang, z.string()).optional(),
  voices: z.partialRecord(Lang, z.string()).optional(),
  rate: z.union([z.literal(0.75), z.literal(1), z.literal(1.25)]).optional(),
  speakAnswer: z.boolean().optional(),
  theme: z.enum(['auto', 'light', 'dark']).optional(),
});

const ExportFileSchema = z.object({
  format: z.literal(EXPORT_FORMAT),
  version: z.number().int().min(1),
  exportedAt: z.string(),
  appVersion: z.string(),
  data: z.object({
    itemStates: z.array(ItemStateSchema).default([]),
    attempts: z.array(AttemptSchema).default([]),
    rounds: z.array(RoundSchema).default([]),
    flags: z.array(FlagSchema).default([]),
    packStates: z.array(PackStateSchema).default([]),
    touches: z.array(TouchSchema).default([]),
    settings: SettingsSchema.default({}),
  }),
  legacy: z.record(z.string(), z.unknown()).optional(),
});

export type ParseFailure = 'not-json' | 'not-export' | 'too-new' | 'invalid';

export type ParseResult =
  | { ok: true; file: ExportFile }
  | { ok: false; reason: ParseFailure; message: string };

/**
 * 把舊版的匯出檔升到現在的版本。
 * 版本 1 → 2 只是多了可以不寫的欄位、階數的上限變大，舊檔原樣就是合格的版本 2，沒有要轉的。
 */
function upgrade(raw: Record<string, unknown>): Record<string, unknown> {
  return raw;
}

/** 檢查版本與形狀。text 是檔案內容。 */
export function parseExportText(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-json', message: '這不是 JSON 檔。' };
  }
  return parseExportFile(raw);
}

export function parseExportFile(raw: unknown): ParseResult {
  if (!raw || typeof raw !== 'object' || (raw as { format?: unknown }).format !== EXPORT_FORMAT) {
    return { ok: false, reason: 'not-export', message: '這不是這個站的匯出檔。' };
  }
  const version = (raw as { version?: unknown }).version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, reason: 'invalid', message: '匯出檔沒有版本號。' };
  }
  if (version > EXPORT_VERSION) {
    return {
      ok: false,
      reason: 'too-new',
      message: `這個檔是版本 ${version}，比這個站認得的版本 ${EXPORT_VERSION} 新。請先更新這個站再匯入。`,
    };
  }
  const parsed = ExportFileSchema.safeParse(upgrade(raw as Record<string, unknown>));
  if (!parsed.success) {
    const first = parsed.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join('.') || '（最外層）'}：${i.message}`)
      .join('；');
    return { ok: false, reason: 'invalid', message: `匯出檔的內容不對。${first}` };
  }
  return { ok: true, file: { ...parsed.data, version: EXPORT_VERSION } as ExportFile };
}
