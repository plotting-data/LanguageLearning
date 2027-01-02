import type { PathStage } from '../core/reading';

// 計畫頁的資料長什麼樣、每一列寫什麼字、怎麼分組。純函式；畫面在 PlanProgress.tsx。
// 數字由 src/app/services/progress.ts 算好傳進來（docs/ARCHITECTURE.md 25.5）。

export interface PlanTextRow {
  id: string;
  title: string;
  /** 三次做了幾次（0 到 3）。 */
  visits: number;
  /** 下一次做什麼；三次都做過就沒有。 */
  next: PathStage | undefined;
  /** next 是 retell 時：還要等幾天，0 是可以做了。 */
  wait?: number | undefined;
  /** 今天在路上做過它。 */
  doneToday: boolean;
  /** 自己從文章清單打開、讀過或聽過。 */
  free: boolean;
  /** now：今天這一篇；before：今天排在它前面先做的那一篇；next：之後會開的第一篇。 */
  mark?: 'now' | 'before' | 'next' | undefined;
  /** mark 是 now 或 before 時：今天對它做的是哪一次。 */
  todayStage?: PathStage | undefined;
}

export interface PlanReview {
  /** 到期日 ≤ 今天的題數（和語言首頁的「到期 N」同一個數）。 */
  today: number;
  tomorrow: number;
  /** 接下來一週：後天起的六天。 */
  week: number;
  /** 今天到期的是哪幾種練習各幾題，照語言包列的順序；沒有題的不列。 */
  byDrill: { label: string; n: number }[];
  /** 隔了一週再考還答對的，加上畢業的。 */
  stable: number;
  /** 其他練過的。 */
  learning: number;
  /** 新題會從那裡來的地方（核心集、週計畫目前這一段）裡還沒出過的。 */
  unseen: number;
}

/** 這一次做什麼的名字。不用開口的語言第三次是再聽一遍。 */
export function visitName(stage: PathStage, produce: boolean): string {
  if (stage === 'first') return '聽讀';
  if (stage === 'again') return '只聽';
  return produce ? '重述' : '重聽';
}

/** 一篇文章那一列下面的一行字。 */
export function rowNote(row: PlanTextRow, produce: boolean): string {
  const retell = visitName('retell', produce);
  let rest: string;
  if (row.next === undefined) rest = '三次都做完了';
  else if (row.next === 'first') rest = '還沒開';
  else if (row.next === 'again') rest = '下一次：只聽';
  else rest = (row.wait ?? 0) > 0 ? `下一次：${retell}，再 ${row.wait} 天` : `可以${retell}了`;
  if (row.doneToday) return `今天做了。${rest}`;
  if (row.mark === 'now' && row.todayStage !== undefined) return `今天：${visitName(row.todayStage, produce)}`;
  if (row.mark === 'before') return `今天先${retell}`;
  return row.free && row.next === 'first' ? `${rest}・自己先看過` : rest;
}

/** 還沒開的先列幾篇，其他的收起來。 */
export const UPCOMING_SHOWN = 3;

export interface PlanGroups {
  /** 三次都做過的。平常收成一列。 */
  finished: PlanTextRow[];
  /** 進行中的，加上今天要做的。全部列出來。 */
  current: PlanTextRow[];
  /** 還沒開的前幾篇。 */
  upcoming: PlanTextRow[];
  /** 其他還沒開的。收成一列。 */
  later: PlanTextRow[];
}

/** 照走的順序分成四組，組裡維持原本的順序。今天要做的那一篇一定在「進行中」，不會被收起來。 */
export function groupRows(rows: readonly PlanTextRow[]): PlanGroups {
  const groups: PlanGroups = { finished: [], current: [], upcoming: [], later: [] };
  for (const row of rows) {
    const today = row.mark === 'now' || row.mark === 'before' || row.doneToday;
    if (today || (row.visits > 0 && row.next !== undefined)) groups.current.push(row);
    else if (row.next === undefined) groups.finished.push(row);
    else if (groups.upcoming.length < UPCOMING_SHOWN) groups.upcoming.push(row);
    else groups.later.push(row);
  }
  return groups;
}

export interface TextCounts {
  /** 三次都做過。 */
  finished: number;
  /** 開始了、還沒做完三次。 */
  started: number;
  unopened: number;
  total: number;
}

export function textCounts(rows: readonly PlanTextRow[]): TextCounts {
  const finished = rows.filter((row) => row.next === undefined).length;
  const unopened = rows.filter((row) => row.visits === 0).length;
  return { finished, started: rows.length - finished - unopened, unopened, total: rows.length };
}

/**
 * 比例條每一段佔百分之幾（整數）。total 是 0 就都是 0。
 * 有東西的那一段至少 2%：一兩題在幾十題裡也要看得到。
 */
export function shares(parts: readonly number[], total: number): number[] {
  if (total <= 0) return parts.map(() => 0);
  return parts.map((n) => (n <= 0 ? 0 : Math.max(2, Math.round((n / total) * 100))));
}
