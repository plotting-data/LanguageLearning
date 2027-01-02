import { describe, expect, it } from 'vitest';
import type { DayStep } from '../../core/daily';
import { addDays } from '../../core/day';
import type { LangId } from '../../core/types';
import { state } from '../../storage/contract';
import { MemoryStorage } from '../../storage/memory';
import { deContent } from '../../test/de-pack';
import { EN_TEXTS, enContent } from '../../test/en-pack';
import { FR_TEXTS, frContent } from '../../test/fr-pack';
import type { ContentService } from './content';
import { nextLine, shortTitle, startedToday, stepWords, type StepOptions } from './steps';
import { loadLangToday, type LangToday } from './today';

// 三步的字：今天實際要做什麼。用測試用的三個語言包，從紀錄算出今天的路，再看寫出來的字。
// 德文的三篇文章：tx001「L1 · 從哪裡來」（對話）、tx010「L2 · 搭車」（短文）、tx012。

const D1 = '2026-12-30';
const D2 = addDays(D1, 1);
const D8 = addDays(D1, 7);

const CONTENT: Record<string, ContentService> = { de: deContent(), fr: frContent(), en: enContent() };

async function seen(storage: MemoryStorage, lang: LangId, id: string, entries: unknown[]) {
  await storage.setPackState({ lang, kind: 'text', id, value: { seen: entries }, updatedAt: `${D1}T08:00:00.000Z` });
}

async function reviewed(storage: MemoryStorage, lang: LangId, day: string) {
  await storage.saveRound({ id: `r-${lang}-${day}`, lang, at: `${day}T08:00:00.000Z`, day, source: 'due', scopeLabel: '今天的複習', drills: [], total: 3, correct: 3, itemIds: [] });
}

const today = (storage: MemoryStorage, lang: LangId, day: string, flex = false): Promise<LangToday> =>
  loadLangToday({ storage, content: CONTENT[lang] as ContentService }, lang, day, flex);

const words = (t: LangToday, options?: StepOptions) => t.path.steps.map((step) => stepWords(step, t, options));
const labels = (t: LangToday, options?: StepOptions) => words(t, options).map((w) => w.label);
const details = (t: LangToday, options?: StepOptions) => words(t, options).map((w) => w.detail);
const step = (t: LangToday, id: DayStep['id']) => t.path.steps.find((s) => s.id === id) as DayStep;

describe('名字太長的寫短的', () => {
  it('有全形冒號、前面那一段不超過 8 個字：只寫前面那一段', () => {
    expect(shortTitle('接話：先反應，再問一句')).toBe('接話');
    expect(shortTitle('他講得很長：聽著，把故事問完')).toBe('他講得很長');
    expect(shortTitle('最後五分鐘：功課一次講完、準時結束')).toBe('最後五分鐘');
  });

  it('沒有冒號、前面那一段太長、或冒號在最前面：整個名字', () => {
    expect(shortTitle('上週末做了什麼')).toBe('上週末做了什麼');
    expect(shortTitle('一二三四五六七八九：後面')).toBe('一二三四五六七八九：後面');
    expect(shortTitle('：只有後面')).toBe('：只有後面');
    // 半形的冒號不算：那多半是時間或網址。
    expect(shortTitle('8:30 出門')).toBe('8:30 出門');
  });
});

