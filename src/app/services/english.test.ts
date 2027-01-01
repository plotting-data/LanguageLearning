import { describe, expect, it } from 'vitest';
import type { PackMeta } from '../../content/schema/shared';
import { stateKey } from '../../core/types';
import { state } from '../../storage/contract';
import { MemoryStorage } from '../../storage/memory';
import { dePack } from '../../test/de-pack';
import { EN_META, EN_TEXTS, enContent, enLoaded } from '../../test/en-pack';
import { counterIds, fixedClock, testRng } from '../../test/fixtures';
import { frLoaded } from '../../test/fr-pack';
import { recordSaid, recordSeen } from './reading';
import { allCandidates, countDueRound, newItemReady, prepareRound, roundLimits, type RoundDeps, type RoundSession } from './round';
import { scopeRows, summarizeLang } from './summary';
import { loadLangToday } from './today';

// 英文語言包在服務這一層接起來的樣子：
// 新的題等它出自的那一篇聽讀過才進複習、說法的場合輪著出、先聽再接話的題、今天的路。
// 內容是測試用的那一小份（src/test/en-pack.ts）。固定的時鐘從 2026-12-30（週三）開始。

const DAY1 = '2026-12-30';
const DAY2 = '2026-12-31';

function setup() {
  const storage = new MemoryStorage();
  const clock = fixedClock('2026-12-30T09:00:00');
  const deps: RoundDeps = { storage, clock, rng: testRng(), newId: counterIds() };
  return { storage, clock, deps };
}

const enState = (itemId: string, over: Parameters<typeof state>[1] = {}) => state(itemId, { lang: 'en', axis: itemId.startsWith('ph') ? 'read' : 'say', ...over });
const ids = (session: RoundSession | null) => (session?.items ?? []).map((i) => i.question.itemId).sort();
const due = async (deps: RoundDeps) => (await prepareRound(deps, enLoaded(), { kind: 'due' })) as RoundSession | null;

describe('英文語言包', () => {
  it('兩個練習：說出口（要會用）在前，聽懂（聽得懂就好）在後；主模式是說', () => {
    const pack = enLoaded();
    expect(pack.def).toMatchObject({ id: 'en', name: '英文', mainMode: 'speak', gist: 'target', coverage: false });
    expect(pack.def.drills.map((d) => [d.id, d.label, d.axis, d.itemType])).toEqual([
      ['en.chunk', '說出口', 'say', 'chunk'],
      ['en.listen', '聽懂', 'read', 'phrase'],
    ]);
    expect(pack.def.lexicon).toBeUndefined();
    expect(pack.def.planFile).toBeUndefined();
  });

  it('聲音是英式；偏好和對話裡其他人的聲音都只列人聲', () => {
    const { speech } = enLoaded().def;
    expect(speech.locale).toBe('en-GB');
    const notHuman = ['Eddy', 'Flo', 'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Sandy', 'Shelley', 'Albert', 'Bad News', 'Bahh', 'Bells', 'Boing', 'Bubbles', 'Cellos', 'Good News', 'Jester', 'Organ', 'Superstar', 'Trinoids', 'Whisper', 'Wobble', 'Zarvox', 'Fred', 'Junior', 'Kathy', 'Ralph'];
    for (const name of notHuman) {
      expect(speech.prefer).not.toContain(name);
      expect(speech.cast).not.toContain(name);
    }
    // 英式的名字排在其他地區前面。
    expect(speech.prefer.indexOf('Daniel')).toBeLessThan(speech.prefer.indexOf('Samantha'));
    expect(speech.cast?.length).toBeGreaterThan(2);
  });

  it('一輪最多 10 題、新的最多 3 題', () => {
    expect(roundLimits(enLoaded())).toEqual({ size: 10, newPerRound: 3 });
  });
});

