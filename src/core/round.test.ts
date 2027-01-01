import { describe, expect, it } from 'vitest';
import { addDays } from './day';
import {
  NEW_PER_ROUND,
  ROUND_MAX,
  ROUND_SIZE,
  effectiveOk,
  finalResults,
  interleave,
  isRoundComplete,
  newItemScore,
  planRound,
  reduceRound,
  roundScore,
  sourceIndex,
  startRoundState,
  wrongItemIds,
  type Candidate,
  type RoundState,
} from './round';
import { seededRng } from './rng';
import { applyAnswer } from './srs';
import { stateKey, type ItemState } from './types';

const TODAY = '2026-12-30';

function cands(prefix: string, drill: string, n: number): Candidate[] {
  return Array.from({ length: n }, (_, i) => ({
    itemId: `${prefix}${String(i + 1).padStart(3, '0')}`,
    drill,
    axis: 'say' as const,
  }));
}

function state(itemId: string, due: string, updatedAt = `${due}T00:00:00.000Z`): ItemState {
  return {
    lang: 'de',
    itemId,
    axis: 'say',
    status: 'known',
    reps: 1,
    due,
    lastSeen: due,
    statusSince: due,
    statusFrom: 'new',
    updatedAt,
  };
}

function mapOf(states: ItemState[]): Map<string, ItemState> {
  return new Map(states.map((s) => [stateKey(s.itemId, s.axis), s]));
}

function maxAdjacentSame(list: Candidate[]): number {
  let n = 0;
  for (let i = 1; i < list.length; i++) if (list[i]?.drill === list[i - 1]?.drill) n++;
  return n;
}

