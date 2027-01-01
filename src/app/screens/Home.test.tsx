import { act, fireEvent, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attempt, state } from '../../storage/contract';
import { deContent } from '../../test/de-pack';
import { bothContent } from '../../test/fr-pack';
import type { ContentService, LoadedPack } from '../services/content';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { Home } from './Home';

// 首頁：今天是哪個語言、一顆按鈕、三步做到哪；這週；語言（只列週表排到的，其他的收起來）；週表。
// 固定的時鐘是 2026-12-30，週三。德文的內容是七個練習都在的測試語言包（有三篇文章）；法文是另一小包。

const TODAY = '2026-12-30';

function services(): TestServices {
  return makeServices({ overrides: { content: bothContent() } });
}

/** 畫出首頁，等到今天那一塊的三步也算好（內容載入完）。 */
async function shown(s: TestServices) {
  renderWith(s, <Home />);
  await screen.findByRole('heading', { name: /^今天：/ });
  await waitFor(() => expect(document.querySelector('.today-pending')).toBeNull());
}

/** 回到前景：手機把站從背景叫回來時，瀏覽器會發的事件。 */
function comeBack(): void {
  act(() => {
    window.dispatchEvent(new Event('pageshow'));
  });
}

/** 內容要等測試放行才載入的假服務：模擬網路很慢，或載不到。 */
function slowContent() {
  const real = deContent();
  let open!: () => void;
  let fail!: (error: Error) => void;
  const gate = new Promise<void>((resolve, reject) => {
    open = resolve;
    fail = reject;
  });
  gate.catch(() => undefined);
  const content: ContentService = {
    load: async (lang): Promise<LoadedPack> => {
      await gate;
      return real.load(lang);
    },
    loadItems: async (lang, type) => {
      await gate;
      return real.loadItems(lang, type);
    },
  };
  return { content, open, fail };
}

const steps = () => Array.from(document.querySelectorAll('.steps .step')).map((li) => `${li.textContent ?? ''}`.replace(/\s+/g, ' ').trim());
const doneSteps = () => Array.from(document.querySelectorAll('.steps .step')).map((li) => li.classList.contains('done'));

/** 今天已經做完一輪今天的複習。 */
async function reviewed(s: TestServices) {
  await s.storage.saveRound({
    id: 'r-today',
    lang: 'de',
    at: `${TODAY}T08:00:00.000Z`,
    day: TODAY,
    source: 'due',
    scopeLabel: '今天的複習',
    drills: ['de.noun'],
    total: 3,
    correct: 3,
    itemIds: ['n001', 'n002', 'n003'],
  });
}

async function seen(s: TestServices, id: string, entries: unknown[]) {
  await s.storage.setPackState({ lang: 'de', kind: 'text', id, value: { seen: entries }, updatedAt: `${TODAY}T08:30:00.000Z` });
}

