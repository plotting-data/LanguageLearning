import { fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { addDays } from '../../core/day';
import type { LangId } from '../../core/types';
import { state } from '../../storage/contract';
import { deContent, dePack } from '../../test/de-pack';
import { threeContent } from '../../test/en-pack';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { App } from '../App';
import type { ContentService } from '../services/content';

// 每個語言的三步隨時可以做（docs/ARCHITECTURE.md 第 25 節）：語言首頁最上面的三步、計畫頁、
// 從哪裡進去就回哪裡。都從路由進去，用假的服務。固定的時鐘是 2026-12-30（週三）。
// 德文的三篇文章照順序是 tx001「L1 · 從哪裡來」（對話）、tx010「L2 · 搭車」、tx012「新一期 ④ · 我的工作」。

const TODAY = '2026-12-30';
const YESTERDAY = addDays(TODAY, -1);

function services(options: Parameters<typeof makeServices>[0] = {}): TestServices {
  return makeServices({ ...options, overrides: { content: threeContent(), ...options.overrides } });
}

async function open(s: TestServices, hash: string) {
  window.location.hash = hash;
  const view = renderWith(s, <App />);
  await waitFor(() => expect(document.querySelector('.topbar')).toBeTruthy());
  await waitFor(() => expect(document.body.textContent).not.toMatch(/載入中|出題中/));
  return view;
}

async function seen(s: TestServices, lang: LangId, id: string, entries: unknown[]) {
  await s.storage.setPackState({ lang, kind: 'text', id, value: { seen: entries }, updatedAt: `${TODAY}T08:30:00.000Z` });
}

async function reviewed(s: TestServices, lang: LangId) {
  await s.storage.saveRound({ id: `r-${lang}`, lang, at: `${TODAY}T08:00:00.000Z`, day: TODAY, source: 'due', scopeLabel: '今天的複習', drills: [], total: 3, correct: 3, itemIds: [] });
}

const todayCard = () => screen.getByRole('region', { name: '今天可以做的' });
const stepLabels = () => Array.from(todayCard().querySelectorAll('.step-label')).map((el) => el.textContent);
const stepDetails = () => Array.from(todayCard().querySelectorAll('.step')).map((li) => li.querySelector('.step-detail')?.textContent ?? '');
const stepDone = () => Array.from(todayCard().querySelectorAll('.step')).map((li) => li.classList.contains('done'));
const back = () => document.querySelector('.topbar .back') as HTMLAnchorElement;

beforeEach(() => {
  window.location.hash = '';
});

describe('語言首頁：今天可以做的三步', () => {
  it('最上面是這個語言今天的三步：幾題、哪一篇、這一次做什麼；一顆「開始」', async () => {
    await open(services(), '#/de');
    expect(stepLabels()).toEqual(['複習 3 題', '聽讀〈L1 · 從哪裡來〉', '說一句']);
    expect(stepDetails()).toEqual(['新的 3 題', '第一次：聽、讀、再聽', '拿那一篇的一句，換成自己的事說出來']);
    expect(stepDone()).toEqual([false, false, false]);
    // 這張卡排在這一頁的最上面。
    expect(document.querySelector('main')?.firstElementChild).toBe(todayCard());
    // 只有一顆主要的按鈕；從這裡開始的，做完、離開回這一頁。
    expect(document.querySelectorAll('.btn.pri')).toHaveLength(1);
    expect(within(todayCard()).getByRole('link', { name: '開始' }).getAttribute('href')).toBe('#/de/round?src=due&path=1&back=lang');
  });

  it('不看週表：今天排到別的語言、或是彈性日，這裡都是完整的三步', async () => {
    const s = services();
    // 週表是空的：首頁今天是彈性日，德文只有第一步。
    const first = await open(s, '#/de');
    expect(stepLabels()).toHaveLength(3);
    first.unmount();
    // 今天排到法文：德文、英文的語言首頁照樣是三步。
    await s.storage.patchSettings({ schedule: { '3': 'fr' } });
    const de = await open(s, '#/de');
    expect(stepLabels()).toEqual(['複習 3 題', '聽讀〈L1 · 從哪裡來〉', '說一句']);
    de.unmount();
    await open(s, '#/en');
    expect(stepLabels()).toEqual(['沒有到期', '聽讀〈這週過得怎麼樣〉', '說一句']);
  });

  it('按鈕跟著進度換；三步都做完寫今天做完了，沒有按鈕', async () => {
    const s = services();
    await reviewed(s, 'de');
    await open(s, '#/de');
    expect(stepDone()).toEqual([true, false, false]);
    expect(stepDetails()[0]).toBe('今天做過一輪了');
    expect(within(todayCard()).getByText('今天算數了。')).toBeTruthy();
    expect(within(todayCard()).getByRole('link', { name: '接著聽今天這一篇' }).getAttribute('href')).toBe('#/de/today?back=lang');

    await seen(s, 'de', 'tx001', [{ day: TODAY, stage: 'first' }]);
    expect((await within(todayCard()).findByRole('link', { name: '接著說一句' })).getAttribute('href')).toBe('#/de/today?back=lang');

    await seen(s, 'de', 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    expect(await within(todayCard()).findByText('今天做完了。')).toBeTruthy();
    expect(stepDone()).toEqual([true, true, true]);
    expect(todayCard().querySelector('a')).toBeNull();
  });

  it('當天另外有一篇要先重述：兩篇的名字都寫，那一列不放小字', async () => {
    const s = services();
    await seen(s, 'de', 'tx001', [
      { day: addDays(TODAY, -8), stage: 'first' },
      { day: addDays(TODAY, -7), stage: 'again' },
    ]);
    await open(s, '#/de');
    expect(stepLabels()[1]).toBe('重述〈L1 · 從哪裡來〉，再聽讀〈L2 · 搭車〉');
    expect(stepDetails()[1]).toBe('');
  });

  it('到期的比一輪出的多：右上角寫實際到期幾題，第一步的小字交代這一輪做幾題', async () => {
    const s = services();
    for (const id of ['n001', 'n002', 'n003', 'n006', 'v001', 'v003', 'c001', 'c013', 'o001', 'o008', 'tm001', 'nm001', 's001']) {
      await s.storage.setItemState(state(id, { due: '2026-12-01' }));
    }
    await open(s, '#/de');
    expect(within(todayCard()).getByText('到期 13')).toBeTruthy();
    expect(stepLabels()[0]).toBe('複習 10 題');
    expect(stepDetails()[0]).toMatch(/^到期 13 題，這一輪做 \d+ 題/);
  });

  it('做過一輪、還有到期的：多一顆次要的「再複習一輪」，不走三步；沒有到期的、或還沒做過，就沒有', async () => {
    const s = services();
    const more = () => within(todayCard()).queryByRole('link', { name: /再複習一輪/ });
    for (const id of ['n001', 'n002', 'n003']) await s.storage.setItemState(state(id, { due: '2026-12-01' }));
    const first = await open(s, '#/de');
    // 還沒做過：「開始」就是它，不用另外一顆。
    expect(more()).toBeNull();
    first.unmount();

    await reviewed(s, 'de');
    await open(s, '#/de');
    expect(more()?.textContent).toBe('到期的還有 3 題，再複習一輪');
    expect(more()?.getAttribute('href')).toBe('#/de/round?src=due');
    // 次要的：主要的按鈕還是只有一顆（接著聽今天這一篇）。
    expect(more()?.classList.contains('pri')).toBe(false);
    expect(Array.from(todayCard().querySelectorAll('.btn.pri')).map((b) => b.textContent?.trim())).toEqual(['接著聽今天這一篇']);

    // 到期的都做掉了：那一顆就不見了。
    for (const id of ['n001', 'n002', 'n003']) await s.storage.setItemState(state(id, { due: addDays(TODAY, 3) }));
    await waitFor(() => expect(more()).toBeNull());
  });

  it('三步下面固定是兩格（一行狀態字、一格按鈕）：做到哪裡都在，換的只是裡面的東西', async () => {
    const s = services();
    const slots = () => [todayCard().querySelectorAll('.path-status').length, todayCard().querySelectorAll('.path-slot').length];
    const status = () => todayCard().querySelector('.path-status') as HTMLElement;
    await open(s, '#/de');
    expect(slots()).toEqual([1, 1]);
    // 沒有話要說的時候那一行空著，位置照留；讀螢幕的人不會聽到一個空的東西。
    expect(status().textContent?.trim()).toBe('');
    expect(status().getAttribute('aria-hidden')).toBe('true');

    await reviewed(s, 'de');
    await waitFor(() => expect(status().textContent).toBe('今天算數了。'));
    expect(status().getAttribute('aria-hidden')).toBeNull();
    expect(slots()).toEqual([1, 1]);

    await seen(s, 'de', 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    await waitFor(() => expect(todayCard().querySelector('.path-slot .path-done')?.textContent).toBe('今天做完了。'));
    expect(status().textContent?.trim()).toBe('');
    expect(slots()).toEqual([1, 1]);
  });

  it('文章載不到：這一頁照樣開得起來，三步只剩第一步', async () => {
    const real = threeContent();
    const broken: ContentService = {
      load: (lang) => real.load(lang),
      loadItems: (lang, type) => (type === 'text' ? Promise.reject(new Error('載不到 texts.json')) : real.loadItems(lang, type)),
    };
    await open(services({ overrides: { content: broken } }), '#/de');
    expect(stepLabels()).toEqual(['複習 3 題']);
    expect(screen.queryByText(/載不到/)).toBeNull();
    // 計畫到哪裡只剩題目那一條。
    expect(screen.getByRole('region', { name: '計畫到哪裡' }).querySelectorAll('.meter')).toHaveLength(1);
  });

  it('回到前景就重算：隔天打開不是昨天的三步', async () => {
    const s = services();
    await reviewed(s, 'de');
    await seen(s, 'de', 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    await open(s, '#/de');
    expect(within(todayCard()).getByText('今天做完了。')).toBeTruthy();
    s.clock.advanceDays(1);
    window.dispatchEvent(new Event('pageshow'));
    // 隔天：同一篇的第二次，只聽。
    await waitFor(() => expect(stepLabels()[1]).toBe('只聽〈L1 · 從哪裡來〉'));
    expect(stepDone()).toEqual([false, false, false]);
    expect(within(todayCard()).getByRole('link', { name: '開始' })).toBeTruthy();
  });
});

describe('語言首頁：計畫到哪裡', () => {
  const planCard = () => screen.getByRole('region', { name: '計畫到哪裡' });
  const notes = () => Array.from(planCard().querySelectorAll('.meter-note')).map((el) => el.textContent);

  it('文章走完幾篇、進行中幾篇、還沒開幾篇；題目穩了、正在記、還沒見過', async () => {
    const s = services();
    await seen(s, 'de', 'tx001', [
      { day: addDays(TODAY, -9), stage: 'first' },
      { day: addDays(TODAY, -8), stage: 'again' },
      { day: YESTERDAY, stage: 'retell' },
    ]);
    await seen(s, 'de', 'tx010', [{ day: YESTERDAY, stage: 'first' }]);
    await s.storage.setItemState(state('n001', { reps: 4, due: addDays(TODAY, 20) }));
    await s.storage.setItemState(state('n002', { reps: 1, due: addDays(TODAY, 2) }));
    await s.storage.setItemState(state('n003', { reps: 0, status: 'weak', due: TODAY }));
    await open(s, '#/de');
    // 還沒見過：新題會從那裡來的地方還沒出過的。測試用的德文沒有核心集，所以是週計畫第一段裡還沒練過的 3 題（n006、v001、v003）。
    expect(notes()).toEqual(['走完 1・進行中 1・還沒開 1', '穩了 1・正在記 2・還沒見過 3']);
    expect(Array.from(planCard().querySelectorAll('.meter-head')).map((el) => el.textContent)).toEqual(['文章3 篇', '題目6 題']);
    // 比例條只是幫忙看的，數字都寫成字；不是分數，也沒有連續幾天這類東西。
    expect(planCard().querySelectorAll('.meter-bar[aria-hidden="true"]')).toHaveLength(2);
    expect(document.body.textContent).not.toMatch(/落後|逾期|補|欠|streak|XP|連續 ?\d+ ?天|排行|％|%/i);
  });

  it('法文：還沒見過是核心集裡還沒出過的', async () => {
    await open(services(), '#/fr');
    expect(notes()[0]).toBe('走完 0・進行中 0・還沒開 2');
    expect(notes()[1]).toMatch(/^穩了 0・正在記 0・還沒見過 \d+$/);
    expect(within(planCard()).getByRole('link', { name: '看整個計畫' }).getAttribute('href')).toBe('#/fr/plan');
    // 法文沒有週計畫：不寫新題從哪一段來。
    expect(planCard().textContent).not.toContain('週計畫');
  });
});

describe('計畫頁', () => {
  const textRows = () =>
    Array.from(document.querySelectorAll('.plan-text')).map((row) => ({
      title: row.querySelector('.grow')?.firstChild?.textContent,
      note: row.querySelector('.text-meta')?.textContent,
      dots: row.querySelectorAll('.dots i.on').length,
      mark: row.querySelector('.pill')?.textContent ?? '',
      href: row.getAttribute('href'),
    }));

  it('每個有語言包的語言都有；標題是計畫，返回是那個語言', async () => {
    const s = services();
    for (const [lang, name] of [['de', '德文'], ['fr', '法文'], ['en', '英文']] as const) {
      const view = await open(s, `#/${lang}/plan`);
      expect(screen.getByRole('heading', { name: '計畫' })).toBeTruthy();
      expect(back().textContent).toBe(`‹ ${name}`);
      expect(back().getAttribute('href')).toBe(`#/${lang}`);
      expect(screen.getByRole('region', { name: '文章' })).toBeTruthy();
      expect(screen.getByRole('region', { name: '複習' })).toBeTruthy();
      view.unmount();
    }
  });

  it('文章照走的順序：三個圓點是做了幾次，寫下一次做什麼，標出現在這一篇和下一篇', async () => {
    const s = services();
    await seen(s, 'de', 'tx001', [
      { day: addDays(TODAY, -3), stage: 'first' },
      { day: addDays(TODAY, -2), stage: 'again' },
    ]);
    await seen(s, 'de', 'tx010', [{ day: YESTERDAY, stage: 'first' }]);
    await open(s, '#/de/plan');
    expect(textRows()).toEqual([
      { title: 'L1 · 從哪裡來', note: '下一次：重述，再 4 天', dots: 2, mark: '', href: '#/de/text/tx001?back=plan' },
      // 今天要做、還沒做的那一篇開的是今天的路（在那裡做完才算今天做了）；其他的開文章本身。
      { title: 'L2 · 搭車', note: '今天：只聽', dots: 1, mark: '現在', href: '#/de/today?back=plan' },
      { title: '新一期 ④ · 我的工作', note: '還沒開', dots: 0, mark: '下一篇', href: '#/de/text/tx012?back=plan' },
    ]);
    expect(within(screen.getByRole('region', { name: '文章' })).getByText('走完 0／3 篇')).toBeTruthy();
    // 圓點給讀螢幕的人聽的是一句話。
    expect(document.querySelector('.plan-text .dots')?.getAttribute('aria-label')).toBe('三次做了 2 次');
    // 不預估哪一天學完，後面的文章也不鎖：每一列都是連結。
    expect(document.querySelectorAll('a.plan-text')).toHaveLength(3);
    expect(document.body.textContent).not.toMatch(/預計|還要 ?\d+ ?週|落後|逾期|鎖/);
  });

  it('今天做了的那一篇寫今天做了；先重述的那一篇標今天先做', async () => {
    const s = services();
    await seen(s, 'de', 'tx001', [
      { day: addDays(TODAY, -8), stage: 'first' },
      { day: addDays(TODAY, -7), stage: 'again' },
    ]);
    await open(s, '#/de/plan');
    expect(textRows().map((r) => [r.note, r.mark])).toEqual([
      ['今天先重述', '今天先做'],
      ['今天：聽讀', '現在'],
      ['還沒開', '下一篇'],
    ]);
    await seen(s, 'de', 'tx001', [
      { day: addDays(TODAY, -8), stage: 'first' },
      { day: addDays(TODAY, -7), stage: 'again' },
      { day: TODAY, stage: 'retell' },
    ]);
    await waitFor(() => expect(textRows()[0]?.note).toBe('今天做了。三次都做完了'));
    expect(textRows()[0]?.dots).toBe(3);
    // 做了就不再掛「今天先做」；做了的那一篇開的是文章本身，還沒做的那一篇開今天的路。
    expect(textRows().map((r) => [r.mark, r.href])).toEqual([
      ['', '#/de/text/tx001?back=plan'],
      ['現在', '#/de/today?back=plan'],
      ['下一篇', '#/de/text/tx012?back=plan'],
    ]);
  });

  it('走完的收成一列；自己從文章清單先看過的標出來', async () => {
    const s = services();
    await seen(s, 'de', 'tx001', [
      { day: addDays(TODAY, -20), stage: 'first' },
      { day: addDays(TODAY, -19), stage: 'again' },
      { day: addDays(TODAY, -12), stage: 'retell' },
    ]);
    await seen(s, 'de', 'tx012', [{ day: YESTERDAY, stage: 'free', mode: 'read' }]);
    await open(s, '#/de/plan');
    const section = screen.getByRole('region', { name: '文章' });
    const finished = section.querySelector('details.scopes') as HTMLDetailsElement;
    expect(finished.open).toBe(false);
    expect(finished.querySelector('summary')?.textContent).toBe('走完的1 篇');
    expect(finished.querySelector('.plan-text .grow')?.firstChild?.textContent).toBe('L1 · 從哪裡來');
    expect(within(section).getByText('走完 1／3 篇')).toBeTruthy();
    expect(textRows().find((r) => r.title?.startsWith('新一期'))?.note).toBe('還沒開・自己先看過');
  });

  it('不用開口的語言（法文）：第三次叫重聽', async () => {
    const s = services();
    await seen(s, 'fr', 'tx001', [
      { day: addDays(TODAY, -3), stage: 'first' },
      { day: addDays(TODAY, -2), stage: 'again' },
    ]);
    await open(s, '#/fr/plan');
    expect(textRows()[0]?.note).toBe('下一次：重聽，再 4 天');
    expect(document.querySelector('.plan-progress .view-note')?.textContent).toContain('聽讀、只聽、重聽');
    expect(document.querySelector('details.old-plan')).toBeNull();
  });

  it('複習：今天到期、明天、接下來一週各幾題，今天的是哪幾種練習；穩了、正在記、還沒見過', async () => {
    const s = services();
    await s.storage.setItemState(state('n001', { due: '2026-12-01', reps: 4 }));
    await s.storage.setItemState(state('n002', { due: TODAY }));
    await s.storage.setItemState(state('v001', { due: TODAY }));
    await s.storage.setItemState(state('c001', { due: addDays(TODAY, 1) }));
    await s.storage.setItemState(state('o001', { due: addDays(TODAY, 4) }));
    await s.storage.setItemState(state('s001', { due: addDays(TODAY, 40), reps: 5 }));
    await open(s, '#/de/plan');
    const review = screen.getByRole('region', { name: '複習' });
    const rows = Array.from(review.querySelectorAll('.list > .list-row:not(.plan-meter)')).map((row) => row.textContent);
    expect(rows).toEqual(['今天到期名詞性別 2、動詞反射 13 題', '明天1 題', '接下來一週1 題']);
    expect(within(review).getByText('練過 6 題')).toBeTruthy();
    // 週計畫第一段裡還沒練過的：n003、n006、v003。
    expect(review.querySelector('.meter-note')?.textContent).toBe('穩了 2・正在記 4・還沒見過 3');
    // 實際的題數，不和一輪的上限相減，也不寫逾期幾天。
    expect(review.textContent).not.toMatch(/逾期|落後|補|欠/);
  });

  it('原本的週計畫收在最下面，平常是收著的一列；展開過之後，離開再回來還是展開的', async () => {
    const s = services();
    const view = await open(s, '#/de/plan');
    const old = () => document.querySelector('details.old-plan') as HTMLDetailsElement;
    expect(old().open).toBe(false);
    expect(old().querySelector('summary')?.textContent).toBe('原本的週計畫目前：動詞衝刺');
    // 排在最下面；那張打勾清單在裡面。
    expect(document.querySelector('main')?.lastElementChild).toBe(old());
    expect(old().querySelectorAll('details.segment')).toHaveLength(3);
    expect(within(screen.getByRole('region', { name: '複習' })).getByText('核心集之外的新題，從下面週計畫「動詞衝刺」這一段來。')).toBeTruthy();

    old().open = true;
    fireEvent(old(), new Event('toggle'));
    view.unmount();
    await open(s, '#/de/plan');
    expect(old().open).toBe(true);
    old().open = false;
    fireEvent(old(), new Event('toggle'));
  });

  it('這一頁上面兩塊只讀：開著、點開收著的幾列，什麼都沒寫', async () => {
    const s = services();
    await seen(s, 'de', 'tx001', [{ day: YESTERDAY, stage: 'first' }]);
    await s.storage.setItemState(state('n001', { due: TODAY }));
    const dump = async () => JSON.stringify(await s.storage.exportAll({ appVersion: 'test', now: '2026-12-30T12:00:00.000Z' }));
    const before = await dump();
    await open(s, '#/de/plan');
    for (const details of Array.from(document.querySelectorAll('details'))) {
      details.open = true;
      fireEvent(details, new Event('toggle'));
    }
    expect(await dump()).toBe(before);
    expect(await s.storage.listAttempts({ lang: 'de' })).toEqual([]);
    const old = document.querySelector('details.old-plan') as HTMLDetailsElement;
    old.open = false;
    fireEvent(old, new Event('toggle'));
  });
});

describe('從哪裡進去就回哪裡', () => {
  /** 沒有週計畫、也沒有到期的德文：複習一輪是空的，直接看到往下走的按鈕。 */
  const noDue = () => services({ overrides: { content: deContent(dePack(undefined, null)) } });
  const buttons = () => Array.from(document.querySelectorAll('.page .btn')).map((b) => [b.textContent?.trim(), b.getAttribute('href'), b.classList.contains('pri')]);

  it('從語言首頁開始的複習：不看週表，主要的按鈕是接第二步；離開和今天先到這裡都回語言首頁', async () => {
    // 週表是空的（彈性日）。
    await open(noDue(), '#/de/round?src=due&path=1&back=lang');
    expect(back().textContent).toBe('‹ 德文');
    expect(back().getAttribute('href')).toBe('#/de');
    expect(buttons()).toEqual([
      ['接著聽今天這一篇', '#/de/today?back=lang', true],
      ['今天先到這裡', '#/de', false],
    ]);
  });

  it('從首頁今天那張卡開始的照舊：彈性日主要的按鈕是今天先到這裡，回首頁', async () => {
    await open(noDue(), '#/de/round?src=due&path=1');
    expect(back().textContent).toBe('‹ 首頁');
    expect(back().getAttribute('href')).toBe('#/');
    expect(buttons()).toEqual([
      ['今天先到這裡', '#/', true],
      ['接著聽一篇', '#/de/today', false],
    ]);
  });

  it('做到一半的「離開」：從語言首頁開始的回語言首頁', async () => {
    await open(services(), '#/de/round?src=due&path=1&back=lang');
    const leave = await screen.findByRole('link', { name: '離開這一輪' });
    expect(leave.getAttribute('href')).toBe('#/de');
    // from 不是範圍條件：出的還是今天的複習。
    expect(document.querySelector('.round-label')?.textContent).toBe('今天的複習');
  });

  it('聽讀今天這一篇：從語言首頁進來的，返回是那個語言；做完那一顆也回那個語言', async () => {
    const s = services();
    const reading = await open(s, '#/de/today?back=lang');
    expect(back().textContent).toBe('‹ 德文');
    expect(back().getAttribute('href')).toBe('#/de');
    reading.unmount();

    await reviewed(s, 'de');
    await seen(s, 'de', 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    await open(s, '#/de/today?back=lang');
    expect(await screen.findByRole('heading', { name: '今天做完了' })).toBeTruthy();
    expect(buttons()).toEqual([['回德文', '#/de', true]]);
  });

  it('聽讀做完、複習還沒做：去做複習的那一顆帶著從哪裡來', async () => {
    const s = services();
    await seen(s, 'de', 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    const fromLang = await open(s, '#/de/today?back=lang');
    expect((await screen.findByRole('link', { name: '做今天的複習' })).getAttribute('href')).toBe('#/de/round?src=due&path=1&back=lang');
    fromLang.unmount();
    await open(s, '#/de/today');
    expect((await screen.findByRole('link', { name: '做今天的複習' })).getAttribute('href')).toBe('#/de/round?src=due&path=1');
    expect(back().textContent).toBe('‹ 首頁');
  });

  it('從計畫頁打開的文章：返回是計畫頁，換模式也帶著；從文章清單打開的照舊回清單', async () => {
    const s = services();
    const fromPlan = await open(s, '#/de/text/tx001?back=plan');
    expect(back().textContent).toBe('‹ 計畫');
    expect(back().getAttribute('href')).toBe('#/de/plan');
    expect(screen.getByRole('link', { name: '聽' }).getAttribute('href')).toBe('#/de/text/tx001?mode=listen&back=plan');
    expect(screen.getByRole('link', { name: '讀' }).getAttribute('href')).toBe('#/de/text/tx001?back=plan');
    fromPlan.unmount();

    await open(s, '#/de/text/tx001');
    expect(back().textContent).toBe('‹ 文章');
    expect(back().getAttribute('href')).toBe('#/de/texts');
    expect(screen.getByRole('link', { name: '聽' }).getAttribute('href')).toBe('#/de/text/tx001?mode=listen');
  });

  it('從計畫頁點「現在」那一篇：開的是今天的路，返回和做完都回計畫頁', async () => {
    const s = services();
    const reading = await open(s, '#/de/today?back=plan');
    expect(await screen.findByRole('heading', { name: 'L1 · 從哪裡來' })).toBeTruthy();
    expect(back().textContent).toBe('‹ 計畫');
    expect(back().getAttribute('href')).toBe('#/de/plan');
    reading.unmount();

    await seen(s, 'de', 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    await open(s, '#/de/today?back=plan');
    // 複習還沒做：去做複習的那一顆也帶著，做完一樣回計畫頁。
    expect((await screen.findByRole('link', { name: '做今天的複習' })).getAttribute('href')).toBe('#/de/round?src=due&path=1&back=plan');
  });

  it('從計畫頁的清單點「去練」：那一輪離開、做完都回計畫頁；沒帶的照舊回語言首頁', async () => {
    const s = services();
    const fromPlan = await open(s, '#/de/round?drill=de.noun&back=plan');
    expect((await screen.findByRole('link', { name: '離開這一輪' })).getAttribute('href')).toBe('#/de/plan');
    // back 不是範圍條件：出的還是名詞。
    expect(document.querySelector('.round-label')?.textContent).toBe('名詞性別');
    fromPlan.unmount();
    const empty = await open(s, '#/de/round?drill=de.noun&theme=nothing&back=plan');
    expect(screen.getByText('這個範圍裡沒有可以出的題目。')).toBeTruthy();
    expect(buttons()).toEqual([['回計畫', '#/de/plan', false]]);
    expect(back().textContent).toBe('‹ 計畫');
    empty.unmount();

    await open(s, '#/de/round?drill=de.noun&theme=nothing');
    expect(buttons()).toEqual([['回德文', '#/de', false]]);
    expect(back().textContent).toBe('‹ 德文');
  });

  it('從計畫頁的清單點「去看」：文法卡、句子庫、錯誤模式的返回是計畫頁，換篩選也帶著；沒帶的照舊', async () => {
    const s = services();
    const grammar = await open(s, '#/de/grammar?ids=g09&back=plan');
    expect(back().textContent).toBe('‹ 計畫');
    expect(back().getAttribute('href')).toBe('#/de/plan');
    grammar.unmount();
    const family = await open(s, '#/de/grammar?back=plan');
    const chips = Array.from(document.querySelectorAll('.chips a')).map((a) => a.getAttribute('href'));
    expect(chips.length).toBeGreaterThan(1);
    expect(chips.every((href) => href?.endsWith('back=plan'))).toBe(true);
    family.unmount();
    const sentences = await open(s, '#/de/sentences?back=plan');
    expect(back().getAttribute('href')).toBe('#/de/plan');
    expect(Array.from(document.querySelectorAll('.chips a')).every((a) => a.getAttribute('href')?.endsWith('back=plan'))).toBe(true);
    sentences.unmount();
    const errors = await open(s, '#/de/errors?back=plan');
    expect(back().textContent).toBe('‹ 計畫');
    errors.unmount();

    await open(s, '#/de/grammar');
    expect(back().textContent).toBe('‹ 德文');
    expect(back().getAttribute('href')).toBe('#/de');
    expect(Array.from(document.querySelectorAll('.chips a')).some((a) => a.getAttribute('href')?.includes('back='))).toBe(false);
  });

  it('自己從計畫頁打開一篇來讀，不影響今天的路排到哪一篇', async () => {
    const s = services();
    const text = await open(s, '#/de/text/tx012?back=plan');
    fireEvent.click(await screen.findByRole('button', { name: '讀完了' }));
    await waitFor(async () => expect((await s.storage.getPackState('de', 'text', 'tx012'))?.value).toBeTruthy());
    text.unmount();
    await open(s, '#/de');
    expect(stepLabels()[1]).toBe('聽讀〈L1 · 從哪裡來〉');
  });
});
