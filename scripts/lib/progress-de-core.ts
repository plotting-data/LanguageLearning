import { addDays, isDay } from '../../src/core/day';
import { INTERVALS } from '../../src/core/srs';
import { EXPORT_FORMAT, EXPORT_VERSION, type ExportFile } from '../../src/core/transfer';
import type { Flag, ItemState, RoundRecord } from '../../src/core/types';

// 舊德文頁的進度（progress.json）→ 這個站的匯入檔。純函式：不讀檔、不寫檔。
// 規則見 docs/ARCHITECTURE.md 第 6 節「舊頁面的進度」。
//
// 舊頁面只有「弱／會」的標記和每回合的分數，沒有逐題的作答紀錄，
// 所以這裡不產生任何作答紀錄（attempts）。

type Raw = Record<string, unknown>;

export interface ConvertOptions {
  /** content/de 裡有的 id。有給的話，對不到的標記會跳過並提醒。 */
  knownIds?: ReadonlySet<string>;
  /** 寫進匯入檔的 appVersion。 */
  appVersion?: string;
}

export interface ProgressReport {
  /** 進度檔的日期（updatedAt 的日期部分）。 */
  day: string;
  weak: number;
  known: number;
  /** history 原本幾列、合併相鄰重複之後幾列。 */
  historyRows: number;
  rounds: number;
  flags: number;
  /** 帶了累計數字的練習。 */
  drills: string[];
  warnings: string[];
}

export interface ConvertOutput {
  file: ExportFile;
  report: ProgressReport;
}

/** 舊頁面的回合種類 → 新的 drill id。 */
export const KIND_TO_DRILL: Readonly<Record<string, string>> = {
  nouns: 'de.noun',
  verbs: 'de.verb',
  cases: 'de.case',
  order: 'de.order',
  time: 'de.time',
  number: 'de.number',
};

const LANG = 'de';
/** 處理過的最外層欄位。其他的會提醒。 */
const KNOWN_KEYS = ['statuses', 'drills', 'flags', 'plan', 'checks', 'updatedAt'];

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0;
}

export interface HistoryRow {
  date: string;
  kind: string;
  scope: string;
  correct: number;
  total: number;
}

/** 合併相鄰、而且完全相同的列（舊頁面 10/2 之前的雙寫 bug）。不相鄰的相同列是真的做了兩次，留著。 */
export function mergeAdjacent(rows: readonly HistoryRow[]): HistoryRow[] {
  const out: HistoryRow[] = [];
  for (const row of rows) {
    const prev = out[out.length - 1];
    const same =
      prev !== undefined &&
      prev.date === row.date &&
      prev.kind === row.kind &&
      prev.scope === row.scope &&
      prev.correct === row.correct &&
      prev.total === row.total;
    if (!same) out.push(row);
  }
  return out;
}

/** 回合的時間：那一天的 UTC 中午，再照順序各加一秒，同一天的回合才排得出先後。 */
function roundTime(day: string, index: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d, 12, 0, index)).toISOString();
}

