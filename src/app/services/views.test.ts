import { describe, expect, it } from 'vitest';
import type { FetchLike } from '../../content/load';
import { PLAN_STATE_ID, PLAN_STATE_KIND } from '../../core/plan';
import type { RoundRecord } from '../../core/types';
import { attempt, state } from '../../storage/contract';
import { MemoryStorage } from '../../storage/memory';
import { CASES, DE_META, DE_PLAN, ERRORS, GRAMMAR, NOUNS, NUMBERS, ORDERS, SENTENCES, TEXTS, TIMES, VERBS, WORDS } from '../../test/de-fixtures';
import { DE_TEST_DEF, dePack } from '../../test/de-pack';
import { createContentService } from './content';
import { errorOverview, patternScope } from './errors';
import { hrefForLink, hrefForScope, idsFromQuery } from './links';
import { dailyDoneToday, loadPlanDone, savePlanDone, toggledDone } from './plan';

// 檢視用到的服務：連結的網址、錯誤模式的統計、週計畫的勾選、內容的載入。

const TODAY = '2026-12-30';

const weak = (itemId: string) => state(itemId, { status: 'weak', reps: 0, due: '2026-12-31' });

describe('內容裡的連結 → 網址', () => {
  it('去練：回合的網址帶著範圍', () => {
    expect(hrefForLink('de', { drill: 'de.case', where: { caseType: 'dat' } })).toBe('#/de/round?drill=de.case&caseType=dat');
    expect(hrefForLink('de', { drill: 'de.noun', where: { theme: ['furniture', 'food'] } })).toBe('#/de/round?drill=de.noun&theme=furniture,food');
    expect(hrefForLink('de', { drill: 'de.order', ids: ['o022', 'o023'] })).toBe('#/de/round?drill=de.order&ids=o022,o023');
    expect(hrefForLink('de', { drill: 'de.order' })).toBe('#/de/round?drill=de.order');
    expect(hrefForScope('de', { drill: 'de.sentence', where: { source: 'own' } })).toBe('#/de/round?drill=de.sentence&source=own');
  });

  it('去看：文法卡帶家族或指定的幾張', () => {
    expect(hrefForLink('de', { view: 'grammar', family: '語序' })).toBe(`#/de/grammar?family=${encodeURIComponent('語序')}`);
    expect(hrefForLink('de', { view: 'grammar', ids: ['g02', 'g05'] })).toBe('#/de/grammar?ids=g02,g05');
    expect(hrefForLink('de', { view: 'grammar' })).toBe('#/de/grammar');
  });

  it('去看：句子庫、錯誤模式、文章', () => {
    expect(hrefForLink('de', { view: 'sentences' })).toBe('#/de/sentences');
    expect(hrefForLink('de', { view: 'errors' })).toBe('#/de/errors');
    expect(hrefForLink('de', { view: 'texts' })).toBe('#/de/texts');
    expect(hrefForLink('de', { view: 'texts', ids: ['tx001'] })).toBe('#/de/text/tx001');
    expect(hrefForLink('de', { view: 'texts', ids: ['tx001', 'tx002'] })).toBe('#/de/texts');
  });

  it('idsFromQuery', () => {
    expect(idsFromQuery('g02, g05,')).toEqual(['g02', 'g05']);
    expect(idsFromQuery('')).toBeUndefined();
    expect(idsFromQuery(undefined)).toBeUndefined();
  });
});

