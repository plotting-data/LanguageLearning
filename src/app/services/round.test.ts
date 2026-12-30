import { describe, expect, it } from 'vitest';
import { addDays } from '../../core/day';
import { PLAN_STATE_ID, PLAN_STATE_KIND } from '../../core/plan';
import { MemoryStorage } from '../../storage/memory';
import { TEST_NOUNS, counterIds, fixedClock, rightAnswer, testPack, testRng } from '../../test/fixtures';
import {
  DUE_ROUND_LABEL,
  describeScope,
  prepareRound,
  queryFromScope,
  requestFromQuery,
  type RoundDeps,
  type RoundSession,
} from './round';

const TODAY = '2026-12-30';

function setup(seed = 42) {
  const storage = new MemoryStorage();
  const clock = fixedClock('2026-12-30T09:00:00');
  const deps: RoundDeps = { storage, clock, rng: testRng(seed), newId: counterIds() };
  return { storage, clock, deps, pack: testPack() };
}

function nounOf(session: RoundSession, index = session.state.index) {
  const id = session.items[index]?.question.itemId;
  const found = TEST_NOUNS.find((n) => n.id === id);
  if (!found) throw new Error(`找不到 ${String(id)}`);
  return found;
}

/** 依序作答：true 答對、false 答錯。 */
async function play(session: RoundSession, oks: boolean[]): Promise<void> {
  for (const ok of oks) {
    const { saved } = session.answer(ok ? rightAnswer(nounOf(session)) : 'der Quatsch');
    await saved;
    session.next();
  }
}

describe('今天的複習（到期模式）', () => {
  it('沒有到期的：用週計畫目前這一段裡沒練過的補，補不滿就不滿', async () => {
    const { deps, pack } = setup();
    const session = await prepareRound(deps, pack, { kind: 'due' });
    // 第一段的範圍是家具（6 題）；動詞還沒有練習，不算。
    expect(session?.items.map((i) => i.question.itemId).sort()).toEqual(['n001', 'n002', 'n003', 'n004', 'n005', 'n006']);
    expect(session?.source).toBe('due');
    expect(session?.scopeLabel).toBe(DUE_ROUND_LABEL);
  });

  it('驗收勾了就進下一段，補的範圍跟著換', async () => {
    const { deps, storage, pack } = setup();
    await storage.setPackState({ lang: 'de', kind: PLAN_STATE_KIND, id: PLAN_STATE_ID, value: { done: { 'w1.check': TODAY } }, updatedAt: 'x' });
    const session = await prepareRound(deps, pack, { kind: 'due' });
    expect(session?.items.map((i) => i.question.itemId).sort()).toEqual(['n007', 'n008', 'n009', 'n010', 'n011', 'n012']);
  });

  it('到期的先出，不夠再補新的；練過但沒到期的不出', async () => {
    const { deps, storage, clock, pack } = setup();
    const first = await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.noun', where: { theme: 'food' } } });
    await play(first as RoundSession, [false, false, true, true, true, true]);
    const wrongIds = (first as RoundSession).items.slice(0, 2).map((i) => i.question.itemId);

    clock.advanceDays(1); // 答錯的兩題今天到期；答對的四題還要再兩天
    const session = await prepareRound(deps, pack, { kind: 'due' });
    const ids = (session as RoundSession).items.map((i) => i.question.itemId);
    expect(ids).toHaveLength(8); // 2 題到期 + 家具 6 題新的
    for (const id of wrongIds) expect(ids).toContain(id);
    expect(ids.filter((id) => TEST_NOUNS.find((n) => n.id === id)?.theme === 'food')).toHaveLength(2);
    expect(await storage.getItemStates('de')).toHaveLength(6);
  });

  it('沒有到期、這一段也沒有新題：回 null', async () => {
    const { deps, pack } = setup();
    const furniture = await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.noun', where: { theme: 'furniture' } } });
    await play(furniture as RoundSession, [true, true, true, true, true, true]);
    expect(await prepareRound(deps, pack, { kind: 'due' })).toBeNull();
  });
});

