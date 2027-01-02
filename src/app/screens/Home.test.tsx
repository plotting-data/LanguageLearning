import { act, fireEvent, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attempt, state } from '../../storage/contract';
import { deContent } from '../../test/de-pack';
import { threeContent } from '../../test/en-pack';
import type { ContentService, LoadedPack } from '../services/content';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { Home } from './Home';

// 首頁：今天是哪個語言、一顆按鈕、三步寫明今天做什麼；語言（一個語言一列，永遠同樣五個，寫它今天的下一步）；
// 這週（同一張也是週表）。
// 固定的時鐘是 2026-12-30，週三。德文的內容是七個練習都在的測試語言包（有三篇文章）；法文、英文各是另一小包。

const TODAY = '2026-12-30';

function services(): TestServices {
  return makeServices({ overrides: { content: threeContent() } });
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

/** 三步每一格：前面的記號（號碼，做完了是勾）、名字、給讀螢幕的人聽的那一句。 */
const steps = () =>
  Array.from(document.querySelectorAll('.steps .step')).map((li) => {
    const [mark, label, heard] = Array.from(li.children).map((el) => el.textContent ?? '');
    return `${mark} ${label}${heard}`;
  });
const doneSteps = () => Array.from(document.querySelectorAll('.steps .step')).map((li) => li.classList.contains('done'));

/** 語言那幾列：永遠五個，順序是德文、法文、英文、日文、西文。 */
const rows = () => Array.from(document.querySelectorAll('.lang-row'));
const rowNames = () => rows().map((row) => row.querySelector('.lang-name')?.firstChild?.textContent ?? '');
/** 名字後面的小字：上次碰是幾天前。 */
const rowSince = () => rows().map((row) => row.querySelector('.lang-since')?.textContent ?? '');
/** 第二行：這個語言今天的下一步；沒有語言包的是它開的是什麼。 */
const rowNext = () => rows().map((row) => row.querySelector('.lang-next')?.textContent ?? '');
/** 右邊的小標籤：開始、接著、做完了、打開。 */
const rowTags = () => rows().map((row) => row.querySelector('.lang-tag')?.textContent ?? '');
/** 今天那張卡。 */
const card = () => document.querySelector('.today') as HTMLElement;
/** 進入修改週表：平常那七格不能按。 */
const editSchedule = () => fireEvent.click(screen.getByRole('button', { name: '改週表' }));
/** 修改週表時那七顆按鈕上的字（星期幾加語言的第一個字）。 */
const scheduleText = () => Array.from(document.querySelectorAll('.schedule-cell')).map((cell) => cell.textContent);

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
    expect(screen.getByText('週表還是空的，按「改週表」設定。')).toBeTruthy();
    // 只有一步：那一格拉成整排（用 class，不用舊手機不認得的 :has()）。
    expect(document.querySelector('.steps')?.classList.contains('one')).toBe(true);
  });

  it('週表排到德文的日子：三步', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await shown(s);
    expect(screen.queryByText('彈性日')).toBeNull();
    // 三步寫明今天實際做什麼：幾題、哪一篇、這一次做什麼。
    expect(steps()).toEqual(['① 複習 3 題（還沒做）', '② 聽讀〈L1 · 從哪裡來〉（還沒做）', '③ 說一句（還沒做）']);
    expect(document.querySelector('.steps')?.classList.contains('one')).toBe(false);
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
    // 做完的那一格，前面的號碼換成勾：不只靠底色分。
    expect(steps()).toEqual(['✓ 複習（做完了）', '② 聽讀〈L1 · 從哪裡來〉（還沒做）', '③ 說一句（還沒做）']);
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
    expect(card().querySelector('a')).toBeNull();
  });

  it('今天沒有題可出：第一步直接算做完，寫明原因', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    // 週計畫第一段的題都練過、都還沒到期。
    for (const id of ['n001', 'n002', 'n003', 'n006', 'v001', 'v003']) await s.storage.setItemState(state(id));
    await shown(s);
    // 一列只有一行：寫短的。
    expect(steps()[0]).toBe('✓ 沒有到期（做完了）');
    expect(screen.getByRole('link', { name: '接著聽今天這一篇' })).toBeTruthy();
    // 第一步算做完，所以照規則寫「今天算數了」。英文（新題要等那一篇聽讀過）不一樣：screens/English.test.tsx。
    expect(screen.getByText('今天算數了。')).toBeTruthy();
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
  it('今天排到西文、還沒貼網址：按鈕帶去設定', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'es' } });
    await shown(s);
    expect(screen.getByRole('heading', { name: '今天：西文' })).toBeTruthy();
    expect(document.querySelector('.steps')).toBeNull();
    expect(screen.getByRole('link', { name: '到設定貼上舊頁面的網址' }).getAttribute('href')).toBe('#/settings');
  });

  it('貼了網址：開舊頁面（開新分頁）；不用先按過「開」就可以記成今天碰過', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'es' }, oldPages: { es: 'https://example.com/spanish' } });
    await shown(s);
    const open = screen.getByRole('link', { name: '開舊頁面' });
    expect(open.getAttribute('href')).toBe('https://example.com/spanish');
    expect(open.getAttribute('target')).toBe('_blank');
    expect(open.getAttribute('rel')).toBe('noopener noreferrer');

    // 舊頁面是另一個分頁：練完回來時站常常是重新載入的，記不得剛剛按過「開」。所以這一顆一直都在。
    fireEvent.click(screen.getByRole('button', { name: '記成今天碰過' }));
    expect(await screen.findByText('今天碰過了。')).toBeTruthy();
    expect(await s.storage.listTouches('es')).toMatchObject([{ lang: 'es', day: TODAY, how: 'tick' }]);
    expect(screen.queryByRole('button', { name: '記成今天碰過' })).toBeNull();
    // 「今天碰過了」那一行和那顆按鈕一樣高（home.css 的 .touched），按了之後下面不會動。
    expect(screen.getByText('今天碰過了。').classList.contains('touched')).toBe(true);
  });

  it('還沒貼網址：也可以記成今天碰過', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'es' } });
    await shown(s);
    fireEvent.click(screen.getByRole('button', { name: '記成今天碰過' }));
    expect(await screen.findByText('今天碰過了。')).toBeTruthy();
    expect(await s.storage.listTouches('es')).toMatchObject([{ lang: 'es', day: TODAY, how: 'tick' }]);
    // 主要的按鈕還是只有一顆。
    expect(document.querySelectorAll('.btn.pri')).toHaveLength(1);
  });

  it('不是 https 的網址當成沒貼', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'es' }, oldPages: { es: 'javascript:alert(1)' } });
    await shown(s);
    expect(screen.queryByRole('link', { name: '開舊頁面' })).toBeNull();
    expect(screen.getByRole('link', { name: '到設定貼上舊頁面的網址' })).toBeTruthy();
  });
});

