import { shuffle, type Rng } from './rng';
import { isDue } from './srs';
import { stateKey, type Axis, type Day, type DrillId, type ItemId, type ItemState, type Status } from './types';

/** 一輪的題數上限，也是每日建議量。語言包沒有另外設的話就是這個。 */
export const ROUND_SIZE = 10;

/** 語言包可以另外設一輪的上限（pack.json 的 review.size），最多到這裡。 */
export const ROUND_MAX = 20;

/** 今天的複習一輪最多幾題沒練過的。 */
export const NEW_PER_ROUND = 3;

/** 一個可以出的 (項目, drill)。 */
export interface Candidate {
  itemId: ItemId;
  drill: DrillId;
  axis: Axis;
}

export interface PlanRoundInput {
  /** due：今天的複習。scope：指定範圍。 */
  mode: 'due' | 'scope';
  /** 範圍內可出的題。 */
  candidates: readonly Candidate[];
  /** 只給 due 模式：核心集，照新題進來的順序。 */
  core?: readonly ItemId[];
  /** 只給 due 模式：還有位置時，從這裡挑沒練過的加進來。 */
  fill?: readonly Candidate[];
  /** 只給 due 模式：一輪最多幾題沒練過的。預設 3。 */
  newLimit?: number;
  /** 鍵是 stateKey(itemId, axis)。 */
  states: ReadonlyMap<string, ItemState>;
  today: Day;
  rng: Rng;
  /** 這個語言包一輪最多幾題（pack.json 的 review.size）。沒給就是 ROUND_SIZE。 */
  limit?: number;
  /** 這一輪要幾題。沒給就是上限；給得比上限多也不會超過。 */
  size?: number;
  /** 只重測錯題：把候選限制在這些項目。 */
  only?: ReadonlySet<ItemId>;
}

function uniqueByItem(list: readonly Candidate[]): Candidate[] {
  const seen = new Set<ItemId>();
  const out: Candidate[] = [];
  for (const c of list) {
    if (seen.has(c.itemId)) continue;
    seen.add(c.itemId);
    out.push(c);
  }
  return out;
}

/**
 * 決定這一輪出哪些題、照什麼順序。
 *
 * - due（今天的複習），依序填到上限：
 *   1. 核心集裡到期的，等最久的先。
 *   2. 核心集裡還沒練過的，照名單的順序。
 *   3. 其他到期的，等最久的先。
 *   4. fill 裡沒練過的。
 *   第 2 和第 4 合起來最多 newLimit 題。
 * - scope：到期的先出，再來是沒練過的，最後依「最久沒出」排。
 *   這樣排就等於「範圍內每題各出一次才重複」，跨回合也成立。
 * - 上限 10（語言包可以另外設），一輪內同一題不重複。
 * - 照類型輪流發，相鄰兩題盡量不同類型。
 */
