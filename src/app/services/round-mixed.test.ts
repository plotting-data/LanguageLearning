import { describe, expect, it } from 'vitest';
import { addDays } from '../../core/day';
import { MemoryStorage } from '../../storage/memory';
import { attempt, state } from '../../storage/contract';
import { DE_META, ERRORS, VERBS, verb } from '../../test/de-fixtures';
import { dePack } from '../../test/de-pack';
import { counterIds, fixedClock, testRng } from '../../test/fixtures';
import type { Person } from '../../packs/de/consts';
import { errorOverview } from './errors';
import { describeScope, prepareRound, type RoundDeps, type RoundItem, type RoundSession } from './round';
import { scopeRows, summarizeLang } from './summary';

// 七個練習都在的語言包：跨類型的回合、動詞的人稱、自評的句子。

const TODAY = '2026-12-30';

function setup(seed = 42) {
  const storage = new MemoryStorage();
  const clock = fixedClock('2026-12-30T09:00:00');
  const deps: RoundDeps = { storage, clock, rng: testRng(seed), newId: counterIds() };
  return { storage, clock, deps, pack: dePack() };
}

/** 每種練習一個正確的回答。 */
function rightResponse(item: RoundItem): unknown {
  const payload = item.question.payload as Record<string, unknown>;
  switch (item.drill.id) {
    case 'de.noun':
      return `${{ m: 'der', f: 'die', n: 'das', pl: 'die' }[payload.gender as string]} ${payload.de as string}`;
    case 'de.verb':
      return payload.form;
    case 'de.case':
      return payload.answer;
    case 'de.order':
      return (payload.answer as string).split(' ');
    case 'de.time':
    case 'de.number':
      return payload.answer;
    case 'de.sentence':
      return { typed: '', ok: true };
    default:
      throw new Error(item.drill.id);
  }
}

function wrongResponse(item: RoundItem): unknown {
  if (item.drill.id === 'de.order') return [];
  if (item.drill.id === 'de.sentence') return { typed: 'falsch', ok: false };
  return 'quatsch';
}

async function scopeRound(deps: RoundDeps, pack: ReturnType<typeof dePack>, drill: string, ids?: string[]): Promise<RoundSession> {
  const session = await prepareRound(deps, pack, { kind: 'scope', scope: { drill, ...(ids ? { ids } : {}) } });
  if (!session) throw new Error(`開不了 ${drill} 的回合`);
  return session;
}

describe('今天的複習：跨類型', () => {
  it('到期的題不分類型一起出，相鄰兩題盡量不同類型', async () => {
    const { deps, storage, pack } = setup();
    const due = { due: '2026-12-01', status: 'weak' as const, reps: 0 };
    for (const id of ['n001', 'n002', 'v001', 'v003', 'c001', 'c013', 'o001', 'tm001', 'nm001', 's001']) {
      await storage.setItemState(state(id, due));
    }
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const drills = session.items.map((i) => i.drill.id);
    expect(drills).toHaveLength(10);
    expect(new Set(drills)).toEqual(new Set(['de.noun', 'de.verb', 'de.case', 'de.order', 'de.time', 'de.number', 'de.sentence']));
    for (let i = 1; i < drills.length; i++) expect(drills[i], `第 ${i + 1} 題`).not.toBe(drills[i - 1]);
  });

  it('到期數把每種練習的題都算進去', async () => {
    const { storage, pack } = setup();
    for (const id of ['n001', 'v001', 'c001', 'o001', 'tm001', 'nm001', 's001']) {
      await storage.setItemState(state(id, { due: '2026-12-01', status: 'weak', reps: 0 }));
    }
    await storage.setItemState(state('g01', { due: '2026-12-01' })); // 文法卡沒有練習，不算
    expect((await summarizeLang(storage, pack, TODAY)).due).toBe(7);
  });

  it('一輪混合的題可以從頭答到尾，每一題都留下紀錄，回合紀錄列出用到的練習', async () => {
    const { deps, storage, pack } = setup();
    for (const id of ['n001', 'v001', 'c001', 'o001', 'tm001', 'nm001', 's001']) {
      await storage.setItemState(state(id, { due: '2026-12-01', status: 'weak', reps: 0 }));
    }
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    const total = session.items.length;
    for (let i = 0; i < total; i++) {
      const item = session.current as RoundItem;
      await session.answer(rightResponse(item)).saved;
      if (session.state.phase === 'feedback') session.next();
    }
    expect(session.state.phase).toBe('summary');
    const attempts = await storage.listAttempts({ lang: 'de' });
    expect(attempts).toHaveLength(total);
    expect(attempts.every((a) => a.ok)).toBe(true);
    const round = (await storage.listRounds('de'))[0];
    expect(round).toMatchObject({ total, correct: total, source: 'due' });
    expect(new Set(round?.drills)).toEqual(new Set(session.items.map((i) => i.drill.id)));
  });

  it('到期不滿時，從週計畫目前這一段的範圍加進沒練過的：動詞和名詞都在範圍裡，一輪最多 3 題新的', async () => {
    const { pack } = setup();
    // 第一段：五核心動詞（2 個）＋家具名詞（4 個）。
    const segment = ['n001', 'n002', 'n003', 'n006', 'v001', 'v003'];
    const seen = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const { deps } = setup(seed);
      const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
      const ids = session.items.map((i) => i.question.itemId);
      expect(ids).toHaveLength(3);
      expect(ids.every((id) => segment.includes(id))).toBe(true);
      expect(session.items.every((i) => i.isNew)).toBe(true);
      for (const id of ids) seen.add(id);
    }
    // 不同的種子抽到的不一樣，動詞和名詞都抽得到。
    expect([...seen].some((id) => id.startsWith('v'))).toBe(true);
    expect([...seen].some((id) => id.startsWith('n'))).toBe(true);
  });
});