describe('作答與寫入', () => {
  it('每答一題就寫一筆作答紀錄，對錯都寫，帶著我打的內容', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session);

    const { verdict, saved } = session.answer(rightAnswer(first));
    expect(verdict.ok).toBe(true);
    expect(session.state.phase).toBe('feedback'); // 判題和推進是同步的
    await saved;
    session.next();
    const second = nounOf(session);
    await session.answer('die Quatsch, Quatschen').saved;

    const attempts = await storage.listAttempts({ lang: 'de' });
    expect(attempts).toHaveLength(2);
    const byItem = Object.fromEntries(attempts.map((a) => [a.itemId, a]));
    expect(byItem[first.id]).toMatchObject({ ok: true, typed: rightAnswer(first), drill: 'de.noun', day: TODAY, roundId: session.id });
    expect(byItem[second.id]).toMatchObject({ ok: false, typed: 'die Quatsch, Quatschen' });
    expect(byItem[second.id]?.expected).toContain(second.de);
  });

  it('作答紀錄和狀態裡沒有任何作答時間長度', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    await play(session, [true, false]);
    const dump = JSON.stringify([await storage.listAttempts({ lang: 'de' }), await storage.getItemStates('de')]);
    expect(dump).not.toMatch(/elapsed|duration|startedAt|seconds|\bms\b/i);
    expect(Object.keys((await storage.listAttempts({ lang: 'de' }))[0] ?? {}).sort()).toEqual(
      ['at', 'day', 'drill', 'expected', 'id', 'itemId', 'lang', 'ok', 'roundId', 'typed'].sort(),
    );
  });

  it('答對：會、3 天後到期。答錯：弱、明天到期', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const [a, b] = [nounOf(session, 0), nounOf(session, 1)];
    await play(session, [true, false]);
    const states = Object.fromEntries((await storage.getItemStates('de')).map((s) => [s.itemId, s]));
    expect(states[a.id]).toMatchObject({ status: 'known', reps: 1, due: addDays(TODAY, 3) });
    expect(states[b.id]).toMatchObject({ status: 'weak', reps: 0, due: addDays(TODAY, 1) });
  });

  it('回合紀錄只在答完最後一題時寫一次', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    await play(session, [true, true, false, true, true]);
    expect(await storage.listRounds('de')).toEqual([]);

    await session.answer('der Quatsch').saved;
    const rounds = await storage.listRounds('de');
    expect(rounds).toHaveLength(1);
    expect(rounds[0]).toMatchObject({
      id: session.id,
      source: 'due',
      scopeLabel: DUE_ROUND_LABEL,
      drills: ['de.noun'],
      total: 6,
      correct: 4,
      day: TODAY,
    });
    expect(rounds[0]?.itemIds).toEqual(session.items.map((i) => i.question.itemId));

    session.next();
    expect(session.state.phase).toBe('summary');
    expect(await storage.listRounds('de')).toHaveLength(1);
  });

  it('中途離開：作答紀錄留著，但沒有回合紀錄', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    await play(session, [true, false, true]);
    expect(await storage.listAttempts({ lang: 'de' })).toHaveLength(3);
    expect(await storage.listRounds('de')).toEqual([]);
  });

  it('不是作答的時候不能答', async () => {
    const { deps, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    await session.answer('der Quatsch').saved;
    expect(() => session.answer('der Quatsch')).toThrow();
  });
});

describe('結算頁的標記', () => {
  it('打錯字標會：狀態改成答對的樣子，作答紀錄記下覆寫，回合的答對數跟著改', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session, 0);
    await play(session, [false, true, true, true, true, true]);
    expect((await storage.listRounds('de'))[0]?.correct).toBe(5);

    await session.mark(0, 'known');
    const state = (await storage.getItemStates('de')).find((s) => s.itemId === first.id);
    expect(state).toMatchObject({ status: 'known', reps: 1, due: addDays(TODAY, 3), statusFrom: 'new' });
    const attempt = (await storage.listAttempts({ lang: 'de', itemId: first.id }))[0];
    expect(attempt).toMatchObject({ ok: false, overridden: 'known' });
    expect((await storage.listRounds('de'))[0]?.correct).toBe(6);
    expect(session.wrongItems()).toEqual([]);
  });

  it('猜對的標弱：狀態改成答錯的樣子', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session, 0);
    await play(session, [true, true, true, true, true, true]);
    await session.mark(0, 'weak');
    const state = (await storage.getItemStates('de')).find((s) => s.itemId === first.id);
    expect(state).toMatchObject({ status: 'weak', reps: 0, due: addDays(TODAY, 1) });
    expect((await storage.listRounds('de'))[0]?.correct).toBe(5);
    expect(session.wrongItems().map((i) => i.question.itemId)).toEqual([first.id]);
  });

  it('標來標去結果一致：改回原本的判定，覆寫就拿掉', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session, 0);
    await play(session, [false, true, true, true, true, true]);
    await session.mark(0, 'known');
    await session.mark(0, 'weak');
    const state = (await storage.getItemStates('de')).find((s) => s.itemId === first.id);
    expect(state).toMatchObject({ status: 'weak', reps: 0 });
    expect((await storage.listAttempts({ lang: 'de', itemId: first.id }))[0]).not.toHaveProperty('overridden');
    expect((await storage.listRounds('de'))[0]?.correct).toBe(5);
  });

  it('到期的題答錯後標會：從作答前的階數往上升，不是從頭算', async () => {
    const { deps, storage, clock, pack } = setup();
    const warmup = (await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.noun', ids: ['n001'] } })) as RoundSession;
    await play(warmup, [true]); // n001：第 1 階，3 天後到期
    clock.advanceDays(3);
    const session = (await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.noun', ids: ['n001'] } })) as RoundSession;
    await play(session, [false]);
    await session.mark(0, 'known');
    const state = (await storage.getItemStates('de')).find((s) => s.itemId === 'n001');
    expect(state).toMatchObject({ status: 'known', reps: 2, due: addDays('2027-01-02', 7) });
  });
});

