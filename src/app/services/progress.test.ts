import { describe, expect, it } from 'vitest';
import { addDays } from '../../core/day';
import { countDue } from '../../core/srs';
import type { LangId } from '../../core/types';
import { state } from '../../storage/contract';
import { MemoryStorage } from '../../storage/memory';
import { deContent, dePack } from '../../test/de-pack';
import { frContent } from '../../test/fr-pack';
import { enContent } from '../../test/en-pack';
import type { ContentService } from './content';
import { loadLangProgress } from './progress';
import { summarizeLang } from './summary';
import { loadLangToday } from './today';

// 計畫做到哪：文章照走的順序、今天這一篇和下一篇的標記、複習哪一天到期幾題、穩了幾題。
// 德文的三篇文章照 order 是 tx001、tx010、tx012。

const D1 = '2026-12-30';
const D2 = addDays(D1, 1);
const D8 = addDays(D1, 7);

async function seen(storage: MemoryStorage, lang: LangId, id: string, entries: unknown[]) {
  await storage.setPackState({ lang, kind: 'text', id, value: { seen: entries }, updatedAt: `${D1}T08:00:00.000Z` });
}

async function progress(storage: MemoryStorage, lang: LangId, day: string, content: ContentService = deContent()) {
  const today = await loadLangToday({ storage, content }, lang, day, false);
  return loadLangProgress(storage, today, day);
}

const brief = (rows: Awaited<ReturnType<typeof progress>>['rows']) =>
  rows.map((r) => `${r.id}:${r.visits}${r.mark ? `:${r.mark}` : ''}${r.doneToday ? ':today' : ''}`);

describe('計畫做到哪：文章', () => {
  it('都還沒開：第一篇是今天這一篇，第二篇是下一篇', async () => {
    const { rows } = await progress(new MemoryStorage(), 'de', D1);
    expect(brief(rows)).toEqual(['tx001:0:now', 'tx010:0:next', 'tx012:0']);
    expect(rows[0]).toMatchObject({ title: 'L1 · 從哪裡來', next: 'first', todayStage: 'first', free: false });
  });

  it('今天聽讀完：標今天做了，還是今天這一篇；下一次是只聽', async () => {
    const storage = new MemoryStorage();
    await seen(storage, 'de', 'tx001', [{ day: D1, stage: 'first' }]);
    const { rows } = await progress(storage, 'de', D1);
    expect(brief(rows)).toEqual(['tx001:1:now:today', 'tx010:0:next', 'tx012:0']);
    expect(rows[0]?.next).toBe('again');
  });

  it('一週後：排在前面先重述的那一篇、今天新開的那一篇、再下一篇，各有標記', async () => {
    const storage = new MemoryStorage();
    await seen(storage, 'de', 'tx001', [
      { day: D1, stage: 'first' },
      { day: D2, stage: 'again' },
    ]);
    const { rows } = await progress(storage, 'de', D8);
    expect(brief(rows)).toEqual(['tx001:2:before', 'tx010:0:now', 'tx012:0:next']);
    expect(rows[0]).toMatchObject({ next: 'retell', wait: 0, todayStage: 'retell' });
  });

  it('只聽之後還沒滿六天：寫還要等幾天', async () => {
    const storage = new MemoryStorage();
    await seen(storage, 'de', 'tx001', [
      { day: D1, stage: 'first' },
      { day: D2, stage: 'again' },
    ]);
    const { rows } = await progress(storage, 'de', addDays(D2, 2));
    expect(rows[0]).toMatchObject({ id: 'tx001', next: 'retell', wait: 4 });
    expect(rows[0]?.mark).toBeUndefined();
  });

  it('自己從文章清單打開讀過的：標出來，不影響走到哪', async () => {
    const storage = new MemoryStorage();
    await seen(storage, 'de', 'tx012', [{ day: D1, stage: 'free', mode: 'read' }]);
    const { rows } = await progress(storage, 'de', D2);
    expect(rows.find((r) => r.id === 'tx012')).toMatchObject({ visits: 0, free: true });
    expect(brief(rows)[0]).toBe('tx001:0:now');
  });

  it('這個語言的文章載不到（給空的）：沒有文章那一塊，複習照算', async () => {
    const storage = new MemoryStorage();
    await storage.setItemState(state('n001', { due: D1 }));
    const content: ContentService = { load: deContent().load, loadItems: async () => [] };
    const result = await progress(storage, 'de', D1, content);
    expect(result.rows).toEqual([]);
    expect(result.review.today).toBe(1);
  });
});