describe('動詞反射：一題一個人稱', () => {
  it('人稱記在作答紀錄的 variant，也記進這題狀態的 variants', async () => {
    const { deps, storage, pack } = setup();
    await storage.setItemState(state('v001', { due: TODAY })); // 練過的題：答錯就是弱
    const session = await scopeRound(deps, pack, 'de.verb', ['v001']);
    const item = session.current as RoundItem;
    const person = item.question.variant as Person;
    await session.answer('quatsch').saved;

    const attempt = (await storage.listAttempts({ lang: 'de' }))[0];
    expect(attempt).toMatchObject({ itemId: 'v001', drill: 'de.verb', variant: person, ok: false, typed: 'quatsch', expected: `${person} ${verb('v001').forms[person]}` });
    const saved = (await storage.getItemStates('de'))[0];
    expect(saved?.variants).toEqual({ [person]: { at: TODAY, ok: false } });
    expect(saved).toMatchObject({ itemId: 'v001', status: 'weak', due: addDays(TODAY, 1) });
  });

  it('同一輪一個動詞只出一次', async () => {
    const { deps, pack } = setup();
    const session = await scopeRound(deps, pack, 'de.verb');
    const ids = session.items.map((i) => i.question.itemId);
    expect(ids).toHaveLength(VERBS.length);
    expect(new Set(ids).size).toBe(VERBS.length);
  });

  it('新的動詞第一次答錯：不寫狀態，同一輪最後再問的是同一個人稱；再問的結果才記進 variants', async () => {
    const { deps, storage, pack } = setup();
    const session = await scopeRound(deps, pack, 'de.verb', ['v001']);
    const person = (session.current as RoundItem).question.variant as Person;
    await session.answer('quatsch').saved;
    expect(await storage.getItemStates('de')).toEqual([]);
    expect((await storage.listAttempts({ lang: 'de' }))[0]).toMatchObject({ variant: person, ok: false, fresh: true });

    session.next();
    expect(session.state).toMatchObject({ phase: 'ask', index: 1, total: 2 });
    expect((session.current as RoundItem).question.variant).toBe(person);
    await session.answer(verb('v001').forms[person]).saved;
    const saved = (await storage.getItemStates('de'))[0];
    expect(saved).toMatchObject({ itemId: 'v001', status: 'known', reps: 0, due: addDays(TODAY, 1) });
    expect(saved?.variants).toEqual({ [person]: { at: TODAY, ok: true } });
  });

  it('只重測錯題：再出剛剛答錯的那個人稱', async () => {
    const { deps, storage, pack } = setup();
    await storage.setItemState(state('v001', { due: TODAY }));
    const session = await scopeRound(deps, pack, 'de.verb', ['v001']);
    const person = (session.current as RoundItem).question.variant;
    await session.answer('quatsch').saved;
    session.next();
    const retest = (await prepareRound(deps, pack, { kind: 'retest', items: session.wrongItems(), label: '重測' })) as RoundSession;
    expect(retest.items.map((i) => [i.question.itemId, i.question.variant])).toEqual([['v001', person]]);
  });

  it('答錯的人稱下次到期時先出；答對之後才輪到別的人稱', async () => {
    const { deps, storage, clock, pack } = setup();
    await storage.setItemState(state('v001', { due: TODAY }));
    const first = await scopeRound(deps, pack, 'de.verb', ['v001']);
    const wrongPerson = (first.current as RoundItem).question.variant as Person;
    await first.answer('quatsch').saved;

    clock.advanceDays(1);
    const second = await scopeRound(deps, pack, 'de.verb', ['v001']);
    expect((second.current as RoundItem).question.variant).toBe(wrongPerson);
    await second.answer(verb('v001').forms[wrongPerson]).saved;
    expect((await storage.getItemStates('de'))[0]?.variants?.[wrongPerson]).toEqual({ at: addDays(TODAY, 1), ok: true });

    clock.advanceDays(3);
    const third = await scopeRound(deps, pack, 'de.verb', ['v001']);
    expect((third.current as RoundItem).question.variant).not.toBe(wrongPerson);
  });

  it('結算頁把答錯的標成會：那個人稱也跟著改成對的', async () => {
    const { deps, storage, pack } = setup();
    await storage.setItemState(state('v001', { due: TODAY })); // 第 1 階，今天到期
    const session = await scopeRound(deps, pack, 'de.verb', ['v001']);
    const person = (session.current as RoundItem).question.variant as Person;
    await session.answer('bisst').saved;
    session.next();
    await session.mark(0, 'known');
    const saved = (await storage.getItemStates('de'))[0];
    expect(saved).toMatchObject({ status: 'known', reps: 2 });
    expect(saved?.variants?.[person]?.ok).toBe(true);
  });
});

