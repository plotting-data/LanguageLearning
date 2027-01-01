import { describe, expect, it } from 'vitest';
import type { PackMeta, Phrase } from '../../content/schema/shared';
import { wordRefAt } from '../../core/coverage';
import { lookupAt, tokenizeLine } from '../../core/gloss';
import { readTextLog } from '../../core/reading';
import { NEW_PER_ROUND, ROUND_SIZE } from '../../core/round';
import type { ItemBase } from '../../core/types';
import { AVAILABLE_LANGS, CLOUD_LANGS, LANGS, hasLangPack, langName, loadLangPack } from '../../packs/registry';
import { listenDrill } from '../../packs/shared/listen.view';
import type { LangPack } from '../../packs/types';
import { state } from '../../storage/contract';
import { MemoryStorage } from '../../storage/memory';
import { deContent, dePack } from '../../test/de-pack';
import { counterIds, fixedClock, testRng } from '../../test/fixtures';
import { FR_META, FR_PHRASES, FR_TEXTS, frContent, frLoaded } from '../../test/fr-pack';
import { buildLoadedPack } from './content';
import { loadCoverage, loadGlossIndex } from './coverage';
import { recordOut, recordSaid, recordSeen } from './reading';
import { allCandidates, countDueRound, prepareRound, roundLimits, type RoundDeps, type RoundSession } from './round';
import { summarizeLang } from './summary';
import { loadHome, loadLangToday } from './today';

// 法文語言包和這一批共用零件，在服務這一層接起來的樣子：
// 複習的題數由內容決定、照主模式取題、站外的那一步怎麼記、拆開查的詞條、今天的路。
// 固定的時鐘是 2026-12-30（週三）。

const TODAY = '2026-12-30';

function setup() {
  const storage = new MemoryStorage();
  const clock = fixedClock('2026-12-30T09:00:00');
  const deps: RoundDeps = { storage, clock, rng: testRng(), newId: counterIds() };
  return { storage, clock, deps };
}

const frState = (itemId: string, over: Parameters<typeof state>[1] = {}) => state(itemId, { lang: 'fr', axis: 'read', ...over });

describe('語言的登記', () => {
  it('法文有語言包；首頁的順序是有語言包的在前', async () => {
    expect(hasLangPack('fr')).toBe(true);
    expect(langName('fr')).toBe('法文');
    expect(LANGS.map((l) => l.id)).toEqual(['de', 'fr', 'en', 'ja', 'es']);
    expect(AVAILABLE_LANGS.map((l) => l.id)).toEqual(['de', 'fr']);
    const pack = await loadLangPack('fr');
    expect(pack).toMatchObject({ id: 'fr', name: '法文', mainMode: 'listen', coverage: false, glossRules: { split: true } });
    expect(pack.drills.map((d) => d.id)).toEqual(['fr.listen']);
    expect(pack.planFile).toBeUndefined();
  });

  it('只有德文有不公開的教材：站只替德文去問雲端', () => {
    expect(CLOUD_LANGS).toEqual(['de']);
  });

  it('法文的聲音照名字挑：避開蘋果裝置上那一組機械聲', async () => {
    const { speech } = await loadLangPack('fr');
    expect(speech.locale).toBe('fr-FR');
    for (const name of ['Eddy', 'Flo', 'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Sandy', 'Shelley']) expect(speech.avoid).toContain(name);
    expect(speech.prefer).toEqual(expect.arrayContaining(['Thomas', 'Jacques']));
    // 迴避的名字不會同時在偏好的名單上。
    expect(speech.prefer.filter((name) => speech.avoid?.includes(name))).toEqual([]);
  });
});