// 「今天碰過」只在今天那張卡上記（docs/ARCHITECTURE.md 第 14 節第 38 點）。有語言包的語言也要記得到：
// 上課、在對話裡練的那一天沒開站，也算這週碰過的一天。
describe('首頁：有語言包的語言也可以記成今天碰過', () => {
  const TOUCH = '在別的地方練過了？記成今天碰過';
  const todayCard = () => document.querySelector('.today') as HTMLElement;
  const weekOn = () => Array.from(document.querySelectorAll('.week-cell')).map((cell) => cell.classList.contains('on'));

  it('排到德文的日子：「開始」下面有安靜的一行；按了記一筆，換成一樣位置的一行字', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await shown(s);
    const touch = screen.getByRole('button', { name: TOUCH });
    // 不是按鈕的樣子，不搶「開始」：主要的按鈕還是只有一顆，這張卡上長得像按鈕的也只有它。
    expect(touch.classList.contains('btn')).toBe(false);
    expect(touch.classList.contains('touch-line')).toBe(true);
    expect(document.querySelectorAll('.btn.pri')).toHaveLength(1);
    expect(todayCard().querySelectorAll('.btn')).toHaveLength(1);
    // 排在最下面：在「開始」後面。
    expect(todayCard().lastElementChild).toBe(touch);
    expect(weekOn()).toEqual([false, false, false, false, false, false, false]);

    fireEvent.click(touch);
    const done = await screen.findByText('今天碰過了。');
    expect(done.classList.contains('touch-line')).toBe(true);
    expect(todayCard().lastElementChild).toBe(done);
    expect(await s.storage.listTouches('de')).toMatchObject([{ lang: 'de', day: TODAY, how: 'tick' }]);
    expect(screen.queryByRole('button', { name: TOUCH })).toBeNull();
    // 這週那一格和德文那一格跟著更新；三步和「開始」都還在（記一筆不等於做了今天的複習）。
    await waitFor(() => expect(weekOn()).toEqual([false, false, true, false, false, false, false]));
    expect(rowSince()[0]).toBe('今天碰過');
    expect(rows()[0]?.classList.contains('on')).toBe(true);
    expect(doneSteps()).toEqual([false, false, false]);
    expect(screen.getByRole('link', { name: '開始' })).toBeTruthy();
  });

  it('彈性日記的是德文；排到法文的日子記的是法文', async () => {
    const flex = services();
    await shown(flex);
    fireEvent.click(screen.getByRole('button', { name: TOUCH }));
    await waitFor(async () => expect(await flex.storage.listTouches('de')).toHaveLength(1));
    document.body.innerHTML = '';

    const fr = services();
    await fr.storage.patchSettings({ schedule: { '3': 'fr' } });
    await shown(fr);
    expect(screen.getByRole('heading', { name: '今天：法文' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: TOUCH }));
    await waitFor(async () => expect(await fr.storage.listTouches('fr')).toMatchObject([{ lang: 'fr', day: TODAY, how: 'tick' }]));
    expect(await fr.storage.listTouches('de')).toEqual([]);
  });

  it('今天的複習做完了：已經寫「今天算數了」，不再多一行', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await reviewed(s);
    await shown(s);
    expect(screen.getByText('今天算數了。')).toBeTruthy();
    expect(screen.queryByRole('button', { name: TOUCH })).toBeNull();
    expect(screen.queryByText('今天碰過了。')).toBeNull();
    expect(document.querySelector('.touch-line')).toBeNull();
  });

  it('今天練了一點、一輪還沒做完：寫今天碰過了，不用再記', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await s.storage.recordAnswer({ attempt: attempt('a1', { day: TODAY, at: `${TODAY}T09:00:00.000Z` }), state: state('n001') });
    await shown(s);
    expect(screen.getByText('今天碰過了。')).toBeTruthy();
    expect(screen.queryByRole('button', { name: TOUCH })).toBeNull();
    expect(screen.getByRole('link', { name: '開始' })).toBeTruthy();
  });

  it('內容還沒載入也記得到：這一行只靠使用者的資料', async () => {
    const slow = slowContent();
    const s = makeServices({ overrides: { content: slow.content } });
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    renderWith(s, <Home />);
    fireEvent.click(await screen.findByRole('button', { name: TOUCH }));
    expect(await screen.findByText('今天碰過了。')).toBeTruthy();
    expect(await s.storage.listTouches('de')).toHaveLength(1);
  });

  it('自己寫的那一句在「開始」和這一行中間', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' }, anchor: '每天早上那杯咖啡之後做三步' });
    await shown(s);
    const kids = Array.from(todayCard().children);
    const at = (el: Element | null) => kids.indexOf(el as Element);
    const start = screen.getByRole('link', { name: '開始' });
    expect(at(start)).toBeLessThan(at(document.querySelector('.anchor')));
    expect(at(document.querySelector('.anchor'))).toBeLessThan(at(screen.getByRole('button', { name: TOUCH })));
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
    // 日文是第四列。第二行寫的是它開的是什麼；碰過沒有寫在名字後面。
    expect(rowNames()[3]).toBe('日文');
    expect(cells()).toEqual([false, false, false, false, false, false, false]);
    expect(rowNext()[3]).toBe('行前八天');
    expect(rowSince()[3]).toBe('');

    // 回站之後畫面是重新載入的，所以不能等「按過才出現」。
    fireEvent.click(screen.getByRole('button', { name: '記成今天碰過' }));
    expect(await screen.findByText('今天碰過了。')).toBeTruthy();
    expect(await s.storage.listTouches('ja')).toMatchObject([{ lang: 'ja', day: TODAY, how: 'tick' }]);
    expect(screen.queryByRole('button', { name: '記成今天碰過' })).toBeNull();
    await waitFor(() => expect(cells()).toEqual([false, false, true, false, false, false, false]));
    expect(rowSince()[3]).toBe('今天碰過');
    expect(rowNext()[3]).toBe('行前八天');
    expect(rows()[3]?.classList.contains('on')).toBe(true);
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
    expect(rows()[3]?.getAttribute('href')).toBe('/LanguageLearning/trip/ja/index.html');
  });

  it('站內的頁面優先於貼過的舊頁面網址；貼過的網址留著不刪', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'ja' }, oldPages: { ja: 'https://example.com/ja' } });
    await shown(s);
    expect(screen.getByRole('link', { name: '開行前八天' }).getAttribute('href')).toBe(TRIP);
    expect(rows()[3]?.getAttribute('href')).toBe(TRIP);
    expect(document.querySelector('a[href="https://example.com/ja"]')).toBeNull();
    expect((await s.storage.getSettings()).oldPages).toEqual({ ja: 'https://example.com/ja' });
  });

  it('排到德文的日子：今天那張卡還是三步和一顆「開始」，日文那一列也在同一個視窗開那一頁', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await shown(s);
    expect(screen.getByRole('heading', { name: '今天：德文' })).toBeTruthy();
    expect(steps()).toEqual(['① 複習 3 題（還沒做）', '② 聽讀〈L1 · 從哪裡來〉（還沒做）', '③ 說一句（還沒做）']);
    expect(screen.getByRole('link', { name: '開始' }).getAttribute('href')).toBe('#/de/round?src=due&path=1');
    expect(todayCard().querySelector('.pill')).toBeNull();
    expect(todayCard().textContent).not.toContain('行前八天');
    // 按鈕樣子的只有「開始」一顆；「記成今天碰過」在這裡是下面安靜的一行字（見「今天碰過」那一組）。
    expect(todayCard().querySelectorAll('.btn')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: '記成今天碰過' })).toBeNull();

    const row = rows()[3] as Element;
    expect(row.getAttribute('href')).toBe(TRIP);
    expect(row.hasAttribute('target')).toBe(false);
    expect(row.querySelector('.lang-next')?.textContent).toBe('行前八天');
    expect(row.querySelector('.lang-tag')?.textContent).toBe('打開');
  });
});