describe('句子：自評', () => {
  it('按完對或錯直接到下一題，不停在回饋', async () => {
    const { deps, pack } = setup();
    const session = await scopeRound(deps, pack, 'de.sentence');
    const first = (session.current as RoundItem).question.itemId;
    const { verdict } = session.answer({ typed: '', ok: true });
    expect(verdict.ok).toBe(true);
    expect(session.state.phase).toBe('ask');
    expect(session.state.index).toBe(1);
    expect((session.current as RoundItem).question.itemId).not.toBe(first);
  });

  it('作答紀錄的 typed 記使用者打的字；用說的、沒打就是空字串', async () => {
    const { deps, storage, pack } = setup();
    const session = await scopeRound(deps, pack, 'de.sentence', ['s001', 's002']);
    const order = session.items.map((i) => i.question.itemId);
    await session.answer({ typed: '  Ich habe ein Tisch ', ok: false }).saved;
    await session.answer({ typed: '', ok: true }).saved;

    const attempts = Object.fromEntries((await storage.listAttempts({ lang: 'de' })).map((a) => [a.itemId, a]));
    expect(attempts[order[0] as string]).toMatchObject({ drill: 'de.sentence', ok: false, typed: 'Ich habe ein Tisch' });
    expect(attempts[order[1] as string]).toMatchObject({ drill: 'de.sentence', ok: true, typed: '' });
    expect(attempts.s001?.expected).toBe('Ich habe einen Tisch.');
  });

  it('答完最後一題直接結算，回合紀錄照寫', async () => {
    const { deps, storage, pack } = setup();
    for (const id of ['s001', 's002']) await storage.setItemState(state(id, { due: TODAY }));
    const session = await scopeRound(deps, pack, 'de.sentence', ['s001', 's002']);
    await session.answer({ typed: '', ok: false }).saved;
    expect(await storage.listRounds('de')).toEqual([]);
    await session.answer({ typed: '', ok: true }).saved;
    expect(session.state.phase).toBe('summary');
    expect((await storage.listRounds('de'))[0]).toMatchObject({ total: 2, correct: 1, drills: ['de.sentence'] });
  });

  it('自己按的對錯照 SRS 的規則算；結算頁照樣可以改標', async () => {
    const { deps, storage, pack } = setup();
    await storage.setItemState(state('s001', { due: TODAY })); // 第 1 階，今天到期
    const session = await scopeRound(deps, pack, 'de.sentence', ['s001']);
    await session.answer({ typed: '', ok: false }).saved;
    expect((await storage.getItemStates('de'))[0]).toMatchObject({ itemId: 's001', status: 'weak', reps: 0, due: addDays(TODAY, 1) });
    await session.mark(0, 'known');
    expect((await storage.getItemStates('de'))[0]).toMatchObject({ status: 'known', reps: 2, due: addDays(TODAY, 7) });
    expect((await storage.listAttempts({ lang: 'de' }))[0]).toMatchObject({ ok: false, overridden: 'known' });
    expect(session.wrongItems()).toEqual([]);
  });

  it('新的句子自己按錯：不算弱，直接到下一題，同一輪最後再問一次', async () => {
    const { deps, storage, pack } = setup();
    const session = await scopeRound(deps, pack, 'de.sentence', ['s001', 's002']);
    const first = (session.current as RoundItem).question.itemId;
    const { fresh } = session.answer({ typed: '', ok: false });
    expect(fresh).toBe(true);
    // 自評題不停在回饋：已經在第二題了，而這一輪變成三題。
    expect(session.state).toMatchObject({ phase: 'ask', index: 1, total: 3 });
    await session.answer({ typed: '', ok: true }).saved;
    expect(session.state).toMatchObject({ phase: 'ask', index: 2 });
    expect((session.current as RoundItem).question.itemId).toBe(first);
    await session.answer({ typed: '', ok: true }).saved;
    expect(session.state.phase).toBe('summary');
    const states = Object.fromEntries((await storage.getItemStates('de')).map((s) => [s.itemId, s]));
    expect(states[first]).toMatchObject({ status: 'known', reps: 0, due: addDays(TODAY, 1) });
    expect((await storage.listRounds('de'))[0]).toMatchObject({ total: 2, correct: 2 });
  });

  it('其他練習不受影響：答完停在回饋，等「下一題」', async () => {
    const { deps, pack } = setup();
    const session = await scopeRound(deps, pack, 'de.case');
    session.answer(wrongResponse(session.current as RoundItem));
    expect(session.state.phase).toBe('feedback');
    expect(session.state.index).toBe(0);
  });
});

