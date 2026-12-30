import { shuffle, type Rng } from './rng';
import { isDue } from './srs';
import { stateKey, type Axis, type Day, type DrillId, type ItemId, type ItemState, type Status } from './types';

/** 一輪的題數上限，也是每日建議量。 */
export const ROUND_SIZE = 10;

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
  /** 只給 due 模式：到期不滿時，從這裡挑沒練過的補。 */
  fill?: readonly Candidate[];
  /** 鍵是 stateKey(itemId, axis)。 */
  states: ReadonlyMap<string, ItemState>;
  today: Day;
  rng: Rng;
  /** 預設 10，也是上限。 */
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
 * - due：到期的先出，等最久的優先；不滿時用 fill 裡沒練過的補。
 * - scope：到期的先出，再來是沒練過的，最後依「最久沒出」排。
 *   這樣排就等於「範圍內每題各出一次才重複」，跨回合也成立。
 * - 上限 10，一輪內同一題不重複。
 * - 照類型輪流發，相鄰兩題盡量不同類型。
 */
export function planRound(input: PlanRoundInput): Candidate[] {
  const size = Math.max(0, Math.min(input.size ?? ROUND_SIZE, ROUND_SIZE));
  const { states, today, rng, only } = input;
  const stateOf = (c: Candidate) => states.get(stateKey(c.itemId, c.axis));

  let pool = uniqueByItem(input.candidates);
  if (only) pool = pool.filter((c) => only.has(c.itemId));
  // 先洗牌，後面的排序都是穩定排序，同分的就維持隨機。
  pool = shuffle(pool, rng);

  let picked: Candidate[];
  if (input.mode === 'due') {
    picked = pool
      .filter((c) => isDue(stateOf(c), today))
      .sort((a, b) => compare((stateOf(a) as ItemState).due, (stateOf(b) as ItemState).due))
      .slice(0, size);
    if (picked.length < size && input.fill) {
      const taken = new Set(picked.map((c) => c.itemId));
      const fresh = shuffle(uniqueByItem(input.fill), rng).filter(
        (c) => !taken.has(c.itemId) && stateOf(c) === undefined && (!only || only.has(c.itemId)),
      );
      picked = picked.concat(fresh.slice(0, size - picked.length));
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

export type RoundPhase = 'ask' | 'feedback' | 'summary';

export interface RoundResult {
  index: number;
  itemId: ItemId;
  /** drill 判的對錯。 */
  ok: boolean;
  /** 結算頁的覆寫。和判定相同就不存。 */
  mark?: Status;
}

export interface RoundState {
  total: number;
  index: number;
  phase: RoundPhase;
  results: RoundResult[];
}

export type RoundEvent =
  | { type: 'answered'; itemId: ItemId; ok: boolean }
  | { type: 'next' }
  | { type: 'marked'; index: number; mark: Status | undefined };

export function startRoundState(total: number): RoundState {
  return { total, index: 0, phase: total > 0 ? 'ask' : 'summary', results: [] };
}

export function reduceRound(state: RoundState, event: RoundEvent): RoundState {
  switch (event.type) {
    case 'answered': {
      if (state.phase !== 'ask') return state;
      const result: RoundResult = { index: state.index, itemId: event.itemId, ok: event.ok };
      return { ...state, phase: 'feedback', results: [...state.results, result] };
    }
    case 'next': {
      if (state.phase !== 'feedback') return state;
      const index = state.index + 1;
      return index < state.total ? { ...state, index, phase: 'ask' } : { ...state, phase: 'summary' };
    }
    case 'marked': {
      if (!state.results.some((r) => r.index === event.index)) return state;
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

export function roundScore(state: RoundState): { correct: number; total: number } {
  return { correct: state.results.filter(effectiveOk).length, total: state.results.length };
}

/** 「只重測錯題」要出的項目。 */
export function wrongItemIds(state: RoundState): ItemId[] {
  return state.results.filter((r) => !effectiveOk(r)).map((r) => r.itemId);
}

/** 最後一題已經答完（回饋中或已結算）。 */
export function isRoundComplete(state: RoundState): boolean {
  return state.total > 0 && state.results.length === state.total;
}