describe('首頁：今天', () => {
  it('週表還沒設定：今天是彈性日，只有第一步；一顆「開始」進今天的複習', async () => {
    const s = services();
    await shown(s);
    expect(screen.getByRole('heading', { name: '今天：德文' })).toBeTruthy();
    expect(screen.getByText('彈性日')).toBeTruthy();
    // 沒有任何紀錄：週計畫第一段裡 3 題新的。
    expect(steps()).toEqual(['① 複習 3 題（還沒做）']);
    expect(screen.getByRole('link', { name: '開始' }).getAttribute('href')).toBe('#/de/round?src=due&path=1');
    expect(screen.getByText(/週表還是空的/)).toBeTruthy();
  });

  it('週表排到德文的日子：三步', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await shown(s);
    expect(screen.queryByText('彈性日')).toBeNull();
    expect(steps()).toEqual(['① 複習 3 題（還沒做）', '② 聽讀一篇（還沒做）', '③ 說一句（還沒做）']);
    expect(screen.queryByText(/週表還是空的/)).toBeNull();
  });

  it('首頁不寫累計的到期數：10 題以上寫 10，不到 10 題寫實際的數字', async () => {
    const s = services();
    for (const id of ['n001', 'n002', 'n003', 'n006']) await s.storage.setItemState(state(id, { due: '2026-12-01' }));
    await shown(s);
    // 4 題到期，加上週計畫第一段裡還沒練過的 2 題（兩個核心動詞）。
    expect(steps()[0]).toContain('複習 6 題');
    for (const id of ['v001', 'v003', 'c001', 'c013', 'o001', 'o008', 'tm001', 'nm001', 's001']) {
      await s.storage.setItemState(state(id, { due: '2026-12-01' }));
    }
    await waitFor(() => expect(steps()[0]).toContain('複習 10 題'));
    expect(document.body.textContent).not.toMatch(/到期 ?\d|13 題/);
  });

  it('只做第一步也算一天：寫今天算數了，按鈕變成接第二步', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await reviewed(s);
    await shown(s);
    expect(doneSteps()).toEqual([true, false, false]);
    expect(screen.getByText('今天算數了。')).toBeTruthy();
    expect(screen.queryByRole('link', { name: '開始' })).toBeNull();
    expect(screen.getByRole('link', { name: '接著聽今天這一篇' }).getAttribute('href')).toBe('#/de/today');
  });

  it('聽讀完了：按鈕變成接著說一句；三步都做完就沒有按鈕', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await reviewed(s);
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first' }]);
    await shown(s);
    expect(doneSteps()).toEqual([true, true, false]);
    expect(screen.getByRole('link', { name: '接著說一句' }).getAttribute('href')).toBe('#/de/today');

    await seen(s, 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    await waitFor(() => expect(doneSteps()).toEqual([true, true, true]));
    expect(screen.getByText('今天做完了。')).toBeTruthy();
    expect(document.querySelector('.today .btn')).toBeNull();
  });

  it('彈性日做完複習就是做完了', async () => {
    const s = services();
    await reviewed(s);
    await shown(s);
    expect(doneSteps()).toEqual([true]);
    expect(screen.getByText('今天做完了。')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /開始|接著/ })).toBeNull();
  });

  it('今天沒有題可出：第一步直接算做完，寫明原因', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    // 週計畫第一段的題都練過、都還沒到期。
    for (const id of ['n001', 'n002', 'n003', 'n006', 'v001', 'v003']) await s.storage.setItemState(state(id));
    await shown(s);
    expect(steps()[0]).toBe('① 今天沒有到期的題（做完了）');
    expect(screen.getByRole('link', { name: '接著聽今天這一篇' })).toBeTruthy();
  });

  it('自己寫的那一句顯示在按鈕下面；沒寫就沒有', async () => {
    const s = services();
    await shown(s);
    expect(document.querySelector('.anchor')).toBeNull();
    await s.storage.patchSettings({ anchor: '每天早上那杯咖啡之後做三步' });
    expect(await screen.findByText('每天早上那杯咖啡之後做三步')).toBeTruthy();
  });
});

describe('首頁：還沒有語言包的語言', () => {
  it('今天排到英文、還沒貼網址：按鈕帶去設定', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'en' } });
    await shown(s);
    expect(screen.getByRole('heading', { name: '今天：英文' })).toBeTruthy();
    expect(document.querySelector('.steps')).toBeNull();
    expect(screen.getByRole('link', { name: '到設定貼上舊頁面的網址' }).getAttribute('href')).toBe('#/settings');
  });

  it('貼了網址：開舊頁面（開新分頁）；按過之後可以記成今天碰過', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'en' }, oldPages: { en: 'https://example.com/english' } });
    await shown(s);
    const open = screen.getByRole('link', { name: '開舊頁面' });
    expect(open.getAttribute('href')).toBe('https://example.com/english');
    expect(open.getAttribute('target')).toBe('_blank');
    expect(open.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.queryByRole('button', { name: '記成今天碰過' })).toBeNull();

    fireEvent.click(open);
    fireEvent.click(await screen.findByRole('button', { name: '記成今天碰過' }));
    expect(await screen.findByText('今天碰過了。')).toBeTruthy();
    expect(await s.storage.listTouches('en')).toMatchObject([{ lang: 'en', day: TODAY, how: 'tick' }]);
    expect(screen.queryByRole('button', { name: '記成今天碰過' })).toBeNull();
  });

  it('不是 https 的網址當成沒貼', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'es' }, oldPages: { es: 'javascript:alert(1)' } });
    await shown(s);
    expect(screen.queryByRole('link', { name: '開舊頁面' })).toBeNull();
    expect(screen.getByRole('link', { name: '到設定貼上舊頁面的網址' })).toBeTruthy();
  });
});

