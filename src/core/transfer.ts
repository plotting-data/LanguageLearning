import { GLOSS_LOG_KIND, mergeGlossLogs, readGlossLog } from './coverage';
import { PLAN_STATE_KIND, readPlanProgress, type PlanDone } from './plan';
import { TEXT_LOG_KIND, mergeTextLogs, readTextLog } from './reading';
import type { Attempt, Flag, ItemState, PackState, RoundRecord, Settings, Touch } from './types';

// 匯出檔的形狀，以及「合併」匯入的規則。全是純函式。

export const EXPORT_FORMAT = 'langapp.export';
/**
 * 版本 2（1C）：每題狀態的階數到 7、多了 retired；作答紀錄多了 fresh；設定多了 anchor、oldPages。
 * 版本 1 的檔不用轉換就能讀。舊版的站遇到版本 2 的檔會請使用者先更新。
 */
export const EXPORT_VERSION = 2;

export interface ExportData {
  itemStates: ItemState[];
  attempts: Attempt[];
  rounds: RoundRecord[];
  flags: Flag[];
  packStates: PackState[];
  touches: Touch[];
  settings: Partial<Settings>;
}

export interface ExportFile {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  appVersion: string;
  data: ExportData;
  /** 舊頁面帶過來、沒有逐題資料的東西（例如各練習的累計數字），原樣保存。 */
  legacy?: Record<string, unknown>;
}

export type ImportMode = 'replace' | 'merge';

export interface DataCounts {
  itemStates: number;
  attempts: number;
  rounds: number;
  flags: number;
  packStates: number;
  touches: number;
}

export interface ImportReport {
  mode: ImportMode;
  /** 匯入檔裡有幾筆。 */
  incoming: DataCounts;
  /** 匯入後站裡有幾筆。 */
  result: DataCounts;
}

export function emptyData(): ExportData {
  return { itemStates: [], attempts: [], rounds: [], flags: [], packStates: [], touches: [], settings: {} };
}

export function countData(data: ExportData): DataCounts {
  return {
    itemStates: data.itemStates.length,
    attempts: data.attempts.length,
    rounds: data.rounds.length,
    flags: data.flags.length,
    packStates: data.packStates.length,
    touches: data.touches.length,
  };
}

function mergeBy<T>(local: readonly T[], incoming: readonly T[], key: (x: T) => string, pick: (a: T, b: T) => T): T[] {
  const map = new Map<string, T>();
  for (const x of local) map.set(key(x), x);
  for (const y of incoming) {
    const k = key(y);
    const x = map.get(k);
    map.set(k, x === undefined ? y : pick(x, y));
  }
  return [...map.values()];
}

/** 較新的贏；一樣新就保留本機的。 */
function newer<T>(stamp: (x: T) => string): (local: T, incoming: T) => T {
  return (local, incoming) => (stamp(incoming) > stamp(local) ? incoming : local);
}

function mergePackState(local: PackState, incoming: PackState): PackState {
  if (local.kind === TEXT_LOG_KIND) {
    // 文章的讀聽紀錄：聯集。
    const base = incoming.updatedAt > local.updatedAt ? incoming : local;
    return { ...base, value: mergeTextLogs(readTextLog(local.value), readTextLog(incoming.value)) };
  }
  if (local.kind === GLOSS_LOG_KIND) {
    // 點字紀錄：每個字取較晚點的那一天。
    const base = incoming.updatedAt > local.updatedAt ? incoming : local;
    return { ...base, value: mergeGlossLogs(readGlossLog(local.value), readGlossLog(incoming.value)) };
  }
  if (local.kind !== PLAN_STATE_KIND) return newer<PackState>((s) => s.updatedAt)(local, incoming);
  // 週計畫勾選：聯集，同一項取較早的日期。
  const a = readPlanProgress(local.value).done;
  const b = readPlanProgress(incoming.value).done;
  const done: PlanDone = { ...a };
  for (const [taskId, day] of Object.entries(b)) {
    const mine = done[taskId];
    done[taskId] = mine !== undefined && mine <= day ? mine : day;
  }
  const base = incoming.updatedAt > local.updatedAt ? incoming : local;
  return { ...base, value: { ...(base.value as object), done } };
}

/**
 * 合併匯入：
 * - 每題狀態：updatedAt 較新的贏
 * - 作答紀錄、回合：以 id 聯集
 * - 有疑問：at 較新的贏
 * - 週計畫勾選：聯集；文章的讀聽紀錄：聯集；點字紀錄：每個字取較晚的那一天；其他 packState：updatedAt 較新的贏
 * - 今天碰過：聯集
 * - 設定：保留本機
 */
export function mergeData(local: ExportData, incoming: ExportData): ExportData {
  return {
    itemStates: mergeBy(
      local.itemStates,
      incoming.itemStates,
      (s) => `${s.lang}|${s.itemId}|${s.axis}`,
      newer((s) => s.updatedAt),
    ),
    attempts: mergeBy(local.attempts, incoming.attempts, (a) => a.id, (a) => a),
    rounds: mergeBy(local.rounds, incoming.rounds, (r) => r.id, (r) => r),
    flags: mergeBy(local.flags, incoming.flags, (f) => `${f.lang}|${f.itemId}`, newer((f) => f.at)),
    packStates: mergeBy(
      local.packStates,
      incoming.packStates,
      (s) => `${s.lang}|${s.kind}|${s.id}`,
      mergePackState,
    ),
    touches: mergeBy(local.touches, incoming.touches, (t) => `${t.lang}|${t.day}`, (t) => t),
    settings: local.settings,
  };
}

/** legacy 區：合併時本機已有的鍵不覆蓋。 */
export function mergeLegacy(
  local: Record<string, unknown> | undefined,
  incoming: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!local && !incoming) return undefined;
  return { ...(incoming ?? {}), ...(local ?? {}) };
}

/** 匯入後要寫進站裡的整份資料。 */
export function resolveImport(
  local: { data: ExportData; legacy?: Record<string, unknown> | undefined },
  file: ExportFile,
  mode: ImportMode,
): { data: ExportData; legacy: Record<string, unknown> | undefined; report: ImportReport } {
  const data = mode === 'replace' ? file.data : mergeData(local.data, file.data);
  const legacy = mode === 'replace' ? file.legacy : mergeLegacy(local.legacy, file.legacy);
  return { data, legacy, report: { mode, incoming: countData(file.data), result: countData(data) } };
}