describe('三步的字：要開口的語言（德文）', () => {
  it('第一天：幾題、哪一篇、這一次做什麼', async () => {
    const storage = new MemoryStorage();
    const t = await today(storage, 'de', D1);
    expect(labels(t)).toEqual(['複習 3 題', '聽讀〈L1 · 從哪裡來〉', '說一句']);
    expect(details(t)).toEqual(['新的 3 題', '第一次：聽、讀、再聽', '拿那一篇的一句，換成自己的事說出來']);
    expect(nextLine(t)).toBe('下一步：複習 3 題');
    expect(startedToday(t)).toBe(false);
  });

  it('一列只有一行的地方：同樣的字，不給小字', async () => {
    const t = await today(new MemoryStorage(), 'de', D1);
    expect(labels(t, { compact: true })).toEqual(labels(t));
    expect(details(t, { compact: true })).toEqual([undefined, undefined, undefined]);
  });

  it('第二次：只聽；是對話就寫再換你說，短文只寫只聽', async () => {
    const storage = new MemoryStorage();
    await seen(storage, 'de', 'tx001', [{ day: D1, stage: 'first', said: true }]);
    let t = await today(storage, 'de', D2);
    expect(stepWords(step(t, 'text'), t)).toEqual({ label: '只聽〈L1 · 從哪裡來〉', detail: '第二次：只聽，再換你說' });

    const prose = new MemoryStorage();
    await seen(prose, 'de', 'tx001', [
      { day: addDays(D1, -9), stage: 'first' },
      { day: addDays(D1, -8), stage: 'again' },
      { day: addDays(D1, -1), stage: 'retell' },
    ]);
    await seen(prose, 'de', 'tx010', [{ day: addDays(D1, -1), stage: 'first' }]);
    t = await today(prose, 'de', D1);
    expect(stepWords(step(t, 'text'), t)).toEqual({ label: '只聽〈L2 · 搭車〉', detail: '第二次：只聽' });
  });

  it('當天另外有一篇要先重述：兩篇都寫；一行的地方寫短的；從頭到尾同一句', async () => {
    const storage = new MemoryStorage();
    await seen(storage, 'de', 'tx001', [
      { day: D1, stage: 'first' },
      { day: D2, stage: 'again' },
    ]);
    let t = await today(storage, 'de', D8);
    expect(t.text).toMatchObject({ main: { id: 'tx010', stage: 'first' }, before: { id: 'tx001', done: false } });
    expect(stepWords(step(t, 'text'), t)).toEqual({ label: '重述〈L1 · 從哪裡來〉，再聽讀〈L2 · 搭車〉' });
    expect(stepWords(step(t, 'text'), t, { compact: true })).toEqual({ label: '重述一篇，再聽讀〈L2 · 搭車〉' });
    // 首頁語言那一列更窄：只寫接下來要做的那一篇。
    expect(nextLine({ ...t, path: { ...t.path, steps: t.path.steps.map((s) => (s.id === 'review' ? { ...s, done: true } : s)) } })).toBe('下一步：重述〈L1 · 從哪裡來〉');

    // 重述做完了、今天這一篇還沒：字不變，那一步還沒做完。
    await seen(storage, 'de', 'tx001', [
      { day: D1, stage: 'first' },
      { day: D2, stage: 'again' },
      { day: D8, stage: 'retell' },
    ]);
    t = await today(storage, 'de', D8);
    expect(t.text?.before?.done).toBe(true);
    expect(stepWords(step(t, 'text'), t).label).toBe('重述〈L1 · 從哪裡來〉，再聽讀〈L2 · 搭車〉');
    expect(step(t, 'text').done).toBe(false);
    expect(startedToday(t)).toBe(true);
    // 那一列的下一步換成今天這一篇。
    expect(nextLine({ ...t, path: { ...t.path, steps: t.path.steps.map((s) => (s.id === 'review' ? { ...s, done: true } : s)) } })).toBe('下一步：聽讀〈L2 · 搭車〉');
  });

  it('只有一篇要重述的那一天：重述那一篇，小字寫怎麼做', async () => {
    const storage = new MemoryStorage();
    for (const id of ['tx001', 'tx010', 'tx012']) {
      await seen(storage, 'de', id, [
        { day: addDays(D1, -20), stage: 'first' },
        { day: addDays(D1, -19), stage: 'again' },
      ]);
    }
    // 三篇都等著重述：今天這一篇就是其中一篇，其他的不會排在它前面（一天一篇）。
    const t = await today(storage, 'de', D1);
    expect(t.text?.main?.stage).toBe('retell');
    expect(t.text?.before).toBeUndefined();
    expect(stepWords(step(t, 'text'), t)).toEqual({ label: '重述〈L1 · 從哪裡來〉', detail: '第三次：不看原文，用自己的話說一次' });
  });

  it('第一步：寫這一輪出幾題，到上限為止；小字分開寫到期的和新的', async () => {
    const storage = new MemoryStorage();
    for (const id of ['n001', 'n002']) await storage.setItemState(state(id, { due: '2026-12-01' }));
    let t = await today(storage, 'de', D1);
    expect(stepWords(step(t, 'review'), t)).toEqual({ label: '複習 5 題', detail: '到期 2 題、新的 3 題' });

    for (const id of ['n003', 'n006', 'v001', 'v003', 'c001', 'c013', 'o001', 'o008', 'tm001', 'nm001', 's001']) {
      await storage.setItemState(state(id, { due: '2026-12-01' }));
    }
    t = await today(storage, 'de', D1);
    const review = stepWords(step(t, 'review'), t);
    expect(review.label).toBe('複習 10 題');
    expect(t.reviewMix.due + t.reviewMix.fresh).toBe(10);
    // 實際到期的比這一輪出的多：語言首頁把兩個數字都交代清楚。
    expect(stepWords(step(t, 'review'), t, { dueTotal: 13 }).detail).toBe(
      t.reviewMix.fresh > 0 ? `到期 13 題，這一輪做 ${t.reviewMix.due} 題、新的 ${t.reviewMix.fresh} 題` : '到期 13 題，這一輪做 10 題',
    );
    // 一樣多就不用多講：不會出現「這一輪做」。
    expect(stepWords(step(t, 'review'), t, { dueTotal: t.reviewMix.due }).detail).toBe(
      t.reviewMix.fresh > 0 ? `到期 ${t.reviewMix.due} 題、新的 ${t.reviewMix.fresh} 題` : `到期 ${t.reviewMix.due} 題`,
    );
  });

  it('做過一輪了；今天沒有題可出', async () => {
    const storage = new MemoryStorage();
    await reviewed(storage, 'de', D1);
    let t = await today(storage, 'de', D1);
    expect(stepWords(step(t, 'review'), t)).toEqual({ label: '複習', detail: '今天做過一輪了' });
    expect(nextLine(t)).toBe('下一步：聽讀〈L1 · 從哪裡來〉');
    expect(startedToday(t)).toBe(true);

    // 沒有週計畫、也沒有到期的：沒有題可出，直接算做完。
    const { dePack } = await import('../../test/de-pack');
    const bare = new MemoryStorage();
    t = await loadLangToday({ storage: bare, content: deContent(dePack(undefined, null)) }, 'de', D1, false);
    expect(stepWords(step(t, 'review'), t)).toEqual({ label: '沒有到期' });
    expect(startedToday(t)).toBe(false);
  });

  it('下一步跟著做到哪裡換，三步都做完就寫做完了', async () => {
    const storage = new MemoryStorage();
    await reviewed(storage, 'de', D1);
    await seen(storage, 'de', 'tx001', [{ day: D1, stage: 'first' }]);
    let t = await today(storage, 'de', D1);
    expect(nextLine(t)).toBe('下一步：說一句');
    await seen(storage, 'de', 'tx001', [{ day: D1, stage: 'first', said: true }]);
    t = await today(storage, 'de', D1);
    expect(nextLine(t)).toBe('今天做完了');
  });

  it('彈性日只有第一步：字一樣', async () => {
    const t = await today(new MemoryStorage(), 'de', D1, true);
    expect(labels(t)).toEqual(['複習 3 題']);
  });
});