describe('新的題等它出自的那一篇聽讀過', () => {
  it('第一天：什麼都還沒聽讀過，今天的複習沒有題', async () => {
    const { deps, storage } = setup();
    expect(await countDueRound(storage, enLoaded(), DAY1)).toBe(0);
    expect(await due(deps)).toBeNull();
  });

  it('當天聽讀完那一篇：今天的題數不變，隔天才進來', async () => {
    const { deps, storage, clock } = setup();
    await recordSeen(storage, clock, 'en', 'tx901', { stage: 'first' });
    expect(await countDueRound(storage, enLoaded(), DAY1)).toBe(0);
    expect(await due(deps)).toBeNull();

    clock.advanceDays(1);
    expect(await countDueRound(storage, enLoaded(), DAY2)).toBe(3);
    const session = await due(deps);
    // 照核心名單的順序，一次最多 3 個新的：那一篇的三個說法。第四個（聽懂的那一句）下一次才進來。
    expect(ids(session)).toEqual(['k901', 'k902', 'k903']);
    expect(session?.items.every((i) => i.isNew === true)).toBe(true);
  });

  it('只有聽讀過的那一篇的題進得來；別的單元的還不行', async () => {
    const { storage, clock } = setup();
    await recordSeen(storage, clock, 'en', 'tx902', { stage: 'first' });
    clock.advanceDays(1);
    const ready = await newItemReady(storage, enLoaded(), DAY2);
    expect(ready?.('k904')).toBe(true);
    expect(ready?.('ph902')).toBe(true);
    expect(ready?.('k901')).toBe(false);
    expect(ready?.('k906')).toBe(false);
  });

  it('自己從文章清單打開、按了讀完的，也算聽讀過', async () => {
    const { storage, clock } = setup();
    await recordSeen(storage, clock, 'en', 'tx903', { stage: 'free', mode: 'read' });
    clock.advanceDays(1);
    const ready = await newItemReady(storage, enLoaded(), DAY2);
    expect(ready?.('k906')).toBe(true);
  });

  it('已經練過的題照到期出，不看那一篇聽讀過沒有', async () => {
    const { deps, storage } = setup();
    await storage.setItemState(enState('k906', { due: '2026-12-01' }));
    await storage.setItemState(enState('ph903', { due: '2026-12-01' }));
    expect(await countDueRound(storage, enLoaded(), DAY1)).toBe(2);
    expect(ids(await due(deps))).toEqual(['k906', 'ph903']);
  });

  it('到期的加上可以進來的新題：兩種練習混在同一輪', async () => {
    const { deps, storage, clock } = setup();
    await recordSeen(storage, clock, 'en', 'tx901', { stage: 'first' });
    clock.advanceDays(1);
    await storage.setItemState(enState('ph903', { due: '2026-12-01' }));
    const session = await due(deps);
    expect(ids(session)).toEqual(['k901', 'k902', 'k903', 'ph903']);
    expect(new Set(session?.items.map((i) => i.drill.id))).toEqual(new Set(['en.chunk', 'en.listen']));
  });

  it('自己挑範圍來練不看這一條：那一類的題都出得來', async () => {
    const { deps } = setup();
    const session = (await prepareRound(deps, enLoaded(), { kind: 'scope', scope: { drill: 'en.chunk', where: { sets: 'teach' } } })) as RoundSession;
    expect(ids(session)).toEqual(['k901', 'k902', 'k903', 'k904', 'k905']);
    const meet = (await prepareRound(deps, enLoaded(), { kind: 'scope', scope: { drill: 'en.chunk', where: { sets: 'meet' } } })) as RoundSession;
    expect(ids(meet)).toEqual(['k906']);
  });

  it('內容沒有開這一條的話（拿掉 afterText）：第一天就帶 3 題新的', async () => {
    const { deps, storage } = setup();
    const meta: PackMeta = { ...EN_META, review: { size: 10, newPerRound: 3 } };
    const pack = enLoaded(meta);
    expect(await newItemReady(storage, pack, DAY1)).toBeUndefined();
    expect(await countDueRound(storage, pack, DAY1)).toBe(3);
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    expect(ids(session)).toEqual(['k901', 'k902', 'k903']);
  });

  it('德文、法文沒有開：每一題都可以進來，和原本一樣', async () => {
    const { storage } = setup();
    expect(await newItemReady(storage, dePack(), DAY1)).toBeUndefined();
    expect(await newItemReady(storage, frLoaded(), DAY1)).toBeUndefined();
  });
});