describe('複習的題數由內容決定', () => {
  it('法文：一輪最多 12 題、新題最多 2 題；德文沒寫，還是 10 和 3', () => {
    expect(roundLimits(frLoaded())).toEqual({ size: 12, newPerRound: 2 });
    expect(roundLimits(dePack())).toEqual({ size: ROUND_SIZE, newPerRound: NEW_PER_ROUND });
    const { review: _review, ...plain } = FR_META;
    expect(roundLimits(frLoaded(FR_PHRASES, plain as PackMeta))).toEqual({ size: 10, newPerRound: 3 });
  });

  it('第一天：沒有到期的題，今天的複習就是名單最前面的 2 題新的', async () => {
    const { deps, storage } = setup();
    const pack = frLoaded();
    expect(await countDueRound(storage, pack, TODAY)).toBe(2);
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    expect(session.items.map((i) => i.question.itemId).sort()).toEqual(['ph001', 'ph002']);
    expect(session.items.every((i) => i.isNew === true && i.drill.id === 'fr.listen' && i.question.axis === 'read')).toBe(true);
  });

  it('到期的很多：一輪 12 題，全是到期的，不再加新的', async () => {
    const { deps, storage } = setup();
    const pack = frLoaded();
    for (const p of FR_PHRASES.slice(0, 14)) await storage.setItemState(frState(p.id, { due: '2026-12-01' }));
    expect(await countDueRound(storage, pack, TODAY)).toBe(12);
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    expect(session.items).toHaveLength(12);
    expect(session.items.every((i) => i.isNew !== true)).toBe(true);
  });

  it('到期 3 題：加上 2 題新的，一共 5 題', async () => {
    const { deps, storage } = setup();
    const pack = frLoaded();
    for (const p of FR_PHRASES.slice(0, 3)) await storage.setItemState(frState(p.id, { due: '2026-12-01' }));
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    expect(session.items).toHaveLength(5);
    expect(session.items.filter((i) => i.isNew).map((i) => i.question.itemId).sort()).toEqual(['ph004', 'ph005']);
  });

  it('自己挑範圍練（語言首頁）：也是最多 12 題', async () => {
    const { deps } = setup();
    const session = (await prepareRound(deps, frLoaded(), { kind: 'scope', scope: { drill: 'fr.listen' } })) as RoundSession;
    expect(session.items).toHaveLength(12);
  });

  it('德文的一輪還是 10 題：到期的再多也只出 10 題', async () => {
    const { deps, storage } = setup();
    const pack = dePack();
    const all = allCandidates(pack, TODAY);
    expect(all.length).toBeGreaterThan(12);
    for (const c of all) await storage.setItemState(state(c.itemId, { due: '2026-12-01' }));
    expect(await countDueRound(storage, pack, TODAY)).toBe(10);
    const session = (await prepareRound(deps, pack, { kind: 'due' })) as RoundSession;
    expect(session.items).toHaveLength(10);
  });
});

describe('聽懂題的作答紀錄', () => {
  it('狀態記在 read 那一軸，照現有的間隔規則：新題聽懂了 3 天後到期', async () => {
    const { deps, storage } = setup();
    const session = (await prepareRound(deps, frLoaded(), { kind: 'due' })) as RoundSession;
    const first = session.current?.question.itemId as string;
    await session.answer({ ok: true }).saved;
    expect(await storage.getItemStates('fr')).toMatchObject([{ lang: 'fr', itemId: first, axis: 'read', status: 'known', reps: 1, due: '2027-01-02' }]);
    // 自評的練習判完就到下一題，不停在回饋。
    expect(session.state).toMatchObject({ phase: 'ask', index: 1 });
  });

  it('新題第一次沒聽懂：不算弱，這一輪最後再問一次；再問聽懂了，明天到期', async () => {
    const { deps, storage } = setup();
    const session = (await prepareRound(deps, frLoaded(), { kind: 'due' })) as RoundSession;
    const first = session.current?.question.itemId as string;
    await session.answer({ ok: false }).saved;
    expect(await storage.getItemStates('fr')).toEqual([]);
    expect(session.state.total).toBe(3);
    await session.answer({ ok: true }).saved;
    await session.answer({ ok: true }).saved;
    const states = await storage.getItemStates('fr');
    expect(states.find((s) => s.itemId === first)).toMatchObject({ status: 'known', reps: 0, due: '2026-12-31' });
    const attempts = await storage.listAttempts({ lang: 'fr' });
    expect(attempts).toHaveLength(3);
    expect(attempts.every((a) => a.drill === 'fr.listen' && a.typed === '')).toBe(true);
    expect((await storage.listRounds('fr')).map((r) => [r.source, r.total, r.correct])).toEqual([['due', 2, 2]]);
  });

  it('德文和法文的狀態互不相干：同一個 id 在兩個語言各記各的', async () => {
    const { storage } = setup();
    await storage.setItemState(state('ph001'));
    await storage.setItemState(frState('ph001', { status: 'weak' }));
    expect(await storage.getItemStates('de')).toHaveLength(1);
    expect(await storage.getItemStates('fr')).toMatchObject([{ axis: 'read', status: 'weak' }]);
  });

  it('語言首頁的到期數：只算有練習可出的那一軸', async () => {
    const { storage } = setup();
    await storage.setItemState(frState('ph001', { due: '2026-12-01' }));
    await storage.setItemState(frState('ph002', { due: '2026-12-01', axis: 'say' }));
    expect((await summarizeLang(storage, frLoaded(), TODAY)).due).toBe(1);
  });
});