describe('每個練習都能依範圍開一輪', () => {
  it('describeScope：條件的顯示名查 pack.json；查不到的原樣顯示', () => {
    const { pack } = setup();
    expect(describeScope(pack, { drill: 'de.verb', where: { sets: 'core' } })).toBe('動詞反射 · 五核心');
    expect(describeScope(pack, { drill: 'de.verb', where: { kind: ['modal', 'separable'] } })).toBe('動詞反射 · 情態、可分');
    expect(describeScope(pack, { drill: 'de.case', where: { caseType: 'dat', artType: 'contr' } })).toBe('格填空 · 第三格 · 介詞+冠詞');
    expect(describeScope(pack, { drill: 'de.sentence', where: { source: 'textbook', lesson: 'L1' } })).toBe('句子 · 課本 · L1');
    expect(describeScope(pack, { drill: 'de.order' })).toBe('語序');
    expect(describeScope(pack, { drill: 'de.time' })).toBe('時間');
    expect(describeScope(pack, { drill: 'de.number' })).toBe('數字');
  });

  it('指定範圍只出那個範圍', async () => {
    const { deps, pack } = setup();
    const ids = async (scope: Parameters<typeof describeScope>[1]) => ((await prepareRound(deps, pack, { kind: 'scope', scope })) as RoundSession).items.map((i) => i.question.itemId).sort();
    expect(await ids({ drill: 'de.verb', where: { sets: 'core' } })).toEqual(['v001', 'v003']);
    expect(await ids({ drill: 'de.case', where: { artType: 'contr' } })).toEqual(['c038', 'c050']);
    expect(await ids({ drill: 'de.sentence', where: { source: 'own' } })).toEqual(['s001', 's002']);
    expect(await ids({ drill: 'de.sentence', where: { lesson: 'L2' } })).toEqual(['tb010']);
    expect(await ids({ drill: 'de.order' })).toEqual(['o001', 'o008', 'o022', 'o026']);
    expect(await ids({ drill: 'de.time' })).toEqual(['tm001', 'tm005', 'tm009']);
    expect(await ids({ drill: 'de.number' })).toEqual(['nm001', 'nm008', 'nm020']);
  });

  it('首頁的範圍列：每個 browseBy 條件各列一組，沒有題目的組不列', () => {
    const { pack } = setup();
    const rows = (id: string) => scopeRows(pack, pack.def.drills.find((d) => d.id === id)!, new Map()).map((r) => [r.label, r.total]);
    expect(rows('de.verb')).toEqual([
      ['全部', 7],
      ['五核心', 2],
      ['規則', 2],
      ['不規則', 1],
      ['情態', 1],
      ['母音變化', 1],
      ['可分', 2],
    ]);
    expect(rows('de.case')).toEqual([
      ['全部', 7],
      ['主格', 1],
      ['受格', 3],
      ['第三格', 3],
      ['der/die/das', 3],
      ['ein', 1],
      ['kein', 1],
      ['介詞+冠詞', 2],
    ]);
    expect(rows('de.order')).toEqual([['全部', 4]]);
  });

  it('首頁的範圍列：pack.json 沒有顯示名的條件（句子的課），列出題目裡實際出現的值', () => {
    const { pack } = setup();
    const drill = pack.def.drills.find((d) => d.id === 'de.sentence')!;
    const rows = scopeRows(pack, drill, new Map());
    expect(rows.map((r) => [r.label, r.total])).toEqual([
      ['全部', 5],
      ['我寫的', 2],
      ['課本', 3],
      ['L1', 2],
      ['L2', 1],
    ]);
    expect(rows[3]?.scope).toEqual({ drill: 'de.sentence', where: { lesson: 'L1' } });
    expect(DE_META.labels.lesson).toBeUndefined();
  });
});