describe('說法的場合輪著出', () => {
  async function opened() {
    const ctx = setup();
    await recordSeen(ctx.storage, ctx.clock, 'en', 'tx901', { stage: 'first' });
    ctx.clock.advanceDays(1);
    return ctx;
  }
  const item = (session: RoundSession | null, id: string) => session?.items.find((i) => i.question.itemId === id);

  it('第一次出的是第一個場合；說出來之後，狀態記下這個場合', async () => {
    const { deps, storage } = await opened();
    const session = (await due(deps)) as RoundSession;
    expect(session.items.map((i) => i.question.variant)).toEqual(['u1', 'u1', 'u1']);
    // 三題都按「說出來了」。
    while (session.current) await session.answer({ ok: true }).saved;
    const states = new Map((await storage.getItemStates('en')).map((s) => [stateKey(s.itemId, s.axis), s]));
    expect(states.get(stateKey('k901', 'say'))).toMatchObject({ status: 'known', reps: 1, variants: { u1: { at: DAY2, ok: true } } });
    const attempts = await storage.listAttempts({ lang: 'en' });
    expect(attempts.map((a) => [a.drill, a.variant, a.typed, a.ok]).sort()).toEqual([
      ['en.chunk', 'u1', '', true],
      ['en.chunk', 'u1', '', true],
      ['en.chunk', 'u1', '', true],
    ]);
    // 正解記的是示範的那一句，沒有星號。
    expect(attempts.map((a) => a.expected).sort()).toEqual(['Oh? How did it go?', 'Take your time. There is no rush.', 'That sounds tough. What makes you say that?']);
  });

  it('下一次到期：同一個說法出的是另一個場合', async () => {
    const { deps, storage, clock } = await opened();
    const first = (await due(deps)) as RoundSession;
    while (first.current) await first.answer({ ok: true }).saved;
    clock.advanceDays(3);
    const second = (await due(deps)) as RoundSession;
    const k901 = item(second, 'k901');
    expect(k901?.question.variant).toBe('u2');
    expect(k901?.isNew).not.toBe(true);
    // 第二個場合是先聽對方講一句：題目是聲音，用第二個聲音；示範用主要的聲音。
    expect(k901?.drill.say(k901.question, 'prompt')).toBe('I had my presentation yesterday.');
    expect(k901?.drill.voice?.(k901.question, 'prompt')).toBe(1);
    expect(k901?.drill.say(k901.question, 'answer')).toBe('Oh, right! How did it go?');
    expect(k901?.drill.voice?.(k901.question, 'answer')).toBe(0);
    void storage;
  });

  it('新的說法第一次沒說出來：不算弱，這一輪最後再問同一個場合', async () => {
    const { deps, storage } = await opened();
    const session = (await due(deps)) as RoundSession;
    const firstId = session.current?.question.itemId as string;
    const firstQid = session.current?.question.qid as string;
    const { fresh, saved } = session.answer({ ok: false });
    await saved;
    expect(fresh).toBe(true);
    expect(session.state.total).toBe(4);
    expect((await storage.getItemStates('en')).find((s) => s.itemId === firstId)).toBeUndefined();
    await session.answer({ ok: true }).saved;
    await session.answer({ ok: true }).saved;
    // 最後再問的那一題：同一個說法、同一個場合，只換了鍵。
    expect(session.current?.question.itemId).toBe(firstId);
    expect(session.current?.question.variant).toBe('u1');
    expect(session.current?.question.qid).toBe(`${firstQid}~again`);
    await session.answer({ ok: true }).saved;
    expect((await storage.getItemStates('en')).find((s) => s.itemId === firstId)).toMatchObject({ status: 'known', reps: 0, variants: { u1: { at: DAY2, ok: true } } });
  });

  it('練過之後沒說出來的那個場合，下一次先出', async () => {
    const { deps, storage, clock } = await opened();
    await storage.setItemState(enState('k902', { due: DAY2, variants: { u1: { at: '2026-12-20', ok: true }, u2: { at: '2026-12-27', ok: false } } }));
    const session = (await due(deps)) as RoundSession;
    expect(item(session, 'k902')?.question.variant).toBe('u2');
    void clock;
  });

  it('只重測沒說出來的：出的是同一個場合', async () => {
    const { deps, storage } = await opened();
    // 三個說法的第一個場合都說出來過，所以這一輪出的都是第二個場合。
    // 用第二個場合來試：重測如果沒有看紀錄，出的會是第一個場合，這裡就會不過。
    for (const id of ['k901', 'k902', 'k903']) await storage.setItemState(enState(id, { due: DAY2, variants: { u1: { at: '2026-12-20', ok: true } } }));
    const session = (await due(deps)) as RoundSession;
    const said = session.items.filter((it) => it.drill.id === 'en.chunk');
    expect(said.map((it) => it.question.variant)).toEqual(['u2', 'u2', 'u2']);
    // 第一個輪到的說法按「還沒」，其他的（包含同一輪裡聽懂的題）都按會。
    let missed: string | undefined;
    while (session.current) {
      const miss = missed === undefined && session.current.drill.id === 'en.chunk';
      if (miss) missed = session.current.question.itemId;
      await session.answer({ ok: !miss }).saved;
    }
    expect(missed).toBeDefined();
    expect((await storage.getItemStates('en')).find((s) => s.itemId === missed)?.variants).toMatchObject({ u1: { ok: true }, u2: { ok: false } });
    const retest = (await prepareRound(deps, enLoaded(), { kind: 'retest', items: session.wrongItems(), label: '重測' })) as RoundSession;
    expect(retest.items).toHaveLength(1);
    expect(retest.items[0]?.question.itemId).toBe(missed);
    expect(retest.items[0]?.question.variant).toBe('u2');
  });
});