describe('照主模式取題：同一個項目有兩種出法時，出主模式那一軸的', () => {
  // 之後英文會有「說出口」和「聽得懂就好」兩種出法。這裡用編的語言包試：同一批小句子，
  // 一個練習在 read 那一軸（聽懂），一個在 say 那一軸。
  const hear = listenDrill({ id: 'fr.listen', label: '聽懂', lang: 'fr' });
  const speak = { ...listenDrill({ id: 'fr.say', label: '說出口', lang: 'fr' }), axis: 'say' as const };
  const pack = (mainMode: LangPack['mainMode'], drills: LangPack['drills']) =>
    buildLoadedPack({ ...frLoaded().def, mainMode, drills }, FR_META, undefined, new Map<string, readonly ItemBase[]>([['phrase', FR_PHRASES.slice(0, 4)]]));

  it('主模式是聽：不管語言包怎麼排練習，今天的複習出聽懂的那一種', async () => {
    for (const drills of [[hear, speak], [speak, hear]]) {
      const { deps } = setup();
      const session = (await prepareRound(deps, pack('listen', drills), { kind: 'due' })) as RoundSession;
      expect(session.items.map((i) => i.drill.id)).toEqual(['fr.listen', 'fr.listen']);
    }
  });

  it('主模式是說：出說出口的那一種', async () => {
    for (const drills of [[hear, speak], [speak, hear]]) {
      const { deps } = setup();
      const session = (await prepareRound(deps, pack('speak', drills), { kind: 'due' })) as RoundSession;
      expect(session.items.map((i) => i.drill.id)).toEqual(['fr.say', 'fr.say']);
    }
  });

  it('德文每一種內容只有一個練習、都在 say 那一軸：候選的順序和語言包列的一模一樣', () => {
    const de = dePack();
    const expected = de.def.drills.flatMap((drill) => de.itemsOf(drill.itemType).map((item) => `${drill.id}:${item.id}`));
    expect(allCandidates(de, TODAY).map((c) => `${c.drill}:${c.itemId}`)).toEqual(expected);
    expect(new Set(de.def.drills.map((d) => d.axis))).toEqual(new Set(['say']));
  });
});

describe('站外的那一步怎麼記', () => {
  it('記在那一天那一筆讀聽紀錄上；不寫作答紀錄', async () => {
    const { storage, clock } = setup();
    await recordSeen(storage, clock, 'fr', 'tx001', { stage: 'first' }, TODAY);
    await recordOut(storage, clock, 'fr', 'tx001', TODAY, 'first');
    expect(readTextLog((await storage.getPackState('fr', 'text', 'tx001'))?.value).seen).toEqual([{ day: TODAY, stage: 'first', out: true }]);
    expect(await storage.listAttempts({ lang: 'fr' })).toEqual([]);
    expect(await storage.listTouches('fr')).toMatchObject([{ day: TODAY, how: 'open' }]);
    // 再按一次不會出錯，也不會多一筆。
    await recordOut(storage, clock, 'fr', 'tx001', TODAY, 'first');
    expect(readTextLog((await storage.getPackState('fr', 'text', 'tx001'))?.value).seen).toHaveLength(1);
  });

  it('那一天還沒有聽讀的紀錄：不能默默不動，要讓畫面知道', async () => {
    const { storage, clock } = setup();
    await expect(recordOut(storage, clock, 'fr', 'tx001', TODAY, 'first')).rejects.toThrow(/找不到今天這一篇的紀錄/);
  });

  it('和「說了」是兩個記號', async () => {
    const { storage, clock } = setup();
    await recordSeen(storage, clock, 'de', 'tx001', { stage: 'first' }, TODAY);
    await recordSaid(storage, clock, 'de', 'tx001', TODAY, 'first');
    expect(readTextLog((await storage.getPackState('de', 'text', 'tx001'))?.value).seen).toEqual([{ day: TODAY, stage: 'first', said: true }]);
  });
});