describe('進度裡有、內容裡已經沒有的題', () => {
  // 內容會拿掉題目（2026-12-30：課本與講義的句子從公開的 content/ 拿掉），
  // 但使用者的裝置上還留著那些題的狀態、作答紀錄和回合紀錄。
  // 站要照常運作，只是不再出它們。
  const GONE = 'tb099';

  async function setupWithGone() {
    const s = setup();
    expect(s.pack.byId.has(GONE)).toBe(false);
    await s.storage.recordAnswer({
      attempt: attempt('old-1', {
        itemId: GONE,
        drill: 'de.sentence',
        ok: false,
        typed: 'Ein alter Satz',
        expected: 'Ein alter Satz.',
        day: '2026-12-20',
        at: '2026-12-20T09:00:00.000Z',
        roundId: 'old-r',
      }),
      state: state(GONE, { due: '2026-12-21', status: 'weak', reps: 0 }),
    });
    await s.storage.saveRound({
      id: 'old-r',
      lang: 'de',
      at: '2026-12-20T09:05:00.000Z',
      day: '2026-12-20',
      source: 'scope',
      scopeLabel: '句子 · 課本',
      drills: ['de.sentence'],
      total: 1,
      correct: 0,
      itemIds: [GONE],
    });
    return s;
  }

  it('到期數不算它', async () => {
    const { storage, pack } = await setupWithGone();
    expect((await summarizeLang(storage, pack, TODAY)).due).toBe(0);
    await storage.setItemState(state('s001', { due: '2026-12-01', status: 'weak', reps: 0 }));
    expect((await summarizeLang(storage, pack, TODAY)).due).toBe(1);
  });

  it('今天的複習不出它：還在的到期題照出，不滿照樣加進沒練過的', async () => {
    const { deps, storage, pack } = await setupWithGone();
    await storage.setItemState(state('s001', { due: '2026-12-01', status: 'weak', reps: 0 }));
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    // s001 加上週計畫第一段沒練過的三題，和沒有那筆舊紀錄時一樣。
    const ids = session.items.map((i) => i.question.itemId);
    expect(ids).toHaveLength(4);
    expect(ids).toContain('s001');
    expect(ids.filter((id) => id !== 's001').every((id) => ['n001', 'n002', 'n003', 'n006', 'v001', 'v003'].includes(id))).toBe(true);
  });

  it('只剩它到期：今天的複習照樣開得起來', async () => {
    const { deps, pack } = await setupWithGone();
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    expect(session.items.map((i) => i.question.itemId)).not.toContain(GONE);
    expect(session.items.length).toBeGreaterThan(0);
  });

  it('句子練習照常開一輪，只出內容裡還有的句子；首頁的範圍列不把它算成練過', async () => {
    const { deps, storage, pack } = await setupWithGone();
    const session = await scopeRound(deps, pack, 'de.sentence');
    expect(session.items.map((i) => i.question.itemId).sort()).toEqual(['s001', 's002', 'tb001', 'tb002', 'tb010']);
    const drill = pack.def.drills.find((d) => d.id === 'de.sentence')!;
    const { states } = await summarizeLang(storage, pack, TODAY);
    expect(scopeRows(pack, drill, states)[0]).toMatchObject({ label: '全部', total: 5, practiced: 0, weak: 0 });
  });

  it('舊的連結指名要練它：沒有題目可出，回 null，不會出錯', async () => {
    const { deps, pack } = await setupWithGone();
    expect(await prepareRound(deps, pack, { kind: 'scope', scope: { drill: 'de.sentence', ids: [GONE] } })).toBeNull();
  });

  it('錯誤模式照樣算得出來：它的錯題列在「句子」那一列', async () => {
    const { storage, pack } = await setupWithGone();
    const { rows, unmatched } = await errorOverview(storage, pack, ERRORS);
    expect(rows.every((r) => (r.practice ?? 0) === 0)).toBe(true);
    expect(unmatched.map((u) => [u.label, u.count])).toEqual([['句子', 1]]);
    expect(unmatched[0]?.recent).toEqual([{ typed: 'Ein alter Satz', expected: 'Ein alter Satz.', day: '2026-12-20' }]);
  });
});