// 日文還沒有語言包，但站裡放了一頁獨立的靜態頁「行前八天」（docs/ARCHITECTURE.md 第 19 節）。
describe('首頁：站裡有一頁可以開的語言（日文的行前八天）', () => {
  const TRIP = `${import.meta.env.BASE_URL}trip/ja/index.html`;
  const todayCard = () => document.querySelector('.today') as HTMLElement;

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('今天排到日文：一顆「開行前八天」，在同一個視窗開站裡的那一頁', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'ja' } });
    await shown(s);
    expect(screen.getByRole('heading', { name: '今天：日文' })).toBeTruthy();
    const open = screen.getByRole('link', { name: '開行前八天' });
    expect(open.getAttribute('href')).toBe(TRIP);
    // 同一個視窗：加到主畫面的 app 裡開新視窗，會跳到瀏覽器那一份儲存和快取。
    expect(open.hasAttribute('target')).toBe(false);
    expect(open.hasAttribute('rel')).toBe(false);
    // 標的是「行前八天」，不是「舊頁面」；說明那一句跟著改。
    expect(Array.from(todayCard().querySelectorAll('.pill')).map((pill) => pill.textContent)).toEqual(['行前八天']);
    expect(todayCard().querySelector('p.muted')?.textContent).toBe('先練「行前八天」。練完回來，可以記成今天碰過。');
    expect(todayCard().textContent).not.toContain('舊頁面');
    // 沒有三步，也還是只有一顆主要的按鈕；這張卡上唯一的連結就是它。
    expect(document.querySelector('.steps')).toBeNull();
    expect(todayCard().querySelectorAll('.btn.pri')).toHaveLength(1);
    expect(document.querySelectorAll('.btn.pri')).toHaveLength(1);
    expect(Array.from(todayCard().querySelectorAll('a')).map((a) => a.textContent)).toEqual(['開行前八天']);
  });

  it('還沒按過「開」就看得到「記成今天碰過」；記了之後這週和日文那一列跟著更新', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'ja' } });
    await shown(s);
    const cells = () => Array.from(document.querySelectorAll('.week-cell')).map((cell) => cell.classList.contains('on'));
    // 用名字找那一列：週表排到的語言列在前面，其他的收在後面，所以不是固定第幾個。
    const jaRow = () =>
      Array.from(document.querySelectorAll('.lang-row'))
        .find((row) => row.querySelector('.lang-link')?.textContent?.includes('日文'))
        ?.querySelector('.muted')?.textContent;
    expect(cells()).toEqual([false, false, false, false, false, false, false]);
    expect(jaRow()).toBe('還沒有紀錄');

    // 回站之後畫面是重新載入的，所以不能等「按過才出現」。
    fireEvent.click(screen.getByRole('button', { name: '記成今天碰過' }));
    expect(await screen.findByText('今天碰過了。')).toBeTruthy();
    expect(await s.storage.listTouches('ja')).toMatchObject([{ lang: 'ja', day: TODAY, how: 'tick' }]);
    expect(screen.queryByRole('button', { name: '記成今天碰過' })).toBeNull();
    await waitFor(() => expect(cells()).toEqual([false, false, true, false, false, false, false]));
    expect(jaRow()).toBe('今天碰過');
    // 按鈕還在：碰過了也可以再開。
    expect(screen.getByRole('link', { name: '開行前八天' }).getAttribute('href')).toBe(TRIP);
  });

  it('今天已經記過：重新載入之後寫「今天碰過了」，不再給那一顆', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'ja' } });
    await s.storage.touch({ lang: 'ja', day: TODAY, how: 'tick', at: `${TODAY}T08:00:00.000Z` });
    await shown(s);
    expect(screen.getByText('今天碰過了。')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '記成今天碰過' })).toBeNull();
    expect(screen.getByRole('link', { name: '開行前八天' })).toBeTruthy();
  });

  it('網址跟著站的根走，不寫死', async () => {
    vi.stubEnv('BASE_URL', '/LanguageLearning/');
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'ja' } });
    await shown(s);
    expect(screen.getByRole('link', { name: '開行前八天' }).getAttribute('href')).toBe('/LanguageLearning/trip/ja/index.html');
    expect(screen.getByRole('link', { name: '日文，開行前八天' }).getAttribute('href')).toBe('/LanguageLearning/trip/ja/index.html');
  });

  it('站內的頁面優先於貼過的舊頁面網址；貼過的網址留著不刪', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'ja' }, oldPages: { ja: 'https://example.com/ja' } });
    await shown(s);
    expect(screen.getByRole('link', { name: '開行前八天' }).getAttribute('href')).toBe(TRIP);
    expect(screen.getByRole('link', { name: '日文，開行前八天' }).getAttribute('href')).toBe(TRIP);
    expect(document.querySelector('a[href="https://example.com/ja"]')).toBeNull();
    expect((await s.storage.getSettings()).oldPages).toEqual({ ja: 'https://example.com/ja' });
  });

  it('排到德文的日子：今天那張卡和原本一樣，日文那一列也在同一個視窗開那一頁', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await shown(s);
    expect(screen.getByRole('heading', { name: '今天：德文' })).toBeTruthy();
    expect(steps()).toEqual(['① 複習 3 題（還沒做）', '② 聽讀一篇（還沒做）', '③ 說一句（還沒做）']);
    expect(screen.getByRole('link', { name: '開始' }).getAttribute('href')).toBe('#/de/round?src=due&path=1');
    expect(todayCard().querySelector('.pill')).toBeNull();
    expect(todayCard().textContent).not.toContain('行前八天');
    expect(todayCard().querySelectorAll('.btn')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: '記成今天碰過' })).toBeNull();

    const row = screen.getByRole('link', { name: '日文，開行前八天' });
    expect(row.getAttribute('href')).toBe(TRIP);
    expect(row.hasAttribute('target')).toBe(false);
    expect(row.querySelector('.pill')?.textContent).toBe('行前八天');
  });
});