export function planRound(input: PlanRoundInput): Candidate[] {
  const limit = Math.max(1, Math.min(input.limit ?? ROUND_SIZE, ROUND_MAX));
  const size = Math.max(0, Math.min(input.size ?? limit, limit));
  const { states, today, rng, only } = input;
  const stateOf = (c: Candidate) => states.get(stateKey(c.itemId, c.axis));

  let pool = uniqueByItem(input.candidates);
  if (only) pool = pool.filter((c) => only.has(c.itemId));
  // 先洗牌，後面的排序都是穩定排序，同分的就維持隨機。
  pool = shuffle(pool, rng);

  let picked: Candidate[];
  if (input.mode === 'due') {
    const coreRank = new Map((input.core ?? []).map((id, i) => [id, i] as const));
    const newLimit = Math.max(0, input.newLimit ?? NEW_PER_ROUND);
    const taken = new Set<ItemId>();
    picked = [];
    /** 從 list 的前面拿，最多 max 題，回傳拿了幾題。 */
    const take = (list: readonly Candidate[], max: number): number => {
      let n = 0;
      for (const c of list) {
        if (picked.length >= size || n >= max) break;
        if (taken.has(c.itemId)) continue;
        taken.add(c.itemId);
        picked.push(c);
        n++;
      }
      return n;
    };

    const due = pool
      .filter((c) => isDue(stateOf(c), today))
      .sort((a, b) => compare((stateOf(a) as ItemState).due, (stateOf(b) as ItemState).due));
    const unseenCore = pool
      .filter((c) => coreRank.has(c.itemId) && stateOf(c) === undefined)
      .sort((a, b) => (coreRank.get(a.itemId) as number) - (coreRank.get(b.itemId) as number));

    take(due.filter((c) => coreRank.has(c.itemId)), size);
    const fresh = take(unseenCore, newLimit);
    take(due.filter((c) => !coreRank.has(c.itemId)), size);
    if (input.fill && picked.length < size && fresh < newLimit) {
      const unseen = shuffle(uniqueByItem(input.fill), rng).filter(
        (c) => stateOf(c) === undefined && (!only || only.has(c.itemId)),
      );
      take(unseen, newLimit - fresh);
    }
  } else {
    const rank = (c: Candidate): number => {
      const s = stateOf(c);
      if (isDue(s, today)) return 0;
      return s === undefined ? 1 : 2;
    };
    picked = pool
      .sort((a, b) => {
        const ra = rank(a);
        const rb = rank(b);
        if (ra !== rb) return ra - rb;
        if (ra !== 2) return 0;
        return compare((stateOf(a) as ItemState).updatedAt, (stateOf(b) as ItemState).updatedAt);
      })
      .slice(0, size);
  }

  return interleave(picked, rng);
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** 照類型輪流發：每次從「不是上一題類型」的組裡，挑剩最多的那組。 */
export function interleave(list: readonly Candidate[], rng: Rng): Candidate[] {
  const groups = new Map<DrillId, Candidate[]>();
  for (const c of shuffle(list, rng)) {
    const g = groups.get(c.drill);
    if (g) g.push(c);
    else groups.set(c.drill, [c]);
  }
  const out: Candidate[] = [];
  let last: DrillId | undefined;
  while (out.length < list.length) {
    const open = [...groups.entries()].filter(([, g]) => g.length > 0);
    const others = open.filter(([drill]) => drill !== last);
    const choices = others.length > 0 ? others : open;
    const most = Math.max(...choices.map(([, g]) => g.length));
    const tied = shuffle(
      choices.filter(([, g]) => g.length === most),
      rng,
    );
    const [drill, group] = tied[0] as [DrillId, Candidate[]];
    out.push(group.pop() as Candidate);
    last = drill;
  }
  return out;
}

// ───────── 回合的流程：作答 → 回饋 → … → 結算 ─────────
//
// 新題（開始這一輪時沒有狀態的題）第一次見面就答錯，不算弱：
// 排在這一輪的最後再問一次。這是「一輪內同一題不重複」唯一的例外。

export type RoundPhase = 'ask' | 'feedback' | 'summary';

export interface RoundResult {
  /** 這一輪的第幾次作答（含再問的），也是它在 results 裡的位置。 */
  index: number;
  itemId: ItemId;
  /** drill 判的對錯。 */
  ok: boolean;
  /** 結算頁的覆寫。和判定相同就不存。 */
  mark?: Status;
  /** 新題。新題不算進這一輪的分數。 */
  isNew?: true;
  /** 新題第一次見面就答錯的那一次。 */
  fresh?: true;
  /** 再問的那一次。 */
  again?: true;
}

export interface RoundState {
  /** 原本排了幾題。 */
  base: number;
  /** 加上要再問的之後共幾題。 */
  total: number;
  index: number;
  phase: RoundPhase;
  results: RoundResult[];
  /** 要再問一次的題：它原本排在第幾題。 */
  reasks: number[];
}

export type RoundEvent =
  | { type: 'answered'; itemId: ItemId; ok: boolean; isNew?: boolean }
  | { type: 'next' }
  | { type: 'marked'; index: number; mark: Status | undefined };

export function startRoundState(total: number): RoundState {
  return { base: total, total, index: 0, phase: total > 0 ? 'ask' : 'summary', results: [], reasks: [] };
}

/** 第 position 次作答出的是原本排的第幾題。再問的那幾次會指回原本的位置。 */
export function sourceIndex(state: RoundState, position: number): number {
  if (position < state.base) return position;
  return state.reasks[position - state.base] ?? position;
}

export function reduceRound(state: RoundState, event: RoundEvent): RoundState {
  switch (event.type) {
    case 'answered': {
      if (state.phase !== 'ask') return state;
      const again = state.index >= state.base;
      const fresh = event.isNew === true && !again && !event.ok;
      const result: RoundResult = { index: state.index, itemId: event.itemId, ok: event.ok };
      if (event.isNew) result.isNew = true;
      if (fresh) result.fresh = true;
      if (again) result.again = true;
      const next: RoundState = { ...state, phase: 'feedback', results: [...state.results, result] };
      if (!fresh) return next;
      return { ...next, total: state.total + 1, reasks: [...state.reasks, state.index] };
    }
    case 'next': {
      if (state.phase !== 'feedback') return state;
      const index = state.index + 1;
      return index < state.total ? { ...state, index, phase: 'ask' } : { ...state, phase: 'summary' };
    }
    case 'marked': {
      const target = state.results.find((r) => r.index === event.index);
      // 新題第一次答錯的那一筆不能改標：要改就改它再問的那一次。
      if (!target || target.fresh) return state;
      const results = state.results.map((r) => {
        if (r.index !== event.index) return r;
        const { mark: _old, ...rest } = r;
        const redundant = event.mark === undefined || (event.mark === 'known') === r.ok;
        return redundant ? rest : { ...rest, mark: event.mark };
      });
      return { ...state, results };
    }
  }
}

/** 覆寫之後算不算對。 */
export function effectiveOk(r: RoundResult): boolean {
  return r.mark ? r.mark === 'known' : r.ok;
}

/** 每一題最後一次作答的結果，照第一次出現的順序。結算頁一題一列。 */
export function finalResults(state: RoundState): RoundResult[] {
  const last = new Map<ItemId, RoundResult>();
  for (const r of state.results) last.set(r.itemId, r);
  return [...last.values()];
}

/** 這一輪的分數。只算不是新題的。 */
export function roundScore(state: RoundState): { correct: number; total: number } {
  const regular = state.results.filter((r) => !r.isNew);
  return { correct: regular.filter(effectiveOk).length, total: regular.length };
}

/** 新題另外算：共幾題、第一次就會幾題、再問一次才會幾題。 */
export function newItemScore(state: RoundState): { total: number; first: number; later: number } {
  const finals = finalResults(state).filter((r) => r.isNew);
  return {
    total: finals.length,
    first: finals.filter((r) => !r.again && effectiveOk(r)).length,
    later: finals.filter((r) => r.again && effectiveOk(r)).length,
  };
}

/** 「只重測錯題」要出的項目：最後一次作答還是錯的。 */
export function wrongItemIds(state: RoundState): ItemId[] {
  return finalResults(state)
    .filter((r) => !effectiveOk(r))
    .map((r) => r.itemId);
}

/** 最後一題已經答完（回饋中或已結算）。 */
export function isRoundComplete(state: RoundState): boolean {
  return state.total > 0 && state.results.length === state.total;
}