describe('planRound：到期模式', () => {
  it('只出到期的；沒到期和沒練過的不出', () => {
    const nouns = cands('n', 'de.noun', 20);
    const states = mapOf([
      state('n001', TODAY),
      state('n002', addDays(TODAY, -5)),
      state('n003', addDays(TODAY, 1)),
    ]);
    const round = planRound({ mode: 'due', candidates: nouns, states, today: TODAY, rng: seededRng(1) });
    expect(round.map((c) => c.itemId).sort()).toEqual(['n001', 'n002']);
  });

  it('到期超過 10 題：上限 10，等最久的先出', () => {
    const nouns = cands('n', 'de.noun', 28);
    const states = mapOf(nouns.map((c, i) => state(c.itemId, addDays(TODAY, -i))));
    const round = planRound({ mode: 'due', candidates: nouns, states, today: TODAY, rng: seededRng(2) });
    expect(round).toHaveLength(ROUND_SIZE);
    // 到期日最早的十題是 n019–n028。
    const expected = nouns.slice(18).map((c) => c.itemId);
    expect(round.map((c) => c.itemId).sort()).toEqual(expected.sort());
  });

  it('到期不滿 10 題：從 fill 加進沒練過的，一輪最多 3 題新的', () => {
    const nouns = cands('n', 'de.noun', 30);
    const states = mapOf([state('n001', TODAY), state('n002', TODAY), state('n003', addDays(TODAY, 5))]);
    const fill = nouns.slice(0, 15);
    const round = planRound({ mode: 'due', candidates: nouns, fill, states, today: TODAY, rng: seededRng(3) });
    const ids = round.map((c) => c.itemId);
    expect(ids).toHaveLength(2 + NEW_PER_ROUND);
    expect(ids).toContain('n001');
    expect(ids).toContain('n002');
    // 練過但還沒到期的不拿來加。
    expect(ids).not.toContain('n003');
    // 加進來的都在 fill 的範圍裡。
    expect(ids.every((id) => fill.some((c) => c.itemId === id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('newLimit 可以調；到期的已經滿 10 題就不加新的', () => {
    const nouns = cands('n', 'de.noun', 30);
    const none = planRound({ mode: 'due', candidates: nouns, fill: nouns, newLimit: 0, states: new Map(), today: TODAY, rng: seededRng(3) });
    expect(none).toEqual([]);
    const five = planRound({ mode: 'due', candidates: nouns, fill: nouns, newLimit: 5, states: new Map(), today: TODAY, rng: seededRng(3) });
    expect(five).toHaveLength(5);
    const full = mapOf(nouns.slice(0, 12).map((c) => state(c.itemId, TODAY)));
    const round = planRound({ mode: 'due', candidates: nouns, fill: nouns, states: full, today: TODAY, rng: seededRng(3) });
    expect(round).toHaveLength(ROUND_SIZE);
    expect(round.every((c) => full.has(stateKey(c.itemId, c.axis)))).toBe(true);
  });

  it('fill 裡沒有新題就不補，一輪可以不滿 10 題', () => {
    const nouns = cands('n', 'de.noun', 5);
    const states = mapOf([state('n001', TODAY), ...nouns.slice(1).map((c) => state(c.itemId, addDays(TODAY, 9)))]);
    const round = planRound({ mode: 'due', candidates: nouns, fill: nouns, states, today: TODAY, rng: seededRng(4) });
    expect(round.map((c) => c.itemId)).toEqual(['n001']);
  });

  it('沒有 fill 就只出到期的', () => {
    const nouns = cands('n', 'de.noun', 20);
    const round = planRound({ mode: 'due', candidates: nouns, states: new Map(), today: TODAY, rng: seededRng(5) });
    expect(round).toEqual([]);
  });
});

describe('planRound：核心集', () => {
  const nouns = cands('n', 'de.noun', 30);
  const cases = cands('c', 'de.case', 10);
  const all = [...nouns, ...cases];
  // 核心：c003、c001、n010、n011、n012（這就是新題進來的順序）。
  const core = ['c003', 'c001', 'n010', 'n011', 'n012'];
  const ids = (round: Candidate[]) => round.map((c) => c.itemId);

  it('核心裡到期的先出，就算其他題等得更久', () => {
    // 核心 2 題今天才到期；其他 12 題早就到期了。
    const states = mapOf([
      state('n010', TODAY),
      state('c001', TODAY),
      ...nouns.slice(12, 24).map((c) => state(c.itemId, addDays(TODAY, -30))),
    ]);
    const round = planRound({ mode: 'due', candidates: all, core, newLimit: 0, states, today: TODAY, rng: seededRng(1) });
    expect(round).toHaveLength(ROUND_SIZE);
    expect(ids(round)).toContain('n010');
    expect(ids(round)).toContain('c001');
  });

  it('核心裡還沒練過的排在其他到期的前面，照名單的順序，一輪最多 3 題', () => {
    const others = nouns.slice(12, 24);
    const states = mapOf(others.map((c) => state(c.itemId, addDays(TODAY, -30))));
    for (let seed = 0; seed < 10; seed++) {
      const round = planRound({ mode: 'due', candidates: all, core, states, today: TODAY, rng: seededRng(seed) });
      expect(round).toHaveLength(ROUND_SIZE);
      const fresh = ids(round).filter((id) => !states.has(stateKey(id, 'say')));
      // 名單的前三個：c003、c001、n010。
      expect(fresh.sort()).toEqual(['c001', 'c003', 'n010']);
      // 其餘 7 個位置給其他到期的題。
      expect(ids(round).filter((id) => states.has(stateKey(id, 'say')))).toHaveLength(7);
    }
  });

  it('核心到期的已經占滿 10 題：不進新題，也輪不到其他題', () => {
    const bigCore = nouns.slice(0, 12).map((c) => c.itemId);
    const states = mapOf([
      ...nouns.slice(0, 10).map((c) => state(c.itemId, TODAY)),
      ...cases.map((c) => state(c.itemId, addDays(TODAY, -30))),
    ]);
    const round = planRound({ mode: 'due', candidates: all, core: bigCore, states, today: TODAY, rng: seededRng(2) });
    expect(ids(round).sort()).toEqual(nouns.slice(0, 10).map((c) => c.itemId));
  });

  it('核心的新題用掉了名額，就不再從 fill 加', () => {
    const round = planRound({ mode: 'due', candidates: all, core, fill: nouns, states: new Map(), today: TODAY, rng: seededRng(3) });
    expect(ids(round).sort()).toEqual(['c001', 'c003', 'n010']);
  });

  it('核心的新題不到 3 題：剩下的名額給 fill', () => {
    const states = mapOf(['c003', 'c001', 'n010', 'n011'].map((id) => state(id, addDays(TODAY, 9))));
    const fill = nouns.slice(20);
    const round = planRound({ mode: 'due', candidates: all, core, fill, states, today: TODAY, rng: seededRng(4) });
    expect(round).toHaveLength(3);
    expect(ids(round)).toContain('n012');
    expect(ids(round).filter((id) => fill.some((c) => c.itemId === id))).toHaveLength(2);
  });

  it('名單裡出不了題的 id 不影響其他題', () => {
    const round = planRound({ mode: 'due', candidates: all, core: ['x999', 'c003'], states: new Map(), today: TODAY, rng: seededRng(5) });
    expect(ids(round)).toEqual(['c003']);
  });

  it('指定範圍的一輪不看核心集', () => {
    const round = planRound({ mode: 'scope', candidates: nouns, core, states: new Map(), today: TODAY, rng: seededRng(6) });
    expect(round).toHaveLength(ROUND_SIZE);
  });
});

describe('planRound：範圍模式', () => {
  it('到期的先出，再來是沒練過的，最後是最久沒出的', () => {
    const nouns = cands('n', 'de.noun', 12);
    const states = mapOf([
      state('n001', TODAY),
      state('n002', addDays(TODAY, 3), '2026-12-29T10:00:00.000Z'),
      state('n003', addDays(TODAY, 3), '2026-12-20T10:00:00.000Z'),
    ]);
    const round = planRound({ mode: 'scope', candidates: nouns, states, today: TODAY, rng: seededRng(6) });
    const ids = round.map((c) => c.itemId);
    expect(ids).toHaveLength(10);
    expect(ids).toContain('n001'); // 到期
    // 沒練過的有 9 題，全進；剩一個位子都不夠給練過沒到期的。
    expect(ids).not.toContain('n002');
    expect(ids).not.toContain('n003');
  });

  it('範圍內每題各出一次才重複，跨回合也成立', () => {
    const nouns = cands('n', 'de.noun', 25);
    const rng = seededRng(7);
    let states = new Map<string, ItemState>();
    const rounds: string[][] = [];
    let clock = 0;
    for (let round = 0; round < 6; round++) {
      const picked = planRound({ mode: 'scope', candidates: nouns, states, today: TODAY, rng });
      expect(picked).toHaveLength(10);

      // 被選中的一定是最久沒出的：沒選中的題，上次出的時間都不比選中的早。
      const lastSeen = (id: string) => states.get(stateKey(id, 'say'))?.updatedAt ?? '';
      const pickedIds = new Set(picked.map((c) => c.itemId));
      const newestPicked = [...pickedIds].map(lastSeen).sort().at(-1) as string;
      for (const c of nouns) {
        if (!pickedIds.has(c.itemId)) expect(lastSeen(c.itemId) >= newestPicked).toBe(true);
      }

      const next = new Map(states);
      for (const c of picked) {
        clock++;
        const now = new Date(Date.UTC(2026, 11, 30, 9, 0, clock)).toISOString();
        const prev = next.get(stateKey(c.itemId, c.axis));
        next.set(
          stateKey(c.itemId, c.axis),
          applyAnswer(prev, { lang: 'de', itemId: c.itemId, axis: 'say', ok: true, today: TODAY, now }),
        );
      }
      states = next;
      rounds.push(picked.map((c) => c.itemId));
    }
    // 前兩輪 20 題都不重複；第三輪把剩下沒出過的 5 題全部帶上。
    const firstTwo = [...(rounds[0] as string[]), ...(rounds[1] as string[])];
    expect(new Set(firstTwo).size).toBe(20);
    const afterThree = new Set([...firstTwo, ...(rounds[2] as string[])]);
    expect(afterThree.size).toBe(25);
    // 第三輪裡重複的那 5 題，都是第一輪出過的（最久沒出的）。
    const repeats = (rounds[2] as string[]).filter((id) => firstTwo.includes(id));
    expect(repeats).toHaveLength(5);
    expect(repeats.every((id) => (rounds[0] as string[]).includes(id))).toBe(true);
  });

  it('只重測錯題：只出指定的那幾題', () => {
    const nouns = cands('n', 'de.noun', 20);
    const only = new Set(['n004', 'n009', 'n015']);
    const round = planRound({ mode: 'scope', candidates: nouns, states: new Map(), today: TODAY, rng: seededRng(8), only });
    expect(round.map((c) => c.itemId).sort()).toEqual(['n004', 'n009', 'n015']);
  });
});

describe('planRound：共通', () => {
  it('上限是 10，要求更多也不會超過', () => {
    const nouns = cands('n', 'de.noun', 40);
    const round = planRound({ mode: 'scope', candidates: nouns, states: new Map(), today: TODAY, rng: seededRng(9), size: 20 });
    expect(round).toHaveLength(10);
  });

  it('語言包可以另外設上限（法文的聽懂題是 12）；最多到 20', () => {
    const nouns = cands('n', 'de.noun', 40);
    const base = { mode: 'scope' as const, candidates: nouns, states: new Map(), today: TODAY, rng: seededRng(9) };
    expect(planRound({ ...base, limit: 12 })).toHaveLength(12);
    expect(planRound({ ...base, limit: 12, size: 20 })).toHaveLength(12);
    expect(planRound({ ...base, limit: 12, size: 5 })).toHaveLength(5);
    expect(planRound({ ...base, limit: 99 })).toHaveLength(ROUND_MAX);
    // 今天的複習也一樣：上限 12、新題最多 2 題。
    const due = planRound({ mode: 'due', candidates: nouns, core: nouns.map((c) => c.itemId), newLimit: 2, limit: 12, states: new Map(), today: TODAY, rng: seededRng(9) });
    expect(due.map((c) => c.itemId)).toHaveLength(2);
  });

  it('可以要求比 10 少', () => {
    const nouns = cands('n', 'de.noun', 40);
    const round = planRound({ mode: 'scope', candidates: nouns, states: new Map(), today: TODAY, rng: seededRng(9), size: 3 });
    expect(round).toHaveLength(3);
  });

  it('一輪內同一題不重複，即使候選裡出現兩次', () => {
    const nouns = cands('n', 'de.noun', 6);
    const round = planRound({
      mode: 'scope',
      candidates: [...nouns, ...nouns],
      states: new Map(),
      today: TODAY,
      rng: seededRng(10),
    });
    expect(round).toHaveLength(6);
    expect(new Set(round.map((c) => c.itemId)).size).toBe(6);
  });

  it('順序是隨機的：不同的種子排出不同的順序', () => {
    const nouns = cands('n', 'de.noun', 10);
    const a = planRound({ mode: 'scope', candidates: nouns, states: new Map(), today: TODAY, rng: seededRng(11) });
    const b = planRound({ mode: 'scope', candidates: nouns, states: new Map(), today: TODAY, rng: seededRng(12) });
    expect(a.map((c) => c.itemId)).not.toEqual(b.map((c) => c.itemId));
  });

  it('跨類型交錯：到期的名詞、格、語序混在同一輪，相鄰不同類型', () => {
    const all = [...cands('n', 'de.noun', 4), ...cands('c', 'de.case', 3), ...cands('o', 'de.order', 3)];
    const states = mapOf(all.map((c) => state(c.itemId, TODAY)));
    for (let seed = 0; seed < 30; seed++) {
      const round = planRound({ mode: 'due', candidates: all, states, today: TODAY, rng: seededRng(seed) });
      expect(round).toHaveLength(10);
      expect(maxAdjacentSame(round)).toBe(0);
    }
  });
});

describe('interleave', () => {
  it('某一類超過一半時，盡量拆開，其他類不相鄰', () => {
    const list = [...cands('n', 'de.noun', 7), ...cands('c', 'de.case', 3)];
    for (let seed = 0; seed < 30; seed++) {
      const out = interleave(list, seededRng(seed));
      expect(out).toHaveLength(10);
      // 7 個名詞、3 個格：最少也有 3 處名詞相鄰。
      expect(maxAdjacentSame(out)).toBe(3);
    }
  });

  it('只有一類時就是洗牌', () => {
    const list = cands('n', 'de.noun', 5);
    const out = interleave(list, seededRng(1));
    expect(out.map((c) => c.itemId).sort()).toEqual(list.map((c) => c.itemId));
  });
});

describe('reduceRound', () => {
  function play(oks: boolean[]): RoundState {
    let s = startRoundState(oks.length);
    oks.forEach((ok, i) => {
      s = reduceRound(s, { type: 'answered', itemId: `n00${i + 1}`, ok });
      s = reduceRound(s, { type: 'next' });
    });
    return s;
  }

  it('作答 → 回饋 → 下一題 → … → 結算', () => {
    let s = startRoundState(2);
    expect(s).toMatchObject({ phase: 'ask', index: 0 });
    s = reduceRound(s, { type: 'answered', itemId: 'n001', ok: true });
    expect(s).toMatchObject({ phase: 'feedback', index: 0 });
    expect(isRoundComplete(s)).toBe(false);
    s = reduceRound(s, { type: 'next' });
    expect(s).toMatchObject({ phase: 'ask', index: 1 });
    s = reduceRound(s, { type: 'answered', itemId: 'n002', ok: false });
    expect(isRoundComplete(s)).toBe(true);
    s = reduceRound(s, { type: 'next' });
    expect(s.phase).toBe('summary');
    expect(roundScore(s)).toEqual({ correct: 1, total: 2 });
    expect(wrongItemIds(s)).toEqual(['n002']);
  });

  it('回饋中不能再答一次；作答中不能跳下一題', () => {
    let s = startRoundState(2);
    const before = s;
    s = reduceRound(s, { type: 'next' });
    expect(s).toBe(before);
    s = reduceRound(s, { type: 'answered', itemId: 'n001', ok: true });
    const fb = s;
    s = reduceRound(s, { type: 'answered', itemId: 'n001', ok: false });
    expect(s).toBe(fb);
  });

  it('標會、標弱覆寫判定，分數和重測清單跟著變', () => {
    let s = play([true, false, false]);
    s = reduceRound(s, { type: 'marked', index: 1, mark: 'known' }); // 打錯字
    s = reduceRound(s, { type: 'marked', index: 0, mark: 'weak' }); // 猜對的
    expect(s.results.map(effectiveOk)).toEqual([false, true, false]);
    expect(roundScore(s)).toEqual({ correct: 1, total: 3 });
    expect(wrongItemIds(s)).toEqual(['n001', 'n003']);
  });

  it('和判定相同的標記不存；取消標記回到判定', () => {
    let s = play([true, false]);
    s = reduceRound(s, { type: 'marked', index: 0, mark: 'known' });
    expect(s.results[0]).not.toHaveProperty('mark');
    s = reduceRound(s, { type: 'marked', index: 1, mark: 'known' });
    expect(s.results[1]?.mark).toBe('known');
    s = reduceRound(s, { type: 'marked', index: 1, mark: undefined });
    expect(s.results[1]).not.toHaveProperty('mark');
  });

  it('沒有題目就直接是結算', () => {
    expect(startRoundState(0).phase).toBe('summary');
  });
});

describe('reduceRound：新題和忘掉的題分開算', () => {
  /** 一題：是不是新題、答對沒有。 */
  type Step = { id: string; isNew?: boolean; ok: boolean };

  function answer(s: RoundState, step: Step): RoundState {
    const next = reduceRound(s, { type: 'answered', itemId: step.id, ok: step.ok, ...(step.isNew ? { isNew: true } : {}) });
    return reduceRound(next, { type: 'next' });
  }

  it('新題第一次答錯：這一輪多一題，排在最後再問同一題', () => {
    let s = startRoundState(3);
    s = answer(s, { id: 'n001', ok: true });
    s = reduceRound(s, { type: 'answered', itemId: 'n002', ok: false, isNew: true });
    expect(s).toMatchObject({ base: 3, total: 4, reasks: [1] });
    expect(s.results[1]).toMatchObject({ isNew: true, fresh: true, ok: false });
    expect(isRoundComplete(s)).toBe(false);
    s = reduceRound(s, { type: 'next' });
    s = answer(s, { id: 'n003', ok: true });
    // 第 4 次作答出的是原本的第 2 題。
    expect(s).toMatchObject({ phase: 'ask', index: 3 });
    expect(sourceIndex(s, 3)).toBe(1);
    expect(sourceIndex(s, 2)).toBe(2);
    s = reduceRound(s, { type: 'answered', itemId: 'n002', ok: true, isNew: true });
    expect(s.results[3]).toMatchObject({ isNew: true, again: true, ok: true });
    expect(s.results[3]).not.toHaveProperty('fresh');
    expect(isRoundComplete(s)).toBe(true);
    s = reduceRound(s, { type: 'next' });
    expect(s.phase).toBe('summary');
  });

  it('再問的那一次答錯，不會再多問一次', () => {
    let s = startRoundState(1);
    s = answer(s, { id: 'n001', isNew: true, ok: false });
    expect(s).toMatchObject({ total: 2, phase: 'ask', index: 1 });
    s = answer(s, { id: 'n001', isNew: true, ok: false });
    expect(s).toMatchObject({ total: 2, phase: 'summary' });
    expect(wrongItemIds(s)).toEqual(['n001']);
  });

  it('新題第一次就答對、或不是新題的答錯：都不多問', () => {
    let s = startRoundState(2);
    s = answer(s, { id: 'n001', isNew: true, ok: true });
    s = answer(s, { id: 'n002', ok: false });
    expect(s).toMatchObject({ total: 2, phase: 'summary', reasks: [] });
  });

  it('分數只算不是新題的；新題另外算', () => {
    let s = startRoundState(5);
    s = answer(s, { id: 'n001', ok: true });
    s = answer(s, { id: 'n002', ok: false });
    s = answer(s, { id: 'n003', isNew: true, ok: true }); // 第一次就會
    s = answer(s, { id: 'n004', isNew: true, ok: false }); // 再問一次才會
    s = answer(s, { id: 'n005', isNew: true, ok: false }); // 再問還是不會
    s = answer(s, { id: 'n004', isNew: true, ok: true });
    s = answer(s, { id: 'n005', isNew: true, ok: false });
    expect(s.phase).toBe('summary');
    expect(roundScore(s)).toEqual({ correct: 1, total: 2 });
    expect(newItemScore(s)).toEqual({ total: 3, first: 1, later: 1 });
    // 一題一列，照第一次出現的順序；新題看的是最後一次。
    expect(finalResults(s).map((r) => [r.itemId, r.ok])).toEqual([
      ['n001', true],
      ['n002', false],
      ['n003', true],
      ['n004', true],
      ['n005', false],
    ]);
    expect(wrongItemIds(s)).toEqual(['n002', 'n005']);
  });

  it('改標改的是再問的那一次；第一次答錯的那一筆不能改', () => {
    let s = startRoundState(1);
    s = answer(s, { id: 'n001', isNew: true, ok: false });
    s = answer(s, { id: 'n001', isNew: true, ok: false });
    const before = s;
    expect(reduceRound(s, { type: 'marked', index: 0, mark: 'known' })).toBe(before);
    s = reduceRound(s, { type: 'marked', index: 1, mark: 'known' });
    expect(newItemScore(s)).toEqual({ total: 1, first: 0, later: 1 });
    expect(wrongItemIds(s)).toEqual([]);
  });

  it('全部都是新題：分數是 0／0', () => {
    let s = startRoundState(2);
    s = answer(s, { id: 'n001', isNew: true, ok: true });
    s = answer(s, { id: 'n002', isNew: true, ok: true });
    expect(roundScore(s)).toEqual({ correct: 0, total: 0 });
    expect(newItemScore(s)).toEqual({ total: 2, first: 2, later: 0 });
  });
});