describe('首頁：這週與語言', () => {
  it('五個語言各一列：有語言包的連到語言首頁，日文開站裡的行前八天，英文和西文標舊頁面；不顯示它們的統計', async () => {
    const s = services();
    await s.storage.patchSettings({ oldPages: { es: 'https://example.com/es' } });
    await shown(s);
    const rows = Array.from(document.querySelectorAll('.lang-row'));
    expect(rows.map((row) => row.querySelector('.lang-link')?.textContent?.replace(/›/, '').trim())).toEqual(['德文', '法文', '英文舊頁面', '日文行前八天', '西文舊頁面']);
    const links = rows.map((row) => row.querySelector('.lang-link'));
    expect(links.map((link) => link?.getAttribute('href'))).toEqual(['#/de', '#/fr', '#/settings', `${import.meta.env.BASE_URL}trip/ja/index.html`, 'https://example.com/es']);
    // 貼的舊頁面是別的站，照舊開新分頁；站裡的頁面留在同一個視窗。
    expect(links.map((link) => link?.getAttribute('target'))).toEqual([null, null, null, null, '_blank']);
    expect(links[4]?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(rows.every((row) => (row.textContent ?? '').includes('還沒有紀錄'))).toBe(true);
    expect(document.body.textContent).not.toMatch(/尚未|還沒有語言包/);
  });

  it('幾天沒碰：取最後一次作答或今天碰過；按「今天碰過」就記一筆', async () => {
    const s = services();
    await s.storage.recordAnswer({ attempt: attempt('a1', { day: '2026-12-27', at: '2026-12-27T09:00:00.000Z' }), state: state('n001') });
    await s.storage.touch({ lang: 'ja', day: '2026-12-29', how: 'tick', at: '2026-12-29T20:00:00.000Z' });
    await shown(s);
    const text = () => Array.from(document.querySelectorAll('.lang-row')).map((row) => row.querySelector('.muted')?.textContent);
    expect(text()).toEqual(['3 天沒碰', '還沒有紀錄', '還沒有紀錄', '1 天沒碰', '還沒有紀錄']);

    fireEvent.click(screen.getByRole('button', { name: '西文：今天碰過' }));
    await waitFor(() => expect(text()).toEqual(['3 天沒碰', '還沒有紀錄', '還沒有紀錄', '1 天沒碰', '今天碰過']));
    expect(screen.queryByRole('button', { name: '西文：今天碰過' })).toBeNull();
    expect(await s.storage.listTouches('es')).toMatchObject([{ day: TODAY, how: 'tick' }]);
  });

  it('這週的七格：有作答、讀聽紀錄或今天碰過的那天標起來', async () => {
    const s = services();
    // 2026-12-28 是週一。上週日（12-27）不在這一週裡。
    await s.storage.recordAnswer({ attempt: attempt('a0', { day: '2026-12-27', at: '2026-12-27T09:00:00.000Z' }), state: state('n001') });
    await s.storage.recordAnswer({ attempt: attempt('a1', { day: '2026-12-28', at: '2026-12-28T09:00:00.000Z' }), state: state('n002') });
    await s.storage.touch({ lang: 'en', day: '2026-12-29', how: 'tick', at: '2026-12-29T20:00:00.000Z' });
    await seen(s, 'tx001', [{ day: TODAY, stage: 'free', mode: 'read' }]);
    await shown(s);
    const cells = Array.from(document.querySelectorAll('.week-cell'));
    expect(cells.map((cell) => cell.classList.contains('on'))).toEqual([true, true, true, false, false, false, false]);
    expect(cells.map((cell) => cell.classList.contains('today'))).toEqual([false, false, true, false, false, false, false]);
    expect(screen.getByText('這週碰了 3 天 · 聽讀 1 篇 · 弱變會 0 個')).toBeTruthy();
  });

  it('弱變會幾個：只數這週從弱變成會的', async () => {
    const s = services();
    await s.storage.setItemState(state('n001', { status: 'known', statusFrom: 'weak', statusSince: '2026-12-29' }));
    await s.storage.setItemState(state('n002', { status: 'known', statusFrom: 'weak', statusSince: '2026-12-20' }));
    await s.storage.setItemState(state('n003', { status: 'known', statusFrom: 'new', statusSince: '2026-12-29' }));
    await shown(s);
    expect(screen.getByText(/弱變會 1 個/)).toBeTruthy();
  });
});

describe('首頁：週表', () => {
  it('一開始七格都是彈性；點一格換成下一個，存進設定，今天跟著變', async () => {
    const s = services();
    await shown(s);
    const cellText = () => Array.from(document.querySelectorAll('.schedule-cell')).map((cell) => cell.textContent);
    expect(cellText()).toEqual(['一彈性', '二彈性', '三彈性', '四彈性', '五彈性', '六彈性', '日彈性']);

    fireEvent.click(screen.getByRole('button', { name: '週三：彈性。點一下換成德文' }));
    await waitFor(() => expect(cellText()[2]).toBe('三德文'));
    expect((await s.storage.getSettings()).schedule).toEqual({ '3': 'de' });
    // 今天（週三）變成德文的日子：三步都出來了。
    await waitFor(() => expect(steps()).toHaveLength(3));
    expect(screen.queryByText(/週表還是空的/)).toBeNull();

    // 德文的下一個是法文（有語言包的在前），再下一個是英文（還在舊頁面）。
    fireEvent.click(screen.getByRole('button', { name: '週三：德文。點一下換成法文' }));
    expect(await screen.findByRole('heading', { name: '今天：法文' })).toBeTruthy();
    expect((await s.storage.getSettings()).schedule).toEqual({ '3': 'fr' });
    fireEvent.click(await screen.findByRole('button', { name: '週三：法文。點一下換成英文' }));
    expect(await screen.findByRole('heading', { name: '今天：英文' })).toBeTruthy();
    expect((await s.storage.getSettings()).schedule).toEqual({ '3': 'en' });
  });

  it('今天那一格有標記', async () => {
    const s = services();
    await shown(s);
    const today = Array.from(document.querySelectorAll('.schedule-cell')).map((cell) => cell.classList.contains('today'));
    expect(today).toEqual([false, false, true, false, false, false, false]);
  });
});

describe('首頁：不放的東西', () => {
  it('沒有練習的目錄、分數、連續天數；介面不出現那幾個字', async () => {
    const s = services();
    await s.storage.setItemState(state('n001', { due: '2026-11-01', status: 'weak', reps: 0 }));
    await shown(s);
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/落後|逾期|補|欠|streak|XP|連續 ?\d+ ?天|排行/i);
    expect(text).not.toMatch(/名詞性別|動詞反射|格填空/);
    expect(document.querySelector('progress, meter, [role="timer"]')).toBeNull();
  });
});