describe('計畫做到哪：複習', () => {
  it('今天、明天、接下來一週各幾題；今天的是哪幾種練習', async () => {
    const storage = new MemoryStorage();
    await storage.setItemState(state('n001', { due: '2026-12-01' }));
    await storage.setItemState(state('n002', { due: D1 }));
    await storage.setItemState(state('v001', { due: D1 }));
    await storage.setItemState(state('c001', { due: D2 }));
    await storage.setItemState(state('o001', { due: addDays(D1, 5) }));
    await storage.setItemState(state('s001', { due: addDays(D1, 30) }));
    const { review } = await progress(storage, 'de', D1);
    expect(review).toMatchObject({ today: 3, tomorrow: 1, week: 1 });
    expect(review.byDrill).toEqual([
      { label: '名詞性別', n: 2 },
      { label: '動詞反射', n: 1 },
    ]);
  });

  it('今天到期的數和語言首頁的「到期 N」是同一個', async () => {
    const storage = new MemoryStorage();
    for (const [id, due] of [['n001', '2026-12-01'], ['n002', D1], ['v001', D2], ['gone999', D1]] as const) await storage.setItemState(state(id, { due }));
    const { review } = await progress(storage, 'de', D1);
    const summary = await summarizeLang(storage, dePack(), D1);
    expect(review.today).toBe(summary.due);
    // 內容裡已經沒有的題（gone999）不算。
    expect(review.today).toBe(2);
    expect(countDue(await storage.getItemStates('de'), D1)).toBe(3);
  });

  it('穩了、正在記：照第幾階和弱不弱分；畢業的算穩了', async () => {
    const storage = new MemoryStorage();
    await storage.setItemState(state('n001', { reps: 1, due: D8 }));
    await storage.setItemState(state('n002', { reps: 3, due: D8 }));
    await storage.setItemState(state('n003', { reps: 5, due: D8, status: 'weak' }));
    await storage.setItemState(state('v001', { reps: 7, due: D1, retired: D1 }));
    const { review } = await progress(storage, 'de', D1);
    expect(review).toMatchObject({ stable: 2, learning: 2 });
    // 畢業的不算到期。
    expect(review.today).toBe(0);
  });

  it('還沒見過：新題會從那裡來的地方還沒出過的。核心集，加上週計畫目前這一段', async () => {
    // 測試用的德文沒有核心集，有週計畫：第一段圈到 6 題（n001、n002、n003、n006、v001、v003）。
    const fresh = new MemoryStorage();
    expect((await progress(fresh, 'de', D1)).review.unseen).toBe(6);
    await fresh.setItemState(state('n001', { due: D8 }));
    await fresh.setItemState(state('v003', { due: D8 }));
    expect((await progress(fresh, 'de', D1)).review).toMatchObject({ unseen: 4, learning: 2 });
    // 和今天的複習會加進來的新題是同一批：第一步寫「新的 3 題」的時候，這裡不會是 0。
    const today = await loadLangToday({ storage: fresh, content: deContent() }, 'de', D1, false);
    expect(today.reviewMix.fresh).toBe(3);
    // 沒有週計畫、也沒有核心集：沒有新題會自己進來，就是 0。
    const bare = await progress(new MemoryStorage(), 'de', D1, deContent(dePack(undefined, null)));
    expect(bare.review.unseen).toBe(0);

    // 法文測試包的核心集就是全部的小句子。
    const storage = new MemoryStorage();
    const before = await progress(storage, 'fr', D1, frContent());
    expect(before.review.unseen).toBeGreaterThan(2);
    expect(before.review).toMatchObject({ stable: 0, learning: 0, today: 0 });
    const first = (await frContent().load('fr')).meta.core?.ids[0] as string;
    await storage.setItemState(state(first, { lang: 'fr', axis: 'read', due: D8 }));
    const after = await progress(storage, 'fr', D1, frContent());
    expect(after.review.unseen).toBe(before.review.unseen - 1);
    expect(after.review.learning).toBe(1);
  });

  it('英文：兩種練習各算各的軸', async () => {
    const storage = new MemoryStorage();
    await storage.setItemState(state('k901', { lang: 'en', axis: 'say', due: D1 }));
    await storage.setItemState(state('ph901', { lang: 'en', axis: 'read', due: D1 }));
    const { review } = await progress(storage, 'en', D1, enContent());
    expect(review.byDrill).toEqual([
      { label: '說出口', n: 1 },
      { label: '聽懂', n: 1 },
    ]);
    expect(review.unseen).toBe(7);
  });
});