describe('只重測錯題', () => {
  it('只出答錯的那幾題；重測答對不改狀態，隔天答對才變會', async () => {
    const { deps, storage, clock, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    await play(session, [false, true, false, true, true, true]);
    const wrong = session.wrongItems();
    expect(wrong).toHaveLength(2);

    const retest = (await prepareRound(deps, pack, { kind: 'retest', items: wrong, label: `重測 · ${session.scopeLabel}` })) as RoundSession;
    expect(retest.source).toBe('retest');
    expect(retest.items.map((i) => i.question.itemId).sort()).toEqual(wrong.map((i) => i.question.itemId).sort());
    await play(retest, [true, true]);

    const wrongIds = wrong.map((i) => i.question.itemId);
    const after = (await storage.getItemStates('de')).filter((s) => wrongIds.includes(s.itemId));
    for (const s of after) expect(s).toMatchObject({ status: 'weak', reps: 0, due: addDays(TODAY, 1) });
    // 重測也留作答紀錄和回合紀錄。
    expect(await storage.listAttempts({ lang: 'de' })).toHaveLength(8);
    expect((await storage.listRounds('de')).map((r) => r.source).sort()).toEqual(['due', 'retest']);

    clock.advanceDays(1);
    const next = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    expect(next.items.map((i) => i.question.itemId).sort()).toEqual([...wrongIds].sort());
    await play(next, [true, true]);
    const later = (await storage.getItemStates('de')).filter((s) => wrongIds.includes(s.itemId));
    for (const s of later) expect(s).toMatchObject({ status: 'known', reps: 1, statusFrom: 'weak' });
  });
});

describe('指定範圍', () => {
  it('只出這個範圍的題，標題帶範圍的顯示名', async () => {
    const { deps, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.noun', where: { theme: 'jobs' } } })) as RoundSession;
    expect(session.items.map((i) => i.question.itemId).sort()).toEqual(['n013', 'n014']);
    expect(session.scopeLabel).toBe('名詞性別 · 職業');
    expect(session.source).toBe('scope');
  });

  it('一輪最多 10 題', async () => {
    const { deps, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.noun' } })) as RoundSession;
    expect(session.items).toHaveLength(10);
    expect(new Set(session.items.map((i) => i.question.itemId)).size).toBe(10);
  });

  it('沒有這個練習、或範圍裡沒有題目：回 null', async () => {
    const { deps, pack } = setup();
    expect(await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.verb' } })).toBeNull();
    expect(await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.noun', where: { theme: 'nothing' } } })).toBeNull();
  });

  it('describeScope：多個條件、查不到顯示名的值', () => {
    const { pack } = setup();
    expect(describeScope(pack, { drill: 'de.noun' })).toBe('名詞性別');
    expect(describeScope(pack, { drill: 'de.noun', where: { theme: ['furniture', 'food'], gender: 'f' } })).toBe('名詞性別 · 家具、食物 · die');
    expect(describeScope(pack, { drill: 'de.noun', where: { theme: 'unknown' } })).toBe('名詞性別 · unknown');
    expect(describeScope(pack, { drill: 'de.noun', ids: ['n001', 'n002'] })).toBe('名詞性別 · 指定 2 題');
  });
});

describe('網址和範圍互轉', () => {
  it('?src=due 和沒有參數都是今天的複習', () => {
    expect(requestFromQuery({ src: 'due' })).toEqual({ kind: 'due' });
    expect(requestFromQuery({})).toEqual({ kind: 'due' });
  });

  it('?drill=…&theme=a,b 是指定範圍', () => {
    expect(requestFromQuery({ drill: 'de.noun', theme: 'furniture,food', gender: 'f' })).toEqual({
      kind: 'scope',
      scope: { drill: 'de.noun', where: { theme: ['furniture', 'food'], gender: 'f' } },
    });
    expect(requestFromQuery({ drill: 'de.noun', ids: 'n001,n002' })).toEqual({
      kind: 'scope',
      scope: { drill: 'de.noun', ids: ['n001', 'n002'] },
    });
    expect(requestFromQuery({ drill: 'de.noun' })).toEqual({ kind: 'scope', scope: { drill: 'de.noun' } });
  });

  it('看不懂的回 null', () => {
    expect(requestFromQuery({ src: 'whatever' })).toBeNull();
  });

  it('範圍轉成網址參數再轉回來，是同一個範圍', () => {
    const scope = { drill: 'de.case', where: { caseType: 'dat', artType: ['def', 'contr'] }, ids: ['c001'] };
    expect(requestFromQuery(queryFromScope(scope))).toEqual({ kind: 'scope', scope });
  });
});