describe('首頁：隔天打開', () => {
  it('回到前景就重算今天：昨天做完的畫面不會留到今天', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de', '4': 'de' } });
    await reviewed(s);
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    await shown(s);
    expect(screen.getByText('今天做完了。')).toBeTruthy();
    expect(screen.queryByRole('link', { name: '開始' })).toBeNull();

    // 站整晚留在記憶體裡，隔天早上從背景叫回來。沒有任何寫入，畫面也沒有重新載入。
    s.clock.advanceDays(1);
    comeBack();
    expect(await screen.findByRole('link', { name: '開始' })).toBeTruthy();
    expect(screen.queryByText('今天做完了。')).toBeNull();
    await waitFor(() => expect(doneSteps()).toEqual([false, false, false]));
    // 這週的格子和週表上「今天」的記號也跟著換到週四。
    const todayCells = (selector: string) => Array.from(document.querySelectorAll(selector)).map((cell) => cell.classList.contains('today'));
    expect(todayCells('.week-cell')).toEqual([false, false, false, true, false, false, false]);
    expect(todayCells('.schedule-cell')).toEqual([false, false, false, true, false, false, false]);
    // 昨天碰過，所以是 1 天沒碰。
    expect(document.querySelector('.lang-row .muted')?.textContent).toBe('1 天沒碰');
  });

  it('隔天排的是別的語言：回到前景後今天跟著換', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de', '4': 'ja' } });
    await shown(s);
    expect(screen.getByRole('heading', { name: '今天：德文' })).toBeTruthy();
    s.clock.advanceDays(1);
    comeBack();
    expect(await screen.findByRole('heading', { name: '今天：日文' })).toBeTruthy();
  });

  it('「今天碰過」記在按下去的那一天，就算畫面是昨天留下來的', async () => {
    const s = services();
    await shown(s);
    // 過了半夜，畫面還沒重算（沒有回到前景的事件）。
    s.clock.advanceDays(1);
    fireEvent.click(screen.getByRole('button', { name: '英文：今天碰過' }));
    await waitFor(async () => expect(await s.storage.listTouches('en')).toHaveLength(1));
    expect(await s.storage.listTouches('en')).toMatchObject([{ day: '2026-12-31', how: 'tick' }]);
  });
});