describe('三步的字：聽和讀為主的語言（法文）', () => {
  const [first] = FR_TEXTS;
  const title = first?.title ?? '';
  const id = first?.id ?? '';

  it('第三步是去看一段；有寫大意的第一次先讀大意', async () => {
    const t = await today(new MemoryStorage(), 'fr', D1);
    expect(labels(t)).toEqual(['複習 2 題', `聽讀〈${title}〉`, '去看一段']);
    expect(details(t)[1]).toBe(first?.intro !== undefined ? '第一次：先讀大意，再聽、讀、再聽' : '第一次：聽、讀、再聽');
    expect(details(t)[2]).toBe('開一段站外的影片，看完回來按「看了」');
  });

  it('第二次是對話也只寫只聽；第三次是重聽，不是重述', async () => {
    const storage = new MemoryStorage();
    await seen(storage, 'fr', id, [{ day: D1, stage: 'first', out: true }]);
    let t = await today(storage, 'fr', D2);
    expect(stepWords(step(t, 'text'), t)).toEqual({ label: `只聽〈${title}〉`, detail: '第二次：只聽' });

    await seen(storage, 'fr', id, [
      { day: D1, stage: 'first', out: true },
      { day: D2, stage: 'again', out: true },
    ]);
    t = await today(storage, 'fr', D8);
    expect(t.text?.before).toMatchObject({ id, stage: 'retell' });
    expect(stepWords(step(t, 'text'), t).label).toMatch(new RegExp(`^重聽〈${title}〉，再聽讀〈`));
    expect(stepWords(step(t, 'text'), t, { compact: true }).label).toMatch(/^重聽一篇，再聽讀〈/);
    expect(nextLine({ ...t, path: { ...t.path, steps: t.path.steps.map((s) => (s.id === 'review' ? { ...s, done: true } : s)) } })).toBe(`下一步：重聽〈${title}〉`);
  });
});

describe('三步的字：新題要等那一篇聽讀過的語言（英文）', () => {
  it('第一天沒有題：寫明為什麼，下一步直接是聽讀', async () => {
    const t = await today(new MemoryStorage(), 'en', D1);
    expect(stepWords(step(t, 'review'), t)).toEqual({ label: '沒有到期', detail: '聽讀過一篇之後，隔天起才有題' });
    expect(nextLine(t)).toBe(`下一步：聽讀〈${shortTitle(EN_TEXTS[0]?.title ?? '')}〉`);
    expect(startedToday(t)).toBe(false);
  });

  it('名字有冒號的單元：三步上只寫冒號前面那一段', async () => {
    const storage = new MemoryStorage();
    const meeting = EN_TEXTS.find((text) => text.title.includes('：'));
    expect(meeting?.title).toBe('會議：我插一句');
    // 前面的都聽讀過、也過了第二次，今天輪到它。
    for (const text of EN_TEXTS) {
      if (text.id === meeting?.id) break;
      await seen(storage, 'en', text.id, [
        { day: addDays(D1, -3), stage: 'first' },
        { day: addDays(D1, -2), stage: 'again' },
      ]);
    }
    const t = await today(storage, 'en', D1);
    expect(t.text?.main).toMatchObject({ id: meeting?.id, stage: 'first' });
    expect(stepWords(step(t, 'text'), t).label).toBe('聽讀〈會議〉');
  });
});
