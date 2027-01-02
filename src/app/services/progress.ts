import { textJourneys } from '../../core/reading';
import { dueForecast, isDue, standingOf } from '../../core/srs';
import { stateKey, type Day } from '../../core/types';
import type { StorageAdapter } from '../../storage/adapter';
import type { PlanReview, PlanTextRow } from '../../views/planprogress.logic';
import { allCandidates, fillCandidates } from './round';
import type { LangToday } from './today';

// 一個語言的計畫做到哪：每一篇文章在路上走到第幾次、複習哪一天到期幾題、穩了幾題。
// 計畫頁和語言首頁的「計畫到哪裡」用（docs/ARCHITECTURE.md 25.5）。
//
// 讀聽紀錄和每題的狀態是兩種互不引用的時間，在這裡才放在一起給人看；和 services/today.ts 一樣只讀不寫。
// 今天做哪一篇、出哪些題不是這裡決定的：那是 core/reading.ts 的 pickToday 和 services/round.ts。

export interface LangProgress {
  /** 文章照走的順序。這個語言沒有文章就是空的。 */
  rows: PlanTextRow[];
  review: PlanReview;
}

/** today 是 loadLangToday() 的結果（同一份內容、同一份紀錄）；day 是它算的那一天。 */
export async function loadLangProgress(storage: StorageAdapter, today: LangToday, day: Day): Promise<LangProgress> {
  const { pack, texts, logs, text } = today;

  const titles = new Map(texts.map((t) => [t.id, t.title]));
  const rows: PlanTextRow[] = textJourneys(texts, logs, day, pack.lead).map((j) => ({
    id: j.id,
    title: titles.get(j.id) ?? j.id,
    visits: j.done.length,
    next: j.next,
    ...(j.wait !== undefined ? { wait: j.wait } : {}),
    doneToday: j.today,
    free: j.free,
  }));
  const main = text?.main;
  const before = text?.before;
  for (const row of rows) {
    if (main && row.id === main.id) Object.assign(row, { mark: 'now', todayStage: main.stage });
    else if (before && row.id === before.id) Object.assign(row, { mark: 'before', todayStage: before.stage });
  }
  // 之後會開的第一篇：還沒開、也不是今天這一篇。
  const upNext = rows.find((row) => row.visits === 0 && row.mark === undefined);
  if (upNext) upNext.mark = 'next';

  // 每題的狀態：只數有練習可出的（內容裡已經沒有的題不算），和「到期 N」同一個算法。
  const states = await storage.getItemStates(pack.def.id);
  const byKey = new Map(states.map((s) => [stateKey(s.itemId, s.axis), s]));
  /** 這一題（這一軸）是哪個練習在出；同一題有兩個練習時是主模式那一個。 */
  const drillOf = new Map<string, string>();
  /** 這一題在今天的複習裡會用哪一軸出（主模式那一軸排前面）。 */
  const axisOf = new Map<string, string>();
  for (const c of allCandidates(pack, day)) {
    const key = stateKey(c.itemId, c.axis);
    if (!drillOf.has(key)) drillOf.set(key, c.drill);
    if (!axisOf.has(c.itemId)) axisOf.set(c.itemId, key);
  }
  const drillable = states.filter((s) => drillOf.has(stateKey(s.itemId, s.axis)));

  const dueNow = new Map<string, number>();
  let stable = 0;
  let learning = 0;
  for (const s of drillable) {
    if (standingOf(s) === 'stable') stable++;
    else learning++;
    if (!isDue(s, day)) continue;
    const drill = drillOf.get(stateKey(s.itemId, s.axis)) as string;
    dueNow.set(drill, (dueNow.get(drill) ?? 0) + 1);
  }
  // 還沒見過：新題會從那裡來的兩個地方裡還沒有狀態的（今天的複習會出的那一軸）。
  // - 核心集（pack.json 的 core）：新題先從這裡照名單進來。
  // - 週計畫目前這一段（有週計畫的語言，德文）：核心集之外的新題從這裡來，和 services/round.ts 取題用的是同一份。
  // 其他的題不會自己排進今天的複習，所以不算進來。
  const waiting = new Set<string>();
  for (const id of pack.meta.core?.ids ?? []) {
    const key = axisOf.get(id);
    if (key !== undefined && !byKey.has(key)) waiting.add(key);
  }
  for (const c of await fillCandidates(storage, pack, day)) {
    const key = axisOf.get(c.itemId);
    if (key !== undefined && !byKey.has(key)) waiting.add(key);
  }
  const unseen = waiting.size;

  const review: PlanReview = {
    ...dueForecast(drillable, day),
    byDrill: pack.def.drills.flatMap((drill) => {
      const n = dueNow.get(drill.id) ?? 0;
      return n > 0 ? [{ label: drill.label, n }] : [];
    }),
    stable,
    learning,
    unseen,
  };
  return { rows, review };
}