describe('錯誤模式的統計', () => {
  const e01 = ERRORS.find((e) => e.id === 'e01')!;
  const e04 = ERRORS.find((e) => e.id === 'e04')!;
  const e17 = ERRORS.find((e) => e.id === 'e17')!;

  it('比對規則圈到的題：用該練習的 pool()，和「去練」同一套', () => {
    const pack = dePack();
    expect([...patternScope(pack, e01).itemIds].sort()).toEqual(['c001', 'c013']);
    expect(patternScope(pack, e01)).toMatchObject({ id: 'e01', chat: 2, drill: 'de.case' });
    expect(patternScope(pack, e04).itemIds.size).toBe(NOUNS.length);
    expect(patternScope(pack, e17)).toEqual({ id: 'e17', chat: 3, itemIds: new Set() });
  });

  it('規則可以用 ids 指定題目；指到語言包沒有的練習就當成沒有規則', () => {
    const pack = dePack();
    const byIds = { ...e01, match: { drill: 'de.order', ids: ['o022', 'o026', 'o999'] } };
    expect([...patternScope(pack, byIds).itemIds].sort()).toEqual(['o022', 'o026']);
    expect(patternScope(pack, { ...e01, match: { drill: 'de.nothing' } })).toEqual({ id: 'e01', chat: 2, itemIds: new Set() });
  });

  it('同一張表的數字：對話批改看例子數，練習看作答紀錄', async () => {
    const storage = new MemoryStorage();
    const pack = dePack();
    const wrong = (id: string, over: Parameters<typeof attempt>[1]) => storage.recordAnswer({ attempt: attempt(id, { ok: false, ...over }), state: weak(over?.itemId ?? 'n001') });
    await wrong('a1', { itemId: 'c001', drill: 'de.case', typed: 'der', expected: 'den' });
    await wrong('a2', { itemId: 'c013', drill: 'de.case', typed: 'ein', expected: 'einen', at: '2026-12-30T10:00:00.000Z' });
    await wrong('a3', { itemId: 'c031', drill: 'de.case', typed: 'den', expected: 'dem' }); // 第三格：這包裡沒有模式管
    await wrong('a4', { itemId: 'n001', drill: 'de.noun', typed: 'die Tisch', expected: 'der Tisch', overridden: 'known' }); // 標成會：不算
    await wrong('a5', { itemId: 'v001', drill: 'de.verb', typed: 'bisst', expected: 'du bist', variant: 'du' });
    await storage.recordAnswer({ attempt: attempt('a6', { itemId: 'c001', drill: 'de.case', ok: true }), state: weak('c001') });

    const { rows, unmatched } = await errorOverview(storage, pack, [e01, e04, e17]);
    expect(rows.map((r) => [r.pattern.id, r.chat, r.practice])).toEqual([
      ['e01', 2, 2],
      ['e04', 1, 0],
      ['e17', 3, undefined],
    ]);
    expect(rows[0]?.recent).toEqual([
      { typed: 'ein', expected: 'einen', day: TODAY },
      { typed: 'der', expected: 'den', day: TODAY },
    ]);
    expect(rows[0]?.practiceHref).toBe('#/de/round?drill=de.case&caseType=akk&gender=m');
    expect(rows[1]?.practiceHref).toBe('#/de/round?drill=de.noun');
    expect(rows[2]?.practiceHref).toBeUndefined();
    expect(unmatched.map((u) => [u.label, u.count, u.href]).sort()).toEqual([
      ['動詞反射', 1, '#/de/round?drill=de.verb'],
      ['格填空', 1, '#/de/round?drill=de.case'],
    ]);
  });

  it('只讀作答紀錄，不寫任何東西', async () => {
    const storage = new MemoryStorage();
    await errorOverview(storage, dePack(), ERRORS);
    expect(await storage.listAttempts({ lang: 'de' })).toEqual([]);
    expect(await storage.getItemStates('de')).toEqual([]);
    expect(await storage.listRounds('de')).toEqual([]);
  });
});

describe('週計畫的勾選', () => {
  it('toggledDone：勾的日期是今天；已經勾過的保留原本的日期；取消就拿掉', () => {
    expect(toggledDone({}, 'w1.v1', true, TODAY)).toEqual({ 'w1.v1': TODAY });
    expect(toggledDone({ 'w1.v1': '2026-12-01' }, 'w1.v1', true, TODAY)).toEqual({ 'w1.v1': '2026-12-01' });
    expect(toggledDone({ 'w1.v1': '2026-12-01', 'w1.n1': TODAY }, 'w1.v1', false, TODAY)).toEqual({ 'w1.n1': TODAY });
    const before = { 'w1.v1': TODAY };
    toggledDone(before, 'w1.n1', true, TODAY);
    expect(before).toEqual({ 'w1.v1': TODAY }); // 不改原本的物件
  });

  it('存在 packState（kind plan、id main、value { done }），讀回來一樣', async () => {
    const storage = new MemoryStorage();
    expect(await loadPlanDone(storage, 'de')).toEqual({});
    await savePlanDone(storage, 'de', { 'w1.check': TODAY }, '2026-12-30T09:00:00.000Z');
    expect(await storage.getPackState('de', PLAN_STATE_KIND, PLAN_STATE_ID)).toEqual({
      lang: 'de',
      kind: 'plan',
      id: 'main',
      value: { done: { 'w1.check': TODAY } },
      updatedAt: '2026-12-30T09:00:00.000Z',
    });
    expect(await loadPlanDone(storage, 'de')).toEqual({ 'w1.check': TODAY });
  });

  function round(over: Partial<RoundRecord>): RoundRecord {
    return { id: 'r1', lang: 'de', at: '2026-12-30T09:00:00.000Z', day: TODAY, source: 'scope', scopeLabel: '格填空 · 介詞+冠詞', drills: ['de.case'], total: 10, correct: 8, itemIds: [], ...over };
  }

  it('每日加練：今天的回合範圍含有 match 就算做過', async () => {
    const storage = new MemoryStorage();
    expect(await dailyDoneToday(storage, 'de', DE_PLAN, TODAY)).toEqual([false]);
    await storage.saveRound(round({ id: 'r0', scopeLabel: '格填空 · 第三格' }));
    expect(await dailyDoneToday(storage, 'de', DE_PLAN, TODAY)).toEqual([false]);
    await storage.saveRound(round({}));
    expect(await dailyDoneToday(storage, 'de', DE_PLAN, TODAY)).toEqual([true]);
  });

  it('每日加練：昨天做的、舊頁面匯入的、別的語言的都不算', async () => {
    const storage = new MemoryStorage();
    await storage.saveRound(round({ id: 'r1', day: '2026-12-29', at: '2026-12-29T09:00:00.000Z' }));
    await storage.saveRound(round({ id: 'r2', legacy: true }));
    await storage.saveRound(round({ id: 'r3', lang: 'es' }));
    expect(await dailyDoneToday(storage, 'de', DE_PLAN, TODAY)).toEqual([false]);
  });

  it('沒寫 match 的每日加練沒辦法對，一律當成還沒', async () => {
    const storage = new MemoryStorage();
    await storage.saveRound(round({}));
    const plan = { ...DE_PLAN, daily: [{ label: '隨便練', link: { drill: 'de.case' } }] };
    expect(await dailyDoneToday(storage, 'de', plan, TODAY)).toEqual([false]);
  });
});

