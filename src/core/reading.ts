import { diffDays } from './day';
import type { Day } from './types';

// 文章的讀聽紀錄，以及「今天這一篇」怎麼挑。全是純函式，日期由呼叫端傳進來。
// 這個模組不引用 srs、plan、schedule。
//
// 同一篇在不同的日子遇到三次：
//   first  聽 → 讀 → 再聽
//   again  只聽；是對話就接「你來說」
//   retell 重述（again 之後過了 RETELL_AFTER_DAYS 天）

/** packState 的 kind。id 是文章的 id。 */
export const TEXT_LOG_KIND = 'text';

/** 今天的路記的三種。 */
export type PathStage = 'first' | 'again' | 'retell';
/** free：自己從文章清單打開、按了「讀完了」或「聽完了」。 */
export type TextStage = PathStage | 'free';

export const PATH_STAGES: readonly PathStage[] = ['first', 'again', 'retell'];

/** again 之後隔幾天才重述。週三只聽，下週二就滿 6 天。 */
export const RETELL_AFTER_DAYS = 6;

export interface TextSeen {
  day: Day;
  stage: TextStage;
  /** free 才有：讀還是聽。 */
  mode?: 'read' | 'listen';
  /** 那一天的第三步「說一句」做了。 */
  said?: true;
  /** 那一天的第三步是站外的那一步（去看一段），做了。 */
  out?: true;
}

export interface TextLog {
  seen: TextSeen[];
}

function isPathStage(stage: unknown): stage is PathStage {
  return (PATH_STAGES as readonly unknown[]).includes(stage);
}

