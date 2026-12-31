import { describe, expect, it } from 'vitest';
import { lookupWord } from '../../core/gloss';
import { state } from '../../storage/contract';
import { MemoryStorage } from '../../storage/memory';
import { DE_DRILL_ITEMS, DE_TEST_DEF, DE_VIEW_ITEMS, deContent } from '../../test/de-pack';
import { DE_META } from '../../test/de-fixtures';
import { fixedClock, testContent } from '../../test/fixtures';
import { buildLoadedPack, type ContentService } from './content';
import { loadCoverage, loadGlossIndex } from './coverage';
import { recordLookup, recordSeen } from './reading';

// 詞條索引和每一篇的可理解度：把內容、點字紀錄、讀聽紀錄、每題狀態合起來。
// 規則本身在 src/core/coverage.test.ts；這裡看的是東西有沒有接對。
// 測試語言包的三篇（見 src/test/de-fixtures.ts 的基礎字表那一段）：
//   tx001 偏難、新字 kommst komme Hast；tx010 好讀；tx012 偏難、新字 Wochenende。

function setup() {
  return { storage: new MemoryStorage(), content: deContent(), clock: fixedClock('2026-12-30T09:00:00') };
}

const summary = async (deps: { storage: MemoryStorage; content: ContentService }) =>
  Object.fromEntries([...((await loadCoverage(deps, 'de')) ?? [])].map(([id, c]) => [id, `${c.level} ${c.newWords.join(' ')}`.trim()]));

/** 基礎字表載不到的內容服務（剛更新完就離線、字表還沒抓過）。broken 可以中途改回來。 */
function withoutWords(state: { broken: boolean } = { broken: true }): ContentService {
  const good = deContent();
  return {
    load: (lang) => good.load(lang),
    loadItems: (lang, type) => (type === 'word' && state.broken ? Promise.reject(new Error('沒有網路')) : good.loadItems(lang, type)),
  };
}

describe('loadGlossIndex：詞條索引', () => {
  it('題庫的名詞、動詞加上基礎字表（字表不是練習在用的型態，要另外載）', async () => {
    const { content } = setup();
    const { index, complete } = await loadGlossIndex(content, 'de');
    expect(complete).toBe(true);
    const lemma = (word: string, line: string) => lookupWord(index, word, line).map((h) => h.lemma);
    expect(lemma('Tisch', 'Der Tisch ist schön.')).toEqual(['der Tisch']);
    expect(lemma('schön', 'Der Tisch ist schön.')).toEqual(['schön']);
    expect(lemma('Der', 'Der Tisch ist schön.')).toEqual(['der']);
    expect(lemma('ein', 'Ich steige jetzt in die U-Bahn ein.')).toEqual(['einsteigen']);
  });

  it('同一個內容服務只建一次；換一個就重建', async () => {
    const { content } = setup();
    const first = await loadGlossIndex(content, 'de');
    expect(await loadGlossIndex(content, 'de')).toBe(first);
    expect(await loadGlossIndex(deContent(), 'de')).not.toBe(first);
    // 同時要兩次也只建一次。
    const other = deContent();
    const [a, b] = await Promise.all([loadGlossIndex(other, 'de'), loadGlossIndex(other, 'de')]);
    expect(a).toBe(b);
  });

  it('語言包沒有提供詞條：空的索引、標成不完整，不會壞；可理解度就不標', async () => {
    const { lexicon: _lexicon, lexiconTypes: _types, ...bare } = DE_TEST_DEF;
    const pack = buildLoadedPack(bare, DE_META, undefined, new Map(Object.entries(DE_DRILL_ITEMS)));
    const content = testContent(pack, DE_VIEW_ITEMS);
    const lex = await loadGlossIndex(content, 'de');
    expect(lex.index.size).toBe(0);
    expect(lex.complete).toBe(false);
    expect(await loadCoverage({ storage: new MemoryStorage(), content }, 'de')).toBeUndefined();
  });

  it('基礎字表載不到：題庫的名詞、動詞照樣查得到，只是標成不完整', async () => {
    const lex = await loadGlossIndex(withoutWords(), 'de');
    expect(lex.complete).toBe(false);
    const lemma = (word: string, line: string) => lookupWord(lex.index, word, line).map((h) => h.lemma);
    expect(lemma('Tisch', 'Der Tisch ist schön.')).toEqual(['der Tisch']);
    expect(lemma('ein', 'Ich steige jetzt in die U-Bahn ein.')).toEqual(['einsteigen']);
    // 字表的字這時候查不到。
    expect(lemma('schön', 'Der Tisch ist schön.')).toEqual([]);
  });

  it('不完整的索引不留在快取裡，下一次會重試；完整的才留', async () => {
    const state = { broken: true };
    const flaky = withoutWords(state);
    expect((await loadGlossIndex(flaky, 'de')).complete).toBe(false);
    state.broken = false;
    const again = await loadGlossIndex(flaky, 'de');
    expect(again.complete).toBe(true);
    expect(await loadGlossIndex(flaky, 'de')).toBe(again);
  });

  it('連語言包都載不到：整個失敗，也不留在快取裡', async () => {
    const good = deContent();
    let broken = true;
    const flaky: ContentService = {
      load: (lang) => (broken ? Promise.reject(new Error('沒有網路')) : good.load(lang)),
      loadItems: (lang, type) => good.loadItems(lang, type),
    };
    await expect(loadGlossIndex(flaky, 'de')).rejects.toThrow('沒有網路');
    broken = false;
    expect((await loadGlossIndex(flaky, 'de')).complete).toBe(true);
  });
});

