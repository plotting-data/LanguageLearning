import { describe, expect, it } from 'vitest';
import { addDays } from '../../core/day';
import { PLAN_STATE_ID, PLAN_STATE_KIND } from '../../core/plan';
import { MemoryStorage } from '../../storage/memory';
import { TEST_META, TEST_NOUNS, TEST_PLAN, counterIds, fixedClock, rightAnswer, testPack, testRng } from '../../test/fixtures';
import {
  DUE_ROUND_LABEL,
  countDueRound,
  dueRoundMix,
  describeScope,
  prepareRound,
  queryFromScope,
  requestFromQuery,
  type RoundDeps,
  type RoundSession,
} from './round';

const TODAY = '2026-12-30';
const FURNITURE = ['n001', 'n002', 'n003', 'n004', 'n005', 'n006'];
const FOOD = ['n007', 'n008', 'n009', 'n010', 'n011', 'n012'];

function setup(seed = 42) {
  const storage = new MemoryStorage();
  const clock = fixedClock('2026-12-30T09:00:00');
  const deps: RoundDeps = { storage, clock, rng: testRng(seed), newId: counterIds() };
  return { storage, clock, deps, pack: testPack() };
}

/**
 * 把這幾題變成「練過、到期了」：第 1 階、狀態會。
 * 沒有狀態的題是新題，新題有自己的規則（見下面「新題和忘掉的題分開算」），
 * 所以其他測試都先把題目放成練過的。
 */
async function seedDue(storage: MemoryStorage, ids: readonly string[], due = TODAY): Promise<void> {
  const seen = addDays(due, -3);
  for (const itemId of ids) {
    await storage.setItemState({
      lang: 'de',
      itemId,
      axis: 'say',
      status: 'known',
      reps: 1,
      due,
      lastCorrect: seen,
      lastSeen: seen,
      statusSince: seen,
      statusFrom: 'new',
      updatedAt: `${seen}T09:00:00.000Z`,
    });
  }
}