describe('內容的載入：分兩步', () => {
  const FILES: Record<string, unknown> = {
    'de/pack.json': DE_META,
    'de/plan.json': DE_PLAN,
    'de/nouns.json': NOUNS,
    'de/verbs.json': VERBS,
    'de/cases.json': CASES,
    'de/orders.json': ORDERS,
    'de/times.json': TIMES,
    'de/numbers.json': NUMBERS,
    'de/sentences.json': SENTENCES,
    'de/grammar.json': GRAMMAR,
    'de/errors.json': ERRORS,
    'de/texts.json': TEXTS,
    'de/words.json': WORDS,
  };

  function fakeFetch(log: string[], broken: Set<string> = new Set()): FetchLike {
    return async (url) => {
      log.push(url.replace('/content/', ''));
      const hit = Object.entries(FILES).find(([path]) => url.endsWith(path));
      if (!hit || broken.has(hit[0])) return { ok: false, status: 404, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => hit[1] };
    };
  }

  /** 等背景的工作跑完。 */
  const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

  it('load()：只等 pack、plan 和有練習在用的型態', async () => {
    const log: string[] = [];
    const service = createContentService('/', fakeFetch(log), async () => DE_TEST_DEF);
    const pack = await service.load('de');
    expect(pack.itemsOf('verb')).toHaveLength(VERBS.length);
    expect(pack.itemsOf('sentence')).toHaveLength(SENTENCES.length);
    // 還沒等到的型態，語言首頁和回合用不到。
    expect(pack.itemsOf('grammar')).toEqual([]);
    expect(pack.byId.get('c001')?.id).toBe('c001');
  });

  it('load() 之後在背景把其他型態也抓一次（之後離線也看得到）', async () => {
    const log: string[] = [];
    const service = createContentService('/', fakeFetch(log), async () => DE_TEST_DEF);
    await service.load('de');
    await settle();
    expect([...log].sort()).toEqual(Object.keys(FILES).sort());
  });

  it('loadItems()：檢視要的型態；每個檔只抓一次', async () => {
    const log: string[] = [];
    const service = createContentService('/', fakeFetch(log), async () => DE_TEST_DEF);
    expect(await service.loadItems('de', 'grammar')).toHaveLength(GRAMMAR.length);
    expect(await service.loadItems('de', 'text')).toHaveLength(TEXTS.length);
    await service.loadItems('de', 'grammar');
    await settle();
    expect(log.filter((url) => url === 'de/grammar.json')).toHaveLength(1);
    expect(log.filter((url) => url === 'de/texts.json')).toHaveLength(1);
  });

  it('loadItems()：有練習在用的型態直接從語言包拿，不另外抓', async () => {
    const log: string[] = [];
    const service = createContentService('/', fakeFetch(log), async () => DE_TEST_DEF);
    expect(await service.loadItems('de', 'sentence')).toHaveLength(SENTENCES.length);
    await settle();
    expect(log.filter((url) => url === 'de/sentences.json')).toHaveLength(1);
  });

  it('語言包沒有的型態回空的', async () => {
    const service = createContentService('/', fakeFetch([]), async () => DE_TEST_DEF);
    expect(await service.loadItems('de', 'nothing')).toEqual([]);
  });

  it('背景抓失敗不影響 load()；檢視用到時會報錯，下次再試', async () => {
    const log: string[] = [];
    const broken = new Set(['de/grammar.json']);
    const service = createContentService('/', fakeFetch(log, broken), async () => DE_TEST_DEF);
    expect((await service.load('de')).itemsOf('noun')).toHaveLength(NOUNS.length);
    await settle();
    await expect(service.loadItems('de', 'grammar')).rejects.toMatchObject({ kind: 'network' });
    broken.clear();
    expect(await service.loadItems('de', 'grammar')).toHaveLength(GRAMMAR.length);
  });
});