describe('loadCoverage：每一篇的可理解度', () => {
  it('一開始沒有任何紀錄也有結果：已會字集就是基礎字表加題庫', async () => {
    const deps = setup();
    expect(await summary(deps)).toEqual({ tx001: 'hard kommst komme Hast', tx010: 'easy', tx012: 'hard Wochenende' });
    const tx001 = (await loadCoverage(deps, 'de'))?.get('tx001');
    expect(tx001).toMatchObject({ total: 18, known: 15 });
  });

  it('基礎字表載不到就沒有結果：這時候算出來會把常用字都當成新字，寧可不標', async () => {
    const state = { broken: true };
    const deps = { storage: new MemoryStorage(), content: withoutWords(state) };
    expect(await loadCoverage(deps, 'de')).toBeUndefined();
    state.broken = false;
    expect((await summary(deps)).tx010).toBe('easy');
  });

  it('點過註解的字讓那一篇的新字變多', async () => {
    const deps = setup();
    await recordLookup(deps.storage, deps.clock, 'de', 'n001');
    expect((await summary(deps)).tx001).toBe('hard kommst komme Tisch Hast');
    // 之後又讀到它而沒有點，就算會了。
    deps.clock.set('2026-12-31T09:00:00');
    await recordSeen(deps.storage, deps.clock, 'de', 'tx001', { stage: 'free', mode: 'read' });
    expect((await summary(deps)).tx001).toBe('hard kommst komme Hast');
  });

  it('只是聽不算讀到：點過的字還是不會', async () => {
    const deps = setup();
    await recordLookup(deps.storage, deps.clock, 'de', 'n001');
    deps.clock.set('2026-12-31T09:00:00');
    await recordSeen(deps.storage, deps.clock, 'de', 'tx001', { stage: 'free', mode: 'listen' });
    await recordSeen(deps.storage, deps.clock, 'de', 'tx001', { stage: 'again' });
    expect((await summary(deps)).tx001).toBe('hard kommst komme Tisch Hast');
  });

  it('題庫那一題是弱的：那個字算不會', async () => {
    const deps = setup();
    await deps.storage.setItemState(state('n006', { status: 'weak', reps: 0, due: '2026-12-31' }));
    expect((await summary(deps)).tx010).toBe('some U-Bahn');
    await deps.storage.setItemState(state('n006', { status: 'known', reps: 1, due: '2027-01-02' }));
    expect((await summary(deps)).tx010).toBe('easy');
  });

  it('文章的新字在兩個不同的日子讀到就算會', async () => {
    const deps = setup();
    await recordSeen(deps.storage, deps.clock, 'de', 'tx012', { stage: 'first' });
    expect((await summary(deps)).tx012).toBe('hard Wochenende');
    deps.clock.set('2027-01-02T09:00:00');
    await recordSeen(deps.storage, deps.clock, 'de', 'tx012', { stage: 'free', mode: 'read' });
    expect((await summary(deps)).tx012).toBe('easy');
  });

  it('級距用 pack.json 的 coverage', async () => {
    const pack = buildLoadedPack(DE_TEST_DEF, { ...DE_META, coverage: { easy: 80, some: 50 } }, undefined, new Map(Object.entries(DE_DRILL_ITEMS)));
    const deps = { storage: new MemoryStorage(), content: testContent(pack, DE_VIEW_ITEMS) };
    expect(await summary(deps)).toEqual({ tx001: 'easy kommst komme Hast', tx010: 'easy', tx012: 'easy Wochenende' });
  });

  it('只讀不寫', async () => {
    const deps = setup();
    await loadCoverage(deps, 'de');
    expect(await deps.storage.listPackState('de', 'gloss')).toEqual([]);
    expect(await deps.storage.listPackState('de', 'text')).toEqual([]);
  });
});