describe('今天的路：法文', () => {
  it('第三步是去看一段；聽讀不用開口', async () => {
    const { storage } = setup();
    const today = await loadLangToday({ storage, content: frContent() }, 'fr', TODAY, false);
    expect(today.plan).toEqual({ axis: 'read', produce: false, third: 'out' });
    expect(today.path.steps).toEqual([
      { id: 'review', done: false },
      { id: 'text', done: false },
      { id: 'out', done: false },
    ]);
    expect(today.reviewCount).toBe(2);
    expect(today.text?.main).toMatchObject({ id: 'tx001', stage: 'first' });
  });

  it('聽讀完了、也去看了：三步都做完（複習那一步要有做過一輪）', async () => {
    const { storage, clock } = setup();
    await recordSeen(storage, clock, 'fr', 'tx001', { stage: 'first' }, TODAY);
    const middle = await loadLangToday({ storage, content: frContent() }, 'fr', TODAY, false);
    expect(middle.path.next).toBe('review');
    expect(middle.path.steps.map((s) => s.done)).toEqual([false, true, false]);
    await recordOut(storage, clock, 'fr', 'tx001', TODAY, 'first');
    const after = await loadLangToday({ storage, content: frContent() }, 'fr', TODAY, false);
    expect(after.path.steps.map((s) => s.done)).toEqual([false, true, true]);
  });

  it('德文沒有變：第三步是說一句', async () => {
    const { storage } = setup();
    const today = await loadLangToday({ storage, content: deContent() }, 'de', TODAY, false);
    expect(today.plan).toEqual({ axis: 'say', produce: true, third: 'say' });
    expect(today.path.steps.map((s) => s.id)).toEqual(['review', 'text', 'say']);
  });
});

describe('首頁要的資料：哪些語言是現在主要在練的', () => {
  const mainOf = async (schedule: Record<string, 'de' | 'fr' | 'en' | 'ja' | 'es' | 'flex'>) => {
    const { storage, clock } = setup();
    await storage.patchSettings({ schedule });
    const home = await loadHome({ storage, clock });
    return home.rows.filter((row) => row.main).map((row) => row.lang);
  };

  it('週表還是空的：每天都是彈性日，主要的只有德文', async () => {
    expect(await mainOf({})).toEqual(['de']);
  });

  it('週表排到的語言就是主要的；有彈性日就加上德文', async () => {
    expect(await mainOf({ '5': 'fr', '0': 'fr' })).toEqual(['de', 'fr']);
    expect(await mainOf({ '1': 'en', '2': 'de', '3': 'de', '4': 'ja', '5': 'fr', '6': 'flex', '0': 'fr' })).toEqual(['de', 'fr', 'en', 'ja']);
  });

  it('七格都排了同一個語言：主要的只有它', async () => {
    expect(await mainOf({ '0': 'ja', '1': 'ja', '2': 'ja', '3': 'ja', '4': 'ja', '5': 'ja', '6': 'ja' })).toEqual(['ja']);
  });

  it('五個語言都列在資料裡，順序固定；法文有語言包', async () => {
    const { storage, clock } = setup();
    const home = await loadHome({ storage, clock });
    expect(home.rows.map((row) => [row.lang, row.hasPack])).toEqual([
      ['de', true],
      ['fr', true],
      ['en', false],
      ['ja', false],
      ['es', false],
    ]);
  });
});

describe('法文的詞條和可理解度', () => {
  it('詞條索引開了「拆開查」：j\'ai 查得到兩段', async () => {
    const lex = await loadGlossIndex(frContent(), 'fr');
    expect(lex.complete).toBe(true);
    const tokens = tokenizeLine("Oui, j'ai faim aussi.");
    const at = tokens.findIndex((t) => t.text === "j'ai");
    expect(lookupAt(lex.index, tokens, at).map((h) => `${h.part}:${h.lemma}`)).toEqual(["j':je", 'ai:avoir']);
    expect(wordRefAt(lex.index, tokens, at)).toMatchObject({ key: 'wd006', matched: true });
  });

  it('德文的詞條沒有開：查法和原本一樣', async () => {
    const lex = await loadGlossIndex(deContent(), 'de');
    expect(lex.index.rules).toBeUndefined();
  });

  it('法文不標可理解度：詞條只是點得到註解的字，不是已經會的字', async () => {
    const { storage } = setup();
    expect(await loadCoverage({ storage, content: frContent() }, 'fr')).toBeUndefined();
    // 德文照標。
    expect((await loadCoverage({ storage, content: deContent() }, 'de'))?.size).toBeGreaterThan(0);
  });

  it('測試用的法文文章：每個字都點得到註解，除了刻意留的那一個新字', async () => {
    const lex = await loadGlossIndex(frContent(), 'fr');
    const missing: string[] = [];
    for (const text of FR_TEXTS) {
      for (const line of [...(text.intro ?? []), ...text.lines]) {
        const tokens = tokenizeLine(line.text);
        tokens.forEach((token, at) => {
          if (token.word && wordRefAt(lex.index, tokens, at)?.matched === false) missing.push(token.text);
        });
      }
    }
    expect(missing).toEqual(["l'addition"]);
  });
});

/** 型別上的小檢查：小句子的假資料形狀對。 */
const _phrase: Phrase = FR_PHRASES[0] as Phrase;
void _phrase;