/** 第 position 次作答出的是哪個名詞（預設是現在這一題）。 */
function nounOf(session: RoundSession, position = session.state.index) {
  const id = session.itemAt(position)?.question.itemId;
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

const idsOf = (session: RoundSession | null) => (session?.items ?? []).map((i) => i.question.itemId);

describe('今天的複習（到期模式）', () => {
  it('沒有到期的：從週計畫目前這一段加進沒練過的，一輪最多 3 題新的', async () => {
    const { deps, pack } = setup();
    const session = await prepareRound(deps, pack, { kind: 'due' });
    // 第一段的範圍是家具（6 題）；動詞還沒有練習，不算。
    expect(idsOf(session)).toHaveLength(3);
    expect(idsOf(session).every((id) => FURNITURE.includes(id))).toBe(true);
    expect(session?.items.every((i) => i.isNew)).toBe(true);
    expect(session?.source).toBe('due');
    expect(session?.scopeLabel).toBe(DUE_ROUND_LABEL);
  });

  it('驗收勾了就進下一段，新題的範圍跟著換', async () => {
    const { deps, storage, pack } = setup();
    await storage.setPackState({ lang: 'de', kind: PLAN_STATE_KIND, id: PLAN_STATE_ID, value: { done: { 'w1.check': TODAY } }, updatedAt: 'x' });
    const session = await prepareRound(deps, pack, { kind: 'due' });
    expect(idsOf(session)).toHaveLength(3);
    expect(idsOf(session).every((id) => FOOD.includes(id))).toBe(true);
  });

  it('到期的先出，再加新的；練過但沒到期的不出', async () => {
    const { deps, storage, pack } = setup();
    await seedDue(storage, ['n007', 'n008']);
    await seedDue(storage, ['n009', 'n010', 'n011', 'n012'], addDays(TODAY, 2));
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const ids = idsOf(session);
    expect(ids).toHaveLength(5); // 2 題到期 + 家具 3 題新的
    expect(ids).toContain('n007');
    expect(ids).toContain('n008');
    expect(ids.filter((id) => FOOD.includes(id))).toHaveLength(2);
    expect(session.items.filter((i) => i.isNew).map((i) => i.question.itemId).every((id) => FURNITURE.includes(id))).toBe(true);
  });

  it('到期的已經有 10 題：不加新的', async () => {
    const { deps, storage, pack } = setup();
    await seedDue(storage, [...FOOD, 'n013', 'n014', 'n001', 'n002']);
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    expect(session.items).toHaveLength(10);
    expect(session.items.some((i) => i.isNew)).toBe(false);
  });

  it('沒有到期、這一段也沒有新題：回 null', async () => {
    const { deps, pack } = setup();
    const furniture = await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.noun', where: { theme: 'furniture' } } });
    await play(furniture as RoundSession, [true, true, true, true, true, true]);
    expect(await prepareRound(deps, pack, { kind: 'due' })).toBeNull();
  });

  it('核心集：核心到期的和核心的新題先進來，新題照名單的順序', async () => {
    const { deps, storage } = setup();
    // 核心：職業兩題、食物兩題。名單的順序是 n014、n013、n012、n011。
    const pack = testPack(TEST_NOUNS, TEST_PLAN, { ...TEST_META, core: { limit: 10, ids: ['n014', 'n013', 'n012', 'n011'] } });
    await seedDue(storage, ['n013']); // 核心裡到期的
    await seedDue(storage, [...FURNITURE, 'n007', 'n008', 'n009', 'n010'], addDays(TODAY, -20)); // 其他到期的，等得更久
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const ids = idsOf(session);
    expect(ids).toHaveLength(10);
    expect(ids).toContain('n013');
    // 核心的新題照名單的順序拿前 3 個：n014、n012、n011（n013 練過了）。
    expect(session.items.filter((i) => i.isNew).map((i) => i.question.itemId).sort()).toEqual(['n011', 'n012', 'n014']);
    // 剩下 6 個位置才給其他到期的。
    expect(ids.filter((id) => [...FURNITURE, 'n007', 'n008', 'n009', 'n010'].includes(id))).toHaveLength(6);
  });

  it('countDueRound：現在開一輪會有幾題，和實際開出來的一樣', async () => {
    const { deps, storage, pack } = setup();
    expect(await countDueRound(storage, pack, TODAY)).toBe(3);
    await seedDue(storage, ['n007', 'n008']);
    expect(await countDueRound(storage, pack, TODAY)).toBe(5);
    expect(idsOf(await prepareRound(deps, pack, { kind: 'due' }))).toHaveLength(5);
    await seedDue(storage, [...FURNITURE, ...FOOD, 'n013', 'n014']);
    expect(await countDueRound(storage, pack, TODAY)).toBe(10);
    // 都練過、都還沒到期：0 題。
    await seedDue(storage, TEST_NOUNS.map((n) => n.id), addDays(TODAY, 5));
    expect(await countDueRound(storage, pack, TODAY)).toBe(0);
  });

  it('dueRoundMix：那一輪裡到期的幾題、新的幾題，和實際開出來的一樣', async () => {
    const { deps, storage, pack } = setup();
    expect(await dueRoundMix(storage, pack, TODAY)).toEqual({ due: 0, fresh: 3 });
    await seedDue(storage, ['n007', 'n008']);
    expect(await dueRoundMix(storage, pack, TODAY)).toEqual({ due: 2, fresh: 3 });
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    expect(session.items.filter((i) => i.isNew)).toHaveLength(3);
    expect(session.items.filter((i) => !i.isNew)).toHaveLength(2);
    // 到期的滿一輪：不加新的。
    await seedDue(storage, [...FURNITURE, ...FOOD, 'n013', 'n014']);
    const full = await dueRoundMix(storage, pack, TODAY);
    expect(full).toEqual({ due: 10, fresh: 0 });
    // 和實際開出來的那一輪一樣：十題，沒有新題。
    const fullSession = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    expect(fullSession.items).toHaveLength(10);
    expect(fullSession.items.filter((i) => i.isNew)).toHaveLength(0);
    // 只是數：沒有寫任何東西。
    expect(await storage.listRounds('de')).toEqual([]);
    expect(await storage.listAttempts({ lang: 'de' })).toEqual([]);
  });
});

describe('作答與寫入', () => {
  it('每答一題就寫一筆作答紀錄，對錯都寫，帶著我打的內容', async () => {
    const { deps, storage, pack } = setup();
    await seedDue(storage, FURNITURE);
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
    await seedDue(storage, FURNITURE);
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    await play(session, [true, false]);
    const dump = JSON.stringify([await storage.listAttempts({ lang: 'de' }), await storage.getItemStates('de')]);
    expect(dump).not.toMatch(/elapsed|duration|startedAt|seconds|\bms\b/i);
    expect(Object.keys((await storage.listAttempts({ lang: 'de' }))[0] ?? {}).sort()).toEqual(
      ['at', 'day', 'drill', 'expected', 'id', 'itemId', 'lang', 'ok', 'roundId', 'typed'].sort(),
    );
  });

  it('練過的題。答對：升一階，從今天起算。答錯：弱、明天到期', async () => {
    const { deps, storage, pack } = setup();
    await seedDue(storage, FURNITURE);
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const [a, b] = [nounOf(session, 0), nounOf(session, 1)];
    await play(session, [true, false]);
    const states = Object.fromEntries((await storage.getItemStates('de')).map((s) => [s.itemId, s]));
    expect(states[a.id]).toMatchObject({ status: 'known', reps: 2, due: addDays(TODAY, 7) });
    expect(states[b.id]).toMatchObject({ status: 'weak', reps: 0, due: addDays(TODAY, 1), statusFrom: 'known' });
    // 練過的題答錯不會多問一次。
    expect(session.state.total).toBe(6);
  });

  it('回合紀錄只在答完最後一題時寫一次', async () => {
    const { deps, storage, pack } = setup();
    await seedDue(storage, FURNITURE);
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
    await seedDue(storage, FURNITURE);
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

describe('新題和忘掉的題分開算', () => {
  it('新題第一次就答對：第 1 階，3 天後到期，狀態會；不多問', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session);
    const { fresh, saved } = session.answer(rightAnswer(first));
    await saved;
    expect(fresh).toBe(false);
    expect(session.state.total).toBe(3);
    const state = (await storage.getItemStates('de')).find((s) => s.itemId === first.id);
    expect(state).toMatchObject({ status: 'known', reps: 1, due: addDays(TODAY, 3), statusFrom: 'new' });
  });

  it('新題第一次答錯：只寫作答紀錄，沒有狀態，不是弱；這一輪多一題，最後再問同一題', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session);
    const firstQuestion = session.current?.question;
    const { fresh, saved } = session.answer('der Quatsch');
    await saved;
    expect(fresh).toBe(true);
    expect(session.state).toMatchObject({ base: 3, total: 4 });
    expect(await storage.getItemStates('de')).toEqual([]);
    expect(await storage.listAttempts({ lang: 'de' })).toMatchObject([{ itemId: first.id, ok: false, fresh: true }]);

    session.next();
    await play(session, [true, true]);
    // 第 4 次作答：同一題，題目內容一樣，只是換了一個鍵讓畫面當成新的一題。
    expect(session.state).toMatchObject({ phase: 'ask', index: 3 });
    expect(nounOf(session).id).toBe(first.id);
    expect(session.current?.question.payload).toEqual(firstQuestion?.payload);
    expect(session.current?.question.qid).not.toBe(firstQuestion?.qid);
    expect(session.current).toBe(session.current); // 同一個物件，畫面不會重設
  });

  it('再問一次答對：第 0 階、明天到期、狀態會；那一筆作答紀錄不是 fresh', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session);
    await play(session, [false, true, true, true]);
    expect(session.state.phase).toBe('summary');
    const state = (await storage.getItemStates('de')).find((s) => s.itemId === first.id);
    expect(state).toMatchObject({ status: 'known', reps: 0, due: addDays(TODAY, 1), statusFrom: 'new', lastCorrect: TODAY });
    const attempts = await storage.listAttempts({ lang: 'de', itemId: first.id });
    expect(attempts).toHaveLength(2);
    expect(attempts.filter((a) => a.fresh)).toHaveLength(1);
    expect(attempts.find((a) => !a.fresh)).toMatchObject({ ok: true });
  });

  it('再問一次還是錯：第 0 階、明天到期、狀態弱；不會再問第三次', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session);
    await play(session, [false, true, true, false]);
    expect(session.state).toMatchObject({ phase: 'summary', total: 4 });
    const state = (await storage.getItemStates('de')).find((s) => s.itemId === first.id);
    expect(state).toMatchObject({ status: 'weak', reps: 0, due: addDays(TODAY, 1), statusFrom: 'new' });
    expect(session.wrongItems().map((i) => i.question.itemId)).toEqual([first.id]);
  });

  it('沒做到再問就離開：這一題還是新題，下次照樣當新題出', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session);
    await session.answer('der Quatsch').saved;
    // 離開。另外兩題沒答，再問也沒做。
    expect(await storage.getItemStates('de')).toEqual([]);
    expect(await storage.listRounds('de')).toEqual([]);
    const again = (await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.noun', ids: [first.id] } })) as RoundSession;
    expect(again.items[0]?.isNew).toBe(true);
  });

  it('回合紀錄一題算一次，看每一題最後一次作答', async () => {
    const { deps, storage, pack } = setup();
    await seedDue(storage, ['n007']); // 一題練過的，加上三題新的
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    expect(session.items).toHaveLength(4);
    // 每一題第一次都答錯：練過的那題就是錯，三題新題各再問一次。
    await play(session, [false, false, false, false]);
    expect(session.state).toMatchObject({ base: 4, total: 7, phase: 'ask' });
    expect(await storage.listRounds('de')).toEqual([]);
    await play(session, [true, true, false]);
    const [round] = await storage.listRounds('de');
    expect(round).toMatchObject({ total: 4, correct: 2 });
    expect(round?.itemIds).toHaveLength(4);
    expect(await storage.listAttempts({ lang: 'de' })).toHaveLength(7);
  });

  it('結算頁改標：改的是再問的那一次，狀態照「再問一次」的規則算', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session);
    await play(session, [false, true, true, false]);

    // 第一次答錯的那一筆（第 0 次作答）不能改。
    await session.mark(0, 'known');
    expect((await storage.getItemStates('de')).find((s) => s.itemId === first.id)?.status).toBe('weak');

    // 再問的那一次（第 3 次作答）標成會：第 0 階、明天到期、狀態會。
    await session.mark(3, 'known');
    const state = (await storage.getItemStates('de')).find((s) => s.itemId === first.id);
    expect(state).toMatchObject({ status: 'known', reps: 0, due: addDays(TODAY, 1) });
    expect((await storage.listRounds('de'))[0]).toMatchObject({ total: 3, correct: 3 });
    expect(session.wrongItems()).toEqual([]);
    const attempts = await storage.listAttempts({ lang: 'de', itemId: first.id });
    expect(attempts.find((a) => a.fresh)).not.toHaveProperty('overridden');
    expect(attempts.find((a) => !a.fresh)).toMatchObject({ ok: false, overridden: 'known' });
  });

  it('新題第一次就答對、結算頁標成弱：弱、明天到期', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session, 0);
    await play(session, [true, true, true]);
    await session.mark(0, 'weak');
    const state = (await storage.getItemStates('de')).find((s) => s.itemId === first.id);
    expect(state).toMatchObject({ status: 'weak', reps: 0, due: addDays(TODAY, 1), statusFrom: 'new' });
  });

  it('指定範圍的一輪也一樣：新題答錯不算弱，最後再問', async () => {
    const { deps, storage, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.noun', where: { theme: 'jobs' } } })) as RoundSession;
    await play(session, [false, false]);
    expect(session.state).toMatchObject({ base: 2, total: 4, phase: 'ask' });
    expect(await storage.getItemStates('de')).toEqual([]);
    await play(session, [true, false]);
    const states = await storage.getItemStates('de');
    expect(states.map((s) => s.status).sort()).toEqual(['known', 'weak']);
    expect(states.every((s) => s.reps === 0 && s.due === addDays(TODAY, 1))).toBe(true);
  });
});