describe('英文首頁的數字', () => {
  it('每個練習可以照類型挑範圍', () => {
    const pack = enLoaded();
    const [chunk, listen] = pack.def.drills;
    expect(scopeRows(pack, chunk as never, new Map()).map((r) => [r.label, r.total])).toEqual([
      ['全部', 6],
      ['教課', 5],
      ['開會', 1],
    ]);
    expect(scopeRows(pack, listen as never, new Map()).map((r) => [r.label, r.total])).toEqual([
      ['全部', 3],
      ['教課', 2],
      ['開會', 1],
    ]);
  });

  it('到期數只算練過的題', async () => {
    const { storage } = setup();
    await storage.setItemState(enState('k901', { due: '2026-12-01' }));
    const summary = await summarizeLang(storage, enLoaded(), DAY1);
    expect(summary.due).toBe(1);
    expect(allCandidates(enLoaded(), DAY1)).toHaveLength(9);
  });
});

describe('英文今天的路', () => {
  it('第三步是說一句；聽讀要開口；第一天沒有複習題，第一步直接算做完', async () => {
    const { storage } = setup();
    const today = await loadLangToday({ storage, content: enContent() }, 'en', DAY1, false);
    expect(today.plan).toEqual({ axis: 'say', produce: true, third: 'say' });
    expect(today.reviewCount).toBe(0);
    expect(today.path.steps).toEqual([
      { id: 'review', done: true },
      { id: 'text', done: false },
      { id: 'say', done: false },
    ]);
    expect(today.path.next).toBe('text');
    expect(today.text?.main).toMatchObject({ id: 'tx901', stage: 'first', done: false });
  });

  it('聽讀完、說了一句：今天三步都做完；第一步的題數當天不會多出來', async () => {
    const { storage, clock } = setup();
    await recordSeen(storage, clock, 'en', 'tx901', { stage: 'first' }, DAY1);
    await recordSaid(storage, clock, 'en', 'tx901', DAY1, 'first');
    const today = await loadLangToday({ storage, content: enContent() }, 'en', DAY1, false);
    expect(today.reviewCount).toBe(0);
    expect(today.path.allDone).toBe(true);
  });

  it('下一次英文日：那個單元的說法進複習（3 題），同一段改成聽一遍再換你說', async () => {
    const { storage, clock } = setup();
    await recordSeen(storage, clock, 'en', 'tx901', { stage: 'first' }, DAY1);
    await recordSaid(storage, clock, 'en', 'tx901', DAY1, 'first');
    const next = '2027-01-06';
    const today = await loadLangToday({ storage, content: enContent() }, 'en', next, false);
    expect(today.reviewCount).toBe(3);
    expect(today.path.next).toBe('review');
    expect(today.text?.main).toMatchObject({ id: 'tx901', stage: 'again', done: false });
  });

  it('新的單元照內容的順序開：第一篇走過第二次之後，開的是下一篇', async () => {
    const { storage, clock } = setup();
    await recordSeen(storage, clock, 'en', 'tx901', { stage: 'first' }, DAY1);
    await recordSeen(storage, clock, 'en', 'tx901', { stage: 'again' }, '2027-01-06');
    const today = await loadLangToday({ storage, content: enContent() }, 'en', '2027-01-08', false);
    expect(today.text?.main).toMatchObject({ id: 'tx902', stage: 'first' });
    expect(EN_TEXTS.map((t) => t.id)).toEqual(['tx901', 'tx902', 'tx903']);
  });
});