describe('首頁：這週與語言', () => {
  it('語言一個語言一列，永遠同樣五個、同樣的順序：有語言包的（德文、法文、英文）到語言首頁，日文開站裡的行前八天，西文是舊頁面', async () => {
    const s = services();
    await s.storage.patchSettings({ oldPages: { es: 'https://example.com/es' } });
    await shown(s);
    expect(rowNames()).toEqual(['德文', '法文', '英文', '日文', '西文']);
    // 還沒有任何紀錄：名字後面不寫上次是幾天前。
    expect(rowSince()).toEqual(['', '', '', '', '']);
    expect(rows().map((row) => row.getAttribute('href'))).toEqual(['#/de', '#/fr', '#/en', `${import.meta.env.BASE_URL}trip/ja/index.html`, 'https://example.com/es']);
    // 貼的舊頁面是別的站，照舊開新分頁；站裡的頁面留在同一個視窗。
    expect(rows().map((row) => row.getAttribute('target'))).toEqual([null, null, null, null, '_blank']);
    expect(rows()[4]?.getAttribute('rel')).toBe('noopener noreferrer');
    // 沒有語言包的：第二行寫它開的是什麼。
    expect(rowNext().slice(3)).toEqual(['行前八天', '舊頁面（開新分頁）']);
    expect(document.body.textContent).not.toMatch(/尚未|還沒有語言包/);
    // 排在今天和這週中間。
    const blocks = Array.from(document.querySelectorAll('main > *')).map((el) => el.getAttribute('aria-label'));
    expect(blocks).toEqual(['今天', '語言', '這週']);
  });

  it('每個語言今天都可以做：每一列寫它今天的下一步，不看週表排到誰', async () => {
    const s = services();
    // 週表是空的：今天是彈性日，今天那張卡只有德文的第一步。
    await shown(s);
    expect(steps()).toEqual(['① 複習 3 題（還沒做）']);
    // 語言那幾列照完整的三步算。英文第一天沒有題（新的說法要等那一篇聽讀過），下一步直接是聽讀。
    await waitFor(() => expect(rowNext().slice(0, 3)).toEqual(['下一步：複習 3 題', '下一步：複習 2 題', '下一步：聽讀〈這週過得怎麼樣〉']));
    expect(rowTags()).toEqual(['開始', '開始', '開始', '打開', '']);

    // 排到日文的那一天也一樣：德文、法文、英文那三列沒有變。
    await s.storage.patchSettings({ schedule: { '3': 'ja' } });
    expect(await screen.findByRole('heading', { name: '今天：日文' })).toBeTruthy();
    expect(rowNext().slice(0, 3)).toEqual(['下一步：複習 3 題', '下一步：複習 2 題', '下一步：聽讀〈這週過得怎麼樣〉']);
  });

  it('下一步跟著那個語言做到哪裡換：做過一部分標「接著」，三步都做完寫今天做完了', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await shown(s);
    await waitFor(() => expect(rowNext()[1]).toBe('下一步：複習 2 題'));

    // 法文不是今天排到的語言，照樣可以做：做完一輪複習。
    await s.storage.saveRound({ id: 'r-fr', lang: 'fr', at: `${TODAY}T08:00:00.000Z`, day: TODAY, source: 'due', scopeLabel: '今天的複習', drills: ['fr.listen'], total: 2, correct: 2, itemIds: [] });
    await waitFor(() => expect(rowNext()[1]).toBe('下一步：聽讀〈在咖啡館〉'));
    expect(rowTags()[1]).toBe('接著');

    await s.storage.setPackState({ lang: 'fr', kind: 'text', id: 'tx001', value: { seen: [{ day: TODAY, stage: 'first' }] }, updatedAt: `${TODAY}T08:30:00.000Z` });
    await waitFor(() => expect(rowNext()[1]).toBe('下一步：去看一段'));

    await s.storage.setPackState({ lang: 'fr', kind: 'text', id: 'tx001', value: { seen: [{ day: TODAY, stage: 'first', out: true }] }, updatedAt: `${TODAY}T08:40:00.000Z` });
    await waitFor(() => expect(rowNext()[1]).toBe('今天做完了'));
    expect(rowTags()[1]).toBe('做完了');
    expect(rows()[1]?.querySelector('.lang-tag')?.classList.contains('known')).toBe(true);
    // 別的語言那幾列、今天那張卡都沒有跟著變。
    expect(rowNext()[0]).toBe('下一步：複習 3 題');
    expect(doneSteps()).toEqual([false, false, false]);
  });

  it('語言那幾列也不寫累計的到期數：到期的很多，寫的還是這一輪出幾題', async () => {
    const s = services();
    for (const id of ['n001', 'n002', 'n003', 'n006', 'v001', 'v003', 'c001', 'c013', 'o001', 'o008', 'tm001', 'nm001', 's001']) {
      await s.storage.setItemState(state(id, { due: '2026-12-01' }));
    }
    await shown(s);
    await waitFor(() => expect(rowNext()[0]).toBe('下一步：複習 10 題'));
    expect(document.body.textContent).not.toMatch(/到期 ?\d|13 題/);
  });

  it('改週表的時候，語言那幾列不會變長、變短或換順序', async () => {
    const s = services();
    await shown(s);
    await waitFor(() => expect(rowNext()[2]).not.toBe(''));
    const before = rows().map((row) => row.outerHTML);
    editSchedule();
    // 把一整週一格一格點成日文（每一格點四下）。每一下都等畫面跟著換了才看：
    // 不等的話，看到的是還沒更新的畫面，什麼都驗不到。
    const slotAfter = ['德', '法', '英', '日'];
    for (const [index, day] of ['一', '二', '三', '四', '五', '六', '日'].entries()) {
      for (const slot of slotAfter) {
        fireEvent.click(screen.getByRole('button', { name: new RegExp(`^週${day}：`) }));
        await waitFor(() => expect(scheduleText()[index]).toBe(`${day}${slot}`));
        expect(rows().map((row) => row.outerHTML)).toEqual(before);
      }
    }
    expect(Object.values((await s.storage.getSettings()).schedule)).toEqual(['ja', 'ja', 'ja', 'ja', 'ja', 'ja', 'ja']);
    expect(scheduleText()).toEqual(['一日', '二日', '三日', '四日', '五日', '六日', '日日']);
    expect(rowNames()).toEqual(['德文', '法文', '英文', '日文', '西文']);
    // 沒有收起來的那一組了。
    expect(document.querySelector('.other-langs, details')).toBeNull();
  });

  it('上次碰是幾天前寫在名字後面；今天碰過的那一列塗色；列裡沒有自己的「今天碰過」按鈕', async () => {
    const s = services();
    await s.storage.recordAnswer({ attempt: attempt('a1', { day: '2026-12-27', at: '2026-12-27T09:00:00.000Z' }), state: state('n001') });
    await s.storage.touch({ lang: 'ja', day: '2026-12-29', how: 'tick', at: '2026-12-29T20:00:00.000Z' });
    await shown(s);
    expect(rowSince()).toEqual(['3 天前', '', '', '1 天前', '']);
    expect(rows().map((row) => row.classList.contains('on'))).toEqual([false, false, false, false, false]);
    // 每一列是連結，裡面沒有按鈕；「今天碰過」只在今天那張卡上記。
    expect(document.querySelector('.lang-rows button')).toBeNull();
    // 還沒貼舊頁面的網址：那一列帶去設定，第二行寫明。
    expect(rows()[4]?.getAttribute('href')).toBe('#/settings');
    expect(rowNext()[4]).toBe('到設定貼上舊頁面的網址');

    // 今天有紀錄（在別的地方記的）：那一列寫今天碰過、塗色。
    await s.storage.touch({ lang: 'es', day: TODAY, how: 'tick', at: `${TODAY}T08:00:00.000Z` });
    await waitFor(() => expect(rowSince()).toEqual(['3 天前', '', '', '1 天前', '今天碰過']));
    expect(rows().map((row) => row.classList.contains('on'))).toEqual([false, false, false, false, true]);
    // 讀螢幕的人聽到的是完整的一句，用逗號分開：語言、上次碰是幾天前、下一步或按了會開什麼。
    await waitFor(() => expect(rows()[0]?.getAttribute('aria-label')).toBe('德文，3 天前，下一步：複習 3 題'));
    expect(rows().map((row) => row.getAttribute('aria-label'))).toEqual([
      '德文，3 天前，下一步：複習 3 題',
      '法文，下一步：複習 2 題',
      '英文，下一步：聽讀〈這週過得怎麼樣〉',
      '日文，1 天前，開行前八天',
      '西文，今天碰過，到設定貼上舊頁面的網址',
    ]);
    expect(screen.getByRole('link', { name: '德文，3 天前，下一步：複習 3 題' }).getAttribute('href')).toBe('#/de');
    expect(screen.getByRole('link', { name: '法文，下一步：複習 2 題' }).getAttribute('href')).toBe('#/fr');
  });

  it('很久沒碰：數字再大，那一行也只是「幾天前」', async () => {
    const s = services();
    await s.storage.recordAnswer({ attempt: attempt('a1', { day: '2026-08-29', at: '2026-08-29T09:00:00.000Z' }), state: state('n001') });
    await shown(s);
    expect(rowSince()[0]).toBe('123 天前');
    expect(document.body.textContent).not.toMatch(/沒碰/);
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
    // 平常這七格只是看的，不是按鈕。
    expect(document.querySelectorAll('.schedule-cell')).toHaveLength(0);
    expect(cells.every((cell) => cell.tagName === 'LI')).toBe(true);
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

describe('首頁：週表（和「這週」同一張）', () => {
  it('每一格寫星期幾和那天排的語言；還沒設定的是彈性日', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '1': 'de', '2': 'fr', '4': 'en', '6': 'ja', '0': 'es' } });
    await shown(s);
    const cells = Array.from(document.querySelectorAll('.week-cell'));
    expect(cells.map((cell) => `${cell.querySelector('.week-day')?.textContent}${cell.querySelector('.week-slot')?.textContent}`)).toEqual(['一德', '二法', '三彈', '四英', '五彈', '六日', '日西']);
    // 讀螢幕的人聽到的是完整的名字。
    expect(cells.map((cell) => cell.querySelector('.sr-only')?.textContent?.replace(/\s+/g, ''))).toEqual([
      '週一：德文，沒有紀錄',
      '週二：法文，沒有紀錄',
      '週三：彈性，沒有紀錄（今天）',
      '週四：英文，沒有紀錄',
      '週五：彈性，沒有紀錄',
      '週六：日文，沒有紀錄',
      '週日：西文，沒有紀錄',
    ]);
  });

  it('一開始七格都是彈性；按「改週表」之後點一格換成下一個，馬上存進設定', async () => {
    const s = services();
    await shown(s);
    expect(screen.getByText('週表還是空的，按「改週表」設定。')).toBeTruthy();
    // 還沒按「改週表」：沒有可以按的格子。
    expect(document.querySelectorAll('.schedule-cell')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /^週三：/ })).toBeNull();

    editSchedule();
    expect(scheduleText()).toEqual(['一彈', '二彈', '三彈', '四彈', '五彈', '六彈', '日彈']);
    expect(screen.getByText('點一格換成下一個語言，最後是彈性日。')).toBeTruthy();
    expect(screen.queryByText(/週表還是空的/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '週三：彈性。點一下換成德文' }));
    await waitFor(() => expect(scheduleText()[2]).toBe('三德'));
    expect((await s.storage.getSettings()).schedule).toEqual({ '3': 'de' });

    // 德文的下一個是法文（有語言包的在前），再下一個是英文（還在舊頁面）。
    fireEvent.click(screen.getByRole('button', { name: '週三：德文。點一下換成法文' }));
    await waitFor(() => expect(scheduleText()[2]).toBe('三法'));
    expect((await s.storage.getSettings()).schedule).toEqual({ '3': 'fr' });
    fireEvent.click(await screen.findByRole('button', { name: '週三：法文。點一下換成英文' }));
    await waitFor(() => expect(scheduleText()[2]).toBe('三英'));
    expect((await s.storage.getSettings()).schedule).toEqual({ '3': 'en' });

    // 改好了：回到只是看的樣子，那一格寫的是新的語言；下面那一行換回這週的數字。
    fireEvent.click(screen.getByRole('button', { name: '改好了' }));
    expect(document.querySelectorAll('.schedule-cell')).toHaveLength(0);
    expect(Array.from(document.querySelectorAll('.week-cell .week-slot')).map((el) => el.textContent)).toEqual(['彈', '彈', '英', '彈', '彈', '彈', '彈']);
    expect(screen.getByRole('button', { name: '改週表' })).toBeTruthy();
    expect(screen.getByText('這週碰了 0 天 · 聽讀 0 篇 · 弱變會 0 個')).toBeTruthy();
  });

  it('改週表的時候，今天那張卡停在原本的樣子、不能按；按「改好了」才換成新的', async () => {
    const s = services();
    await shown(s);
    const today = () => document.querySelector('.today') as HTMLElement;
    const before = today().innerHTML;
    expect(today().hasAttribute('inert')).toBe(false);
    expect(today().classList.contains('held')).toBe(false);

    editSchedule();
    expect(today().hasAttribute('inert')).toBe(true);
    expect(today().classList.contains('held')).toBe(true);
    expect(today().innerHTML).toBe(before);

    // 把今天（週三）從彈性一路點到西文（還沒有語言包的那一個）：每一下都存了，七格也跟著換，但今天那張卡一個字都沒變。
    // 今天是哪個語言一換，那張卡的高度就不一樣；跟著換的話，正在點的那七格會往上或往下跑。
    for (const slot of ['德', '法', '英', '日', '西']) {
      fireEvent.click(screen.getByRole('button', { name: /^週三：/ }));
      await waitFor(() => expect(scheduleText()[2]).toBe(`三${slot}`));
      expect(today().innerHTML).toBe(before);
      expect(screen.getByRole('heading', { name: '今天：德文' })).toBeTruthy();
    }
    expect((await s.storage.getSettings()).schedule).toEqual({ '3': 'es' });

    fireEvent.click(screen.getByRole('button', { name: '改好了' }));
    expect(await screen.findByRole('heading', { name: '今天：西文' })).toBeTruthy();
    expect(today().hasAttribute('inert')).toBe(false);
    expect(today().classList.contains('held')).toBe(false);
    expect(document.querySelector('.steps')).toBeNull();
  });

  it('「改週表」那一顆：字寫的就是現在是哪一種，不另外說「已按下」', async () => {
    const s = services();
    await shown(s);
    const button = screen.getByRole('button', { name: '改週表' });
    expect(button.hasAttribute('aria-pressed')).toBe(false);
    fireEvent.click(button);
    expect(screen.getByRole('button', { name: '改好了' }).hasAttribute('aria-pressed')).toBe(false);
  });

  it('七格下面永遠是一行：平常是這週的數字，修改時是怎麼改；已經有紀錄的話，週表沒設定也照樣寫數字', async () => {
    const s = services();
    await s.storage.touch({ lang: 'de', day: TODAY, how: 'tick', at: `${TODAY}T08:00:00.000Z` });
    await shown(s);
    const foot = () => Array.from(document.querySelectorAll('.week-card .week-foot')).map((p) => p.textContent);
    expect(foot()).toEqual(['這週碰了 1 天 · 聽讀 0 篇 · 弱變會 0 個']);
    editSchedule();
    expect(foot()).toEqual(['點一格換成下一個語言，最後是彈性日。']);
    // 週表那張卡裡沒有會出現又消失的說明框。
    expect(document.querySelector('.week-card .notice')).toBeNull();
  });

  it('今天那一格有標記：平常和修改的時候都有', async () => {
    const s = services();
    await shown(s);
    const today = (selector: string) => Array.from(document.querySelectorAll(selector)).map((cell) => cell.classList.contains('today'));
    expect(today('.week-cell')).toEqual([false, false, true, false, false, false, false]);
    editSchedule();
    expect(today('.schedule-cell')).toEqual([false, false, true, false, false, false, false]);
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
    // 這週那七格上「今天」的記號也跟著換到週四。
    const todayCells = Array.from(document.querySelectorAll('.week-cell')).map((cell) => cell.classList.contains('today'));
    expect(todayCells).toEqual([false, false, false, true, false, false, false]);
    // 昨天碰過，所以德文那一列寫 1 天前。
    expect(rowSince()[0]).toBe('1 天前');
    // 語言那幾列的下一步也是新的一天的：昨天三步都做完了，今天從複習開始。
    await waitFor(() => expect(rowNext()[0]).toMatch(/^下一步：/));
    expect(rowNext()[0]).not.toBe('今天做完了');
    expect(rowTags()[0]).toBe('開始');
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
    // 今天排的是還沒有語言包的日文：今天那張卡上有「記成今天碰過」。
    await s.storage.patchSettings({ schedule: { '3': 'ja' } });
    await shown(s);
    // 過了半夜，畫面還沒重算（沒有回到前景的事件）。
    s.clock.advanceDays(1);
    fireEvent.click(screen.getByRole('button', { name: '記成今天碰過' }));
    await waitFor(async () => expect(await s.storage.listTouches('ja')).toHaveLength(1));
    expect(await s.storage.listTouches('ja')).toMatchObject([{ day: '2026-12-31', how: 'tick' }]);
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
    // 三步那幾列的位置先留著：載入之後補上去的時候，下面的東西不會往下跳。排到德文的日子留三列。
    expect(document.querySelectorAll('.today .steps-hold')).toHaveLength(1);
    expect(document.querySelector('.today .steps-hold')?.classList.contains('one')).toBe(false);
    // 這週（週表）和五個語言都不用等內容：每一列已經可以按，下一步那一行和右邊標籤的位置先留著。
    expect(rows().map((row) => row.getAttribute('href')).slice(0, 3)).toEqual(['#/de', '#/fr', '#/en']);
    expect(rowNext().slice(0, 3)).toEqual(['', '', '']);
    expect(rows().slice(0, 3).map((row) => row.querySelector('.lang-tag')?.classList.contains('hold'))).toEqual([true, true, true]);
    expect(rows()).toHaveLength(5);
    expect(document.querySelectorAll('.week-cell')).toHaveLength(7);

    slow.open();
    await waitFor(() => expect(steps()).toHaveLength(3));
    expect(screen.getAllByRole('link', { name: '開始' })).toHaveLength(1);
    expect(document.querySelector('.steps-hold')).toBeNull();
    // 每一列補上下一步。
    await waitFor(() => expect(rowNext()[0]).toBe('下一步：複習 3 題'));
    expect(rows()[0]?.querySelector('.lang-tag')?.classList.contains('hold')).toBe(false);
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

  it('三步下面固定是兩格：內容載入前後一樣多東西，換的只是裡面的字（今天沒有題可出的日子也一樣）', async () => {
    const slow = slowContent();
    const s = makeServices({ overrides: { content: slow.content } });
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    // 週計畫第一段的題都練過、都還沒到期：今天沒有題可出，第一步直接算做完。
    for (const id of ['n001', 'n002', 'n003', 'n006', 'v001', 'v003']) await s.storage.setItemState(state(id));
    renderWith(s, <Home />);
    await screen.findByRole('heading', { name: '今天：德文' });
    const layout = () => Array.from(card().querySelectorAll('.steps-hold, .steps, .path-status, .path-slot')).map((el) => el.className.split(' ')[0]);
    const status = () => card().querySelector('.path-status') as HTMLElement;
    // 還沒載入：先留三步的位置，下面一行空的狀態字、一格按鈕。
    expect(layout()).toEqual(['steps-hold', 'path-status', 'path-slot']);
    expect(status().textContent?.trim()).toBe('');
    expect(card().querySelector('.path-slot')?.textContent?.trim()).toBe('開始');

    slow.open();
    await waitFor(() => expect(steps()).toHaveLength(3));
    // 載入之後才知道今天沒有題：「今天算數了」寫在原本空著的那一行，按鈕換字。沒有多出一塊東西把下面往下推。
    expect(layout()).toEqual(['steps', 'path-status', 'path-slot']);
    expect(status().textContent).toBe('今天算數了。');
    expect(card().querySelector('.path-slot')?.textContent?.trim()).toBe('接著聽今天這一篇');
    expect(card().querySelector('.notice')).toBeNull();
  });

  it('都做完了：按鈕那一格換成一樣位置的「今天做完了」，不是按鈕', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await reviewed(s);
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    await shown(s);
    const done = card().querySelector('.path-slot .path-done') as HTMLElement;
    expect(done.textContent).toBe('今天做完了。');
    expect(done.tagName).toBe('P');
    expect(card().querySelectorAll('.path-status, .path-slot')).toHaveLength(2);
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
    const note = await screen.findByText(/內容沒有載入：載不到 content\/de\/pack\.json/);
    // 寫在那一行狀態字裡，不另外多一塊：下面的東西不會被推下去。
    expect(note.classList.contains('path-status')).toBe(true);
    expect(note.classList.contains('bad')).toBe(true);
    expect(screen.getByRole('link', { name: '開始' })).toBeTruthy();
    // 彈性日只有一步：留一列的位置。
    expect(document.querySelectorAll('.today .steps-hold.one')).toHaveLength(1);
    // 語言那幾列照樣在、照樣可以按；載不到的那一行空著。
    expect(rows()).toHaveLength(5);
    expect(rows()[0]?.getAttribute('href')).toBe('#/de');
    expect(rowNext()[0]).toBe('');
    expect(document.querySelectorAll('.week-cell')).toHaveLength(7);
  });
});

describe('首頁：週表連點', () => {
  it('連點兩格：兩格都換，第二下不會把第一下蓋掉', async () => {
    const s = services();
    await shown(s);
    editSchedule();
    // 兩下都在畫面更新之前按：按鈕上寫的還是「彈性」。
    fireEvent.click(screen.getByRole('button', { name: /^週二：彈性/ }));
    fireEvent.click(screen.getByRole('button', { name: /^週三：彈性/ }));
    await waitFor(async () => expect((await s.storage.getSettings()).schedule).toEqual({ '2': 'de', '3': 'de' }));
    await waitFor(() => expect(scheduleText().slice(1, 3)).toEqual(['二德', '三德']));
  });

  it('同一格連點三下：往前走三格', async () => {
    const s = services();
    await shown(s);
    editSchedule();
    const cell = screen.getByRole('button', { name: /^週五：彈性/ });
    fireEvent.click(cell);
    fireEvent.click(cell);
    fireEvent.click(cell);
    await waitFor(async () => expect((await s.storage.getSettings()).schedule).toEqual({ '5': 'en' }));
  });
});