describe('結算頁的標記', () => {
  it('打錯字標會：狀態改成答對的樣子，作答紀錄記下覆寫，回合的答對數跟著改', async () => {
    const { deps, storage, pack } = setup();
    await seedDue(storage, FURNITURE);
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const first = nounOf(session, 0);
    await play(session, [false, true, true, true, true, true]);
    expect((await storage.listRounds('de'))[0]?.correct).toBe(5);

    await session.mark(0, 'known');
    const state = (await storage.getItemStates('de')).find((s) => s.itemId === first.id);
    expect(state).toMatchObject({ status: 'known', reps: 2, due: addDays(TODAY, 7), statusFrom: 'new' });
    const attempt = (await storage.listAttempts({ lang: 'de', itemId: first.id }))[0];
    expect(attempt).toMatchObject({ ok: false, overridden: 'known' });
    expect((await storage.listRounds('de'))[0]?.correct).toBe(6);
    expect(session.wrongItems()).toEqual([]);
  });

  it('猜對的標弱：狀態改成答錯的樣子', async () => {
    const { deps, storage, pack } = setup();
    await seedDue(storage, FURNITURE);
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
    await seedDue(storage, FURNITURE);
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
    await seedDue(storage, FURNITURE);
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    await play(session, [false, true, false, true, true, true]);
    const wrong = session.wrongItems();
    expect(wrong).toHaveLength(2);

    const retest = (await prepareRound(deps, pack, { kind: 'retest', items: wrong, label: `重測 · ${session.scopeLabel}` })) as RoundSession;
    expect(retest.source).toBe('retest');
    expect(retest.items.map((i) => i.question.itemId).sort()).toEqual(wrong.map((i) => i.question.itemId).sort());
    expect(retest.items.some((i) => i.isNew)).toBe(false);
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

  it('新題再問還是錯的，重測時已經不是新題', async () => {
    const { deps, pack } = setup();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    await play(session, [false, true, true, false]);
    const retest = (await prepareRound(deps, pack, { kind: 'retest', items: session.wrongItems(), label: '重測' })) as RoundSession;
    expect(retest.items).toHaveLength(1);
    expect(retest.items[0]?.isNew).toBe(false);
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

  it('path、back 只決定做完往哪裡走，不是範圍條件', () => {
    expect(requestFromQuery({ src: 'due', path: '1', back: 'lang' })).toEqual({ kind: 'due' });
    expect(requestFromQuery({ drill: 'de.noun', theme: 'food', path: '1', back: 'plan' })).toEqual({
      kind: 'scope',
      scope: { drill: 'de.noun', where: { theme: 'food' } },
    });
  });

  it('from 是內容的欄位（出自哪一篇），照舊是範圍條件：不會被當成「從哪裡來」吃掉', () => {
    const scope = { drill: 'en.chunk', where: { from: 'tx101' } };
    expect(queryFromScope(scope)).toEqual({ drill: 'en.chunk', from: 'tx101' });
    expect(requestFromQuery(queryFromScope(scope))).toEqual({ kind: 'scope', scope });
    // 兩個一起帶也分得開。
    expect(requestFromQuery({ ...queryFromScope(scope), back: 'plan' })).toEqual({ kind: 'scope', scope });
  });

  it('看不懂的回 null', () => {
    expect(requestFromQuery({ src: 'whatever' })).toBeNull();
  });

  it('範圍轉成網址參數再轉回來，是同一個範圍', () => {
    const scope = { drill: 'de.case', where: { caseType: 'dat', artType: ['def', 'contr'] }, ids: ['c001'] };
    expect(requestFromQuery(queryFromScope(scope))).toEqual({ kind: 'scope', scope });
  });
});