describe('首頁：按鈕不等內容', () => {
  it('內容還沒載入：今天是哪個語言和「開始」先出來；載入後補上三步', async () => {
    const slow = slowContent();
    const s = makeServices({ overrides: { content: slow.content } });
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    renderWith(s, <Home />);
    expect(await screen.findByRole('heading', { name: '今天：德文' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '開始' }).getAttribute('href')).toBe('#/de/round?src=due&path=1');
    expect(document.querySelector('.steps')).toBeNull();
    // 這週、五個語言、週表都不用等內容。
    expect(document.querySelectorAll('.lang-row')).toHaveLength(5);
    expect(document.querySelectorAll('.schedule-cell')).toHaveLength(7);

    slow.open();
    await waitFor(() => expect(steps()).toHaveLength(3));
    expect(screen.getAllByRole('link', { name: '開始' })).toHaveLength(1);
  });

  it('內容還沒載入、今天的複習已經做了：寫今天算數了，按鈕接下一步', async () => {
    const slow = slowContent();
    const s = makeServices({ overrides: { content: slow.content } });
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await reviewed(s);
    renderWith(s, <Home />);
    expect(await screen.findByText('今天算數了。')).toBeTruthy();
    expect(screen.getByRole('link', { name: '接著今天的下一步' }).getAttribute('href')).toBe('#/de/today');
    expect(screen.queryByRole('link', { name: '開始' })).toBeNull();
    slow.open();
    expect(await screen.findByRole('link', { name: '接著聽今天這一篇' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: '接著今天的下一步' })).toBeNull();
  });

  it('彈性日、複習做了、內容還沒載入：就是做完了，沒有按鈕', async () => {
    const slow = slowContent();
    const s = makeServices({ overrides: { content: slow.content } });
    await reviewed(s);
    renderWith(s, <Home />);
    expect(await screen.findByText('今天做完了。')).toBeTruthy();
    expect(document.querySelector('.today .btn')).toBeNull();
  });

  it('內容載不到：說一聲，按鈕和其他兩塊都還在', async () => {
    const slow = slowContent();
    const s = makeServices({ overrides: { content: slow.content } });
    renderWith(s, <Home />);
    await screen.findByRole('heading', { name: '今天：德文' });
    slow.fail(new Error('載不到 content/de/pack.json'));
    expect(await screen.findByText(/內容沒有載入：載不到 content\/de\/pack\.json/)).toBeTruthy();
    expect(screen.getByRole('link', { name: '開始' })).toBeTruthy();
    expect(document.querySelectorAll('.lang-row')).toHaveLength(5);
    expect(document.querySelectorAll('.schedule-cell')).toHaveLength(7);
  });
});

describe('首頁：週表連點', () => {
  it('連點兩格：兩格都換，第二下不會把第一下蓋掉', async () => {
    const s = services();
    await shown(s);
    // 兩下都在畫面更新之前按：按鈕上寫的還是「彈性」。
    fireEvent.click(screen.getByRole('button', { name: /^週二：彈性/ }));
    fireEvent.click(screen.getByRole('button', { name: /^週三：彈性/ }));
    await waitFor(async () => expect((await s.storage.getSettings()).schedule).toEqual({ '2': 'de', '3': 'de' }));
    await waitFor(() => expect(Array.from(document.querySelectorAll('.schedule-cell')).map((c) => c.textContent).slice(1, 3)).toEqual(['二德文', '三德文']));
  });

  it('同一格連點三下：往前走三格', async () => {
    const s = services();
    await shown(s);
    const cell = screen.getByRole('button', { name: /^週五：彈性/ });
    fireEvent.click(cell);
    fireEvent.click(cell);
    fireEvent.click(cell);
    await waitFor(async () => expect((await s.storage.getSettings()).schedule).toEqual({ '5': 'en' }));
  });
});

