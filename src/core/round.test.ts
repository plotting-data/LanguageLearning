import { describe, expect, it } from 'vitest';
import { addDays } from './day';
import {
  ROUND_SIZE,
  effectiveOk,
  interleave,
  isRoundComplete,
  planRound,
  reduceRound,
  roundScore,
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

  it('到期不滿 10 題：用 fill 裡沒練過的補滿', () => {
    const nouns = cands('n', 'de.noun', 30);
    const states = mapOf([state('n001', TODAY), state('n002', TODAY), state('n003', addDays(TODAY, 5))]);
    const fill = nouns.slice(0, 15);
    const round = planRound({ mode: 'due', candidates: nouns, fill, states, today: TODAY, rng: seededRng(3) });
    const ids = round.map((c) => c.itemId);
    expect(ids).toHaveLength(10);
    expect(ids).toContain('n001');
    expect(ids).toContain('n002');
    // 練過但還沒到期的不拿來補。
    expect(ids).not.toContain('n003');
    // 補的都在 fill 的範圍裡。
    expect(ids.every((id) => fill.some((c) => c.itemId === id))).toBe(true);
    expect(new Set(ids).size).toBe(10);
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