export function convertDeProgress(progress: unknown, options: ConvertOptions = {}): ConvertOutput {
  if (!isRecord(progress)) throw new Error('進度檔的最外層要是一個物件');
  const at = progress.updatedAt;
  if (typeof at !== 'string' || !isDay(at.slice(0, 10)) || Number.isNaN(Date.parse(at))) {
    throw new Error('進度檔沒有 updatedAt（或不是日期），沒辦法決定到期日');
  }
  const day = at.slice(0, 10);
  const warnings: string[] = [];
  const warn = (message: string) => warnings.push(message);

  for (const key of Object.keys(progress)) {
    if (!KNOWN_KEYS.includes(key)) warn(`欄位 ${key} 沒有轉換規則，沒有帶過去`);
  }

  // ───── 弱／會 → 每題狀態 ─────
  const itemStates: ItemState[] = [];
  const statuses = isRecord(progress.statuses) ? progress.statuses : {};
  for (const itemId of Object.keys(statuses).sort()) {
    const status = statuses[itemId];
    if (status !== 'weak' && status !== 'known') {
      warn(`${itemId}：看不懂的標記 ${JSON.stringify(status)}，沒有帶過去`);
      continue;
    }
    if (options.knownIds && !options.knownIds.has(itemId)) {
      warn(`${itemId}：content/de 裡沒有這一題，沒有帶過去`);
      continue;
    }
    const base = { lang: LANG, itemId, axis: 'say', lastSeen: day, statusSince: day, statusFrom: 'new', updatedAt: at } as const;
    if (status === 'weak') {
      // 弱：第 0 階，到期日就是進度檔那天，匯入後立即到期。
      itemStates.push({ ...base, status: 'weak', reps: 0, due: day });
    } else {
      // 會：當成那天答對過一次。第 1 階，隔第一個間隔到期。
      itemStates.push({ ...base, status: 'known', reps: 1, due: addDays(day, INTERVALS[0] as number), lastCorrect: day });
    }
  }

  // ───── 回合紀錄 ─────
  const drills = isRecord(progress.drills) ? progress.drills : {};
  const rawHistory = Array.isArray(drills.history) ? drills.history : [];
  const history: HistoryRow[] = [];
  rawHistory.forEach((row, i) => {
    if (!isRecord(row) || typeof row.date !== 'string' || !isDay(row.date) || typeof row.kind !== 'string') {
      warn(`history 第 ${i + 1} 列的形狀不對，沒有帶過去`);
      return;
    }
    history.push({ date: row.date, kind: row.kind, scope: typeof row.scope === 'string' ? row.scope : '', correct: count(row.correct), total: count(row.total) });
  });

  const rounds: RoundRecord[] = [];
  mergeAdjacent(history).forEach((row, i) => {
    const drill = KIND_TO_DRILL[row.kind];
    if (!drill) {
      warn(`history：不認得的回合種類 ${row.kind}（${row.date}），沒有帶過去`);
      return;
    }
    rounds.push({
      // id 只看順序，所以同一份進度檔轉幾次、匯入幾次，都是同一批回合。
      id: `legacy-${LANG}-${String(i + 1).padStart(2, '0')}`,
      lang: LANG,
      at: roundTime(row.date, i),
      day: row.date,
      source: 'scope',
      scopeLabel: row.scope,
      drills: [drill],
      total: row.total,
      correct: Math.min(row.correct, row.total),
      itemIds: [],
      legacy: true,
    });
  });

  // ───── 各練習的累計數字 → legacy 區 ─────
  const totals: Record<string, { attempts: number; correct: number; lastAt?: string }> = {};
  for (const [kind, value] of Object.entries(drills)) {
    if (kind === 'history') continue;
    if (!isRecord(value)) {
      warn(`drills.${kind} 的形狀不對，沒有帶過去`);
      continue;
    }
    const key = KIND_TO_DRILL[kind] ?? kind;
    if (!KIND_TO_DRILL[kind]) warn(`drills.${kind}：不認得的練習，累計數字照原本的名字留著`);
    totals[key] = { attempts: count(value.attempts), correct: count(value.correct), ...(typeof value.lastAt === 'string' ? { lastAt: value.lastAt } : {}) };
  }

  // ───── 有疑問 ─────
  const flags: Flag[] = [];
  const rawFlags = isRecord(progress.flags) ? progress.flags : {};
  for (const itemId of Object.keys(rawFlags).sort()) {
    const flag = rawFlags[itemId];
    if (!isRecord(flag) || typeof flag.text !== 'string') {
      warn(`flags.${itemId} 的形狀不對，沒有帶過去`);
      continue;
    }
    flags.push({ lang: LANG, itemId, text: flag.text, at: typeof flag.at === 'string' ? flag.at : at });
  }

  // ───── 週計畫：新站從第 1 段開始，不帶勾選 ─────
  const plan = isRecord(progress.plan) ? progress.plan : {};
  const done = isRecord(plan.done) ? Object.keys(plan.done).length : 0;
  const checks = isRecord(progress.checks) ? Object.keys(progress.checks).length : 0;
  if (done + checks > 0) warn(`週計畫的勾選（${done + checks} 項）沒有帶過去：新站從第 1 段開始`);

  const file: ExportFile = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: at,
    appVersion: options.appVersion ?? 'migrate-de-progress',
    data: { itemStates, attempts: [], rounds, flags, packStates: [], touches: [], settings: {} },
    legacy: { [LANG]: { from: 'progress.json', updatedAt: at, drills: totals } },
  };

  return {
    file,
    report: {
      day,
      weak: itemStates.filter((s) => s.status === 'weak').length,
      known: itemStates.filter((s) => s.status === 'known').length,
      historyRows: rawHistory.length,
      rounds: rounds.length,
      flags: flags.length,
      drills: Object.keys(totals),
      warnings,
    },
  };
}

export function formatProgressReport(report: ProgressReport): string {
  const lines = [
    `進度檔的日期：${report.day}`,
    `弱 ${report.weak} 題（到期日 ${report.day}，匯入後立即到期）`,
    `會 ${report.known} 題（第 1 階，${addDays(report.day, INTERVALS[0] as number)} 到期）`,
    `回合紀錄：${report.historyRows} 列，合併相鄰重複後 ${report.rounds} 筆`,
    `累計數字：${report.drills.length > 0 ? report.drills.join('、') : '（沒有）'} → legacy 區`,
  ];
  if (report.flags > 0) lines.push(`有疑問：${report.flags} 筆`);
  if (report.warnings.length > 0) lines.push('', '要注意', ...report.warnings.map((w) => `  ${w}`));
  return lines.join('\n');
}