function isDayLike(value: unknown): value is Day {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** 存著的值不一定是對的形狀（匯入檔、舊版）：只留看得懂的。 */
export function readTextLog(value: unknown): TextLog {
  const raw = (value as { seen?: unknown } | null | undefined)?.seen;
  if (!Array.isArray(raw)) return { seen: [] };
  const seen: TextSeen[] = [];
  for (const entry of raw as unknown[]) {
    const e = entry as Partial<TextSeen> | null;
    if (!e || !isDayLike(e.day)) continue;
    if (!isPathStage(e.stage) && e.stage !== 'free') continue;
    const clean: TextSeen = { day: e.day, stage: e.stage };
    if (e.stage === 'free' && (e.mode === 'read' || e.mode === 'listen')) clean.mode = e.mode;
    if (e.said === true) clean.said = true;
    if (e.out === true) clean.out = true;
    seen.push(clean);
  }
  return { seen: sortSeen(seen) };
}

function seenKey(entry: TextSeen): string {
  return `${entry.day}|${entry.stage}|${entry.mode ?? ''}`;
}

function sortSeen(seen: readonly TextSeen[]): TextSeen[] {
  return [...seen].sort((a, b) => (seenKey(a) < seenKey(b) ? -1 : seenKey(a) > seenKey(b) ? 1 : 0));
}

/** 記一筆。同一天同一種只記一次。 */
export function addSeen(log: TextLog, entry: TextSeen): TextLog {
  return mergeTextLogs(log, { seen: [entry] });
}

/** 第三步的兩種記號：said 是說了一句，out 是站外的那一步做了。 */
export type ThirdMark = 'said' | 'out';

/**
 * 把 day 那天今天的路記的那一筆標成第三步做了（mark 是哪一種）。那天沒有就不動。
 * stage 有給就只標那一種（合併匯入之後，同一天可能有兩種）。
 */
export function markThird(log: TextLog, day: Day, mark: ThirdMark, stage?: PathStage): TextLog {
  let done = false;
  const seen = log.seen.map((entry) => {
    if (done || entry.day !== day || !isPathStage(entry.stage)) return entry;
    if (stage !== undefined && entry.stage !== stage) return entry;
    done = true;
    return { ...entry, [mark]: true as const };
  });
  return done ? { seen } : log;
}

/** 把 day 那天今天的路記的那一筆標成「說了」。 */
export function markSaid(log: TextLog, day: Day, stage?: PathStage): TextLog {
  return markThird(log, day, 'said', stage);
}

/** 合併兩份紀錄：聯集；同一筆只要有一邊說了（或看了）就算。 */
export function mergeTextLogs(a: TextLog, b: TextLog): TextLog {
  const map = new Map<string, TextSeen>();
  for (const entry of [...a.seen, ...b.seen]) {
    const key = seenKey(entry);
    const have = map.get(key);
    if (!have) {
      map.set(key, { ...entry });
      continue;
    }
    if (entry.said || entry.out) {
      map.set(key, { ...have, ...(entry.said ? { said: true as const } : {}), ...(entry.out ? { out: true as const } : {}) });
    }
  }
  return { seen: sortSeen([...map.values()]) };
}

/** 今天的路記的那幾筆，照日子排。 */
function pathSeen(log: TextLog | undefined): TextSeen[] {
  return (log?.seen ?? []).filter((entry) => isPathStage(entry.stage)).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

export interface TextLike {
  id: string;
  order: number;
  /** 只放在文章清單：今天的路不會自己開它（除非它被列成這週的對話）。 */
  listOnly?: boolean | undefined;
}

export interface TodayText {
  /** 今天這一篇。沒有文章就沒有。said、out 是第三步的兩種：說了一句、站外的那一步做了。 */
  main?: { id: string; stage: PathStage; done: boolean; said: boolean; out?: true };
  /** 到了該重述的另一篇，排在今天這一篇的前面先做。 */
  before?: { id: string; stage: 'retell'; done: boolean };
}

/**
 * 今天這一篇，以及它做到哪。
 *
 * 先看「今天開始之前」每一篇做到哪，決定今天該做什麼；再看今天的紀錄，標出做完了沒。
 * 所以同一天不管打開幾次，挑到的都是同一篇。
 *
 * - 有等著做 again 的（上一次是 first）：做它。等最久的先。
 * - 沒有：開新的一篇。候選的順序是 lead（課堂的對話，新的在前，照給的順序），再來是沒標 listOnly 的，照 order。
 *   標了 listOnly 的不會被開成新的一篇；但它在路上開始過的話，之後的 again、retell 照樣會輪到。
 * - 沒有新的可以開：做到了該重述的那一篇；連那個也沒有，就拿在路上開始過、最久沒碰的再重述一次。
 * - 到了該重述的另一篇（again 之後滿 RETELL_AFTER_DAYS 天），排在今天這一篇的前面。
 *
 * 同一天不換篇：內容可能在當天稍後才變（登入後抓到新的一包、這週的對話換了）。
 * 今天已經在路上開始的那一篇就是今天這一篇，不然會出現「今天聽讀過了，回首頁卻說還沒」。
 */
export function pickToday(
  texts: readonly TextLike[],
  logs: ReadonlyMap<string, TextLog>,
  today: Day,
  lead: readonly string[] = [],
): TodayText {
  const ordered = [...texts].sort((a, b) => a.order - b.order);
  const byId = new Map(ordered.map((t) => [t.id, t]));
  const todayOf = (id: string) => pathSeen(logs.get(id)).filter((entry) => entry.day === today);
  /** 今天開始之前最後做的那一次。 */
  const lastBefore = (id: string): TextSeen | undefined => {
    const earlier = pathSeen(logs.get(id)).filter((entry) => entry.day < today);
    return earlier[earlier.length - 1];
  };
  /** 今天開始之前就在路上開始過的。 */
  const opened = ordered.filter((t) => lastBefore(t.id) !== undefined);
  /** 等最久的那一篇；一樣久就照 order。list 裡的每一篇都要是開始過的。 */
  const oldest = (list: readonly TextLike[]): TextLike | undefined =>
    [...list].sort((a, b) => {
      const da = (lastBefore(a.id) as TextSeen).day;
      const db = (lastBefore(b.id) as TextSeen).day;
      return da < db ? -1 : da > db ? 1 : a.order - b.order;
    })[0];

  const waitingAgain = oldest(opened.filter((t) => lastBefore(t.id)?.stage === 'first'));
  const retellDue = oldest(
    opened.filter((t) => {
      const last = lastBefore(t.id);
      return last?.stage === 'again' && diffDays(last.day, today) >= RETELL_AFTER_DAYS;
    }),
  );
  // 開新的一篇：這週的對話最先，再來是沒標「只放清單」的，照 order。
  const leading = lead.flatMap((id) => {
    const text = byId.get(id);
    return text ? [text] : [];
  });
  const queue = [...leading, ...ordered.filter((t) => t.listOnly !== true && !lead.includes(t.id))];
  const unopened = queue.find((t) => lastBefore(t.id) === undefined);

  /** 今天已經在路上開始的那一篇（見上面的「同一天不換篇」）。 */
  const startedToday = (): { id: string; stage: PathStage } | undefined => {
    for (const t of ordered) {
      if (lastBefore(t.id) === undefined && todayOf(t.id).some((entry) => entry.stage === 'first')) return { id: t.id, stage: 'first' };
    }
    for (const t of ordered) {
      if (lastBefore(t.id)?.stage === 'first' && todayOf(t.id).some((entry) => entry.stage === 'again')) return { id: t.id, stage: 'again' };
    }
    // 重述也可能是排在前面先做的那一篇；只有第三步也做了（說了那一句、或去看了）的才確定是今天這一篇。
    for (const t of ordered) {
      if (lastBefore(t.id) !== undefined && todayOf(t.id).some((entry) => entry.stage === 'retell' && (entry.said === true || entry.out === true))) {
        return { id: t.id, stage: 'retell' };
      }
    }
    return undefined;
  };

  let main = startedToday();
  if (!main) {
    if (waitingAgain) main = { id: waitingAgain.id, stage: 'again' };
    else if (unopened) main = { id: unopened.id, stage: 'first' };
    else if (retellDue) main = { id: retellDue.id, stage: 'retell' };
    else {
      const any = oldest(opened);
      if (any) main = { id: any.id, stage: 'retell' };
    }
  }
  if (!main) return {};

  const mainToday = todayOf(main.id).find((entry) => entry.stage === (main as { stage: PathStage }).stage);
  const out: TodayText = {
    main: { ...main, done: mainToday !== undefined, said: mainToday?.said === true, ...(mainToday?.out === true ? { out: true as const } : {}) },
  };
  if (retellDue && retellDue.id !== main.id) {
    const done = todayOf(retellDue.id).some((entry) => entry.stage === 'retell');
    out.before = { id: retellDue.id, stage: 'retell', done };
  }
  return out;
}

/** 一篇文章在今天的路上走到哪。計畫頁用（docs/ARCHITECTURE.md 第 25 節）。 */
export interface TextJourney {
  id: string;
  /** 三次裡做過哪幾次，照 first、again、retell 的順序。 */
  done: PathStage[];
  /** 下一次做什麼。三次都做過就沒有。 */
  next: PathStage | undefined;
  /** next 是 retell 時：還要幾天才排得到，0 是可以做了。其他時候沒有。 */
  wait?: number;
  /** 第一次在路上做它的那一天。還沒開過就沒有。 */
  openedOn: Day | undefined;
  /** 今天在路上做過它（不管是哪一次）。 */
  today: boolean;
  /** 自己從文章清單打開、讀過或聽過。這種紀錄不影響它在路上走到哪。 */
  free: boolean;
}

/**
 * 每一篇在路上走到哪，照「走的順序」排：
 * - 開始過的在前：照第一次做的那一天，同一天的照 order。
 * - 還沒開的接在後面：照今天的路會開它們的順序（lead，再來是沒標 listOnly 的，照 order；和 pickToday 同一個排法）。
 * - 標了 listOnly、又沒在路上開始過的不列：今天的路不會自己開它。
 *
 * 只是把紀錄讀出來給人看；今天做哪一篇還是 pickToday 決定。
 */
export function textJourneys(
  texts: readonly TextLike[],
  logs: ReadonlyMap<string, TextLog>,
  today: Day,
  lead: readonly string[] = [],
): TextJourney[] {
  const ordered = [...texts].sort((a, b) => a.order - b.order);
  const byId = new Map(ordered.map((t) => [t.id, t]));
  const journey = (text: TextLike): TextJourney => {
    const log = logs.get(text.id);
    const seen = pathSeen(log);
    const done = PATH_STAGES.filter((stage) => seen.some((entry) => entry.stage === stage));
    const reached = done[done.length - 1];
    const next: PathStage | undefined = reached === undefined ? 'first' : reached === 'first' ? 'again' : reached === 'again' ? 'retell' : undefined;
    const out: TextJourney = {
      id: text.id,
      done,
      next,
      openedOn: seen[0]?.day,
      today: seen.some((entry) => entry.day === today),
      free: (log?.seen ?? []).some((entry) => entry.stage === 'free'),
    };
    if (next === 'retell') {
      const again = seen.filter((entry) => entry.stage === 'again');
      const last = again[again.length - 1];
      if (last) out.wait = Math.max(0, RETELL_AFTER_DAYS - diffDays(last.day, today));
    }
    return out;
  };

  const all = ordered.map(journey);
  const opened = all
    .filter((j) => j.openedOn !== undefined)
    .sort((a, b) => {
      const da = a.openedOn as Day;
      const db = b.openedOn as Day;
      return da < db ? -1 : da > db ? 1 : (byId.get(a.id) as TextLike).order - (byId.get(b.id) as TextLike).order;
    });
  const unopened = new Map(all.filter((j) => j.openedOn === undefined).map((j) => [j.id, j]));
  const queue = [...lead.filter((id) => byId.has(id)), ...ordered.filter((t) => t.listOnly !== true && !lead.includes(t.id)).map((t) => t.id)];
  const waiting: TextJourney[] = [];
  for (const id of queue) {
    const j = unopened.get(id);
    if (!j) continue;
    waiting.push(j);
    unopened.delete(id);
  }
  return [...opened, ...waiting];
}

/** 讀到這一篇的日子（可以點字的那幾種）：first，以及自己打開來讀的。 */
export function readDays(log: TextLog | undefined): Day[] {
  const days = new Set<Day>();
  for (const entry of log?.seen ?? []) {
    if (entry.stage === 'first' || (entry.stage === 'free' && entry.mode === 'read')) days.add(entry.day);
  }
  return [...days].sort();
}

/** 有讀聽紀錄的日子。 */
export function seenDays(logs: Iterable<TextLog>): Set<Day> {
  const days = new Set<Day>();
  for (const log of logs) for (const entry of log.seen) days.add(entry.day);
  return days;
}

/** since（含）之後聽讀了幾篇：同一篇同一天算一次。 */
export function countSeenSince(logs: ReadonlyMap<string, TextLog>, since: Day): number {
  let n = 0;
  for (const log of logs.values()) {
    n += new Set(log.seen.filter((entry) => entry.day >= since).map((entry) => entry.day)).size;
  }
  return n;
}
