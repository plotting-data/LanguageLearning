import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import type { FetchLike } from '../../content/load';
import { parsePrivatePack } from '../../content/schema/private';
import { readTextLog } from '../../core/reading';
import { state as itemState } from '../../storage/contract';
import { TEST_KEY, TEST_REPO, fakeCloud, privatePack, privateSentence, privateText } from '../../test/cloud-fixtures';
import { DE_DRILL_ITEMS, DE_TEST_DEF, DE_VIEW_ITEMS } from '../../test/de-pack';
import { DE_META, DE_PLAN } from '../../test/de-fixtures';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { App } from '../App';
import { createCloudService } from '../services/cloud';
import { createContentService } from '../services/content';

// 不公開的教材在畫面上的樣子：登入、登出、合進同一組畫面，以及
// 「沒登入、離線、登入失效、雲端卡住」四種情況都走得完今天的三步。
//
// 內容服務和雲端服務都是真的，只有兩邊的 fetch 是假的（公開的檔、照 GitHub 樣子回應的雲端）。
// 固定的時鐘是 2026-12-30（週三）。

const TODAY = '2026-12-30';

const FILES: Record<string, unknown> = {
  'de/pack.json': { ...DE_META, core: { limit: 6, ids: ['n001', 'c001'] } },
  'de/plan.json': DE_PLAN,
  'de/nouns.json': DE_DRILL_ITEMS.noun,
  'de/verbs.json': DE_DRILL_ITEMS.verb,
  'de/cases.json': DE_DRILL_ITEMS.case,
  'de/orders.json': DE_DRILL_ITEMS.order,
  'de/times.json': DE_DRILL_ITEMS.time,
  'de/numbers.json': DE_DRILL_ITEMS.number,
  'de/sentences.json': DE_DRILL_ITEMS.sentence,
  'de/grammar.json': DE_VIEW_ITEMS.grammar,
  'de/errors.json': DE_VIEW_ITEMS.error,
  'de/texts.json': DE_VIEW_ITEMS.text,
  'de/words.json': DE_VIEW_ITEMS.word,
};
const publicFetch: FetchLike = async (url) => {
  const hit = Object.entries(FILES).find(([path]) => url.endsWith(path));
  if (!hit) return { ok: false, status: 404, json: async () => ({}) };
  return { ok: true, status: 200, json: async () => hit[1] };
};

type Site = TestServices & { cloudSide: ReturnType<typeof fakeCloud> };

function site(): Site {
  const cloudSide = fakeCloud();
  const base = makeServices();
  const cloud = createCloudService({
    storage: base.storage,
    clock: base.clock,
    langs: ['de'],
    fetch: cloudSide.fetchImpl,
    validate: async (raw) => parsePrivatePack(raw),
  });
  const content = createContentService('/', publicFetch, async () => DE_TEST_DEF, cloud);
  return { ...base, cloud, content, cloudSide };
}

/** 已經登入過、裝置上有一份的站；週表把今天排成德文（才有三步）。 */
async function signedInSite(): Promise<Site> {
  const s = site();
  await s.cloud.signIn({ repo: TEST_REPO, token: TEST_KEY });
  await s.storage.patchSettings({ schedule: { '3': 'de' } });
  s.cloudSide.calls.length = 0;
  return s;
}

/** 等畫面自己要的資料都讀好：內容（載入中）和登入的狀態（讀取中）。 */
const settled = () => waitFor(() => expect(document.body.textContent).not.toMatch(/載入中|讀取中/));

async function open(s: Site, hash: string) {
  window.location.hash = hash;
  const view = renderWith(s, <App />);
  await waitFor(() => expect(document.querySelector('.topbar')).toBeTruthy());
  await settled();
  return view;
}

/** 換一頁，像使用者點連結那樣（畫面不重新整理）。 */
async function go(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new Event('hashchange'));
  });
  await settled();
}

/** 等「資料有變動、畫面重算」整個跑完：它是一串非同步的讀取，畫面上沒有字可以等。 */
const recomputed = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 30))));

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
/** 按了之後會跑一串非同步的事（登入、更新、寫紀錄）的按鈕。 */
const clickAndSettle = (name: string | RegExp) =>
  act(async () => {
    click(name);
  });
const card = () => screen.getByRole('region', { name: '不公開的教材' });
const field = (label: string | RegExp) => within(card()).getByLabelText(label) as HTMLInputElement;
const logOf = async (s: Site, id: string) => readTextLog((await s.storage.getPackState('de', 'text', id))?.value).seen;

async function signInWith(repo: string, key: string) {
  fireEvent.input(field(/教材庫/), { target: { value: repo } });
  fireEvent.input(field('鑰匙'), { target: { value: key } });
  await act(async () => {
    fireEvent.submit(within(card()).getByRole('form', { name: '登入' }));
  });
}

beforeEach(() => {
  window.location.hash = '';
});

describe('設定頁：登入', () => {
  it('還沒登入：看得到登入的欄位；鑰匙那一格不顯示內容，密碼管理員認得出來', async () => {
    const s = site();
    await open(s, '#/settings');
    expect(field('鑰匙').type).toBe('password');
    expect(field('鑰匙').autocomplete).toBe('current-password');
    expect(field(/教材庫/).autocomplete).toBe('username');
    const link = within(card()).getByRole('link', { name: '開一把新的鑰匙' });
    expect(link.getAttribute('href')).toMatch(/^https:\/\/github\.com\/settings\/personal-access-tokens\/new\?.*contents=read/);
    expect(link.getAttribute('rel')).toContain('noopener');
    // 沒登入就不會去問雲端。
    expect(s.cloudSide.calls).toEqual([]);
  });

  it('登入成功：寫這台裝置上有什麼；鑰匙不會出現在畫面上', async () => {
    const s = site();
    await open(s, '#/settings');
    await signInWith(TEST_REPO, TEST_KEY);
    await waitFor(() => expect(within(card()).getByText(TEST_REPO)).toBeTruthy());
    expect(card().textContent).toContain('德文 2 句、1 篇');
    expect(card().textContent).toContain('上次更新 2026-12-30 09:00');
    expect(document.body.innerHTML).not.toContain(TEST_KEY);
    expect(within(card()).queryByRole('form')).toBeNull();
    // 表單不見了，焦點移到這張卡的標題，不會掉到頁面最上面；結果讀螢幕的軟體念得到。
    expect(document.activeElement).toBe(within(card()).getByRole('heading', { name: '不公開的教材' }));
    expect(within(card()).getAllByRole('status')[0]?.textContent).toContain('德文 2 句、1 篇');
  });

  it('沒登入成功：說得出是哪一種、怎麼辦；什麼都沒存', async () => {
    const cases: [string, string, (s: Site) => void, RegExp, RegExp][] = [
      [TEST_REPO, 'some-other-key-of-the-right-shape', () => {}, /鑰匙不對/, /github_pat_/],
      [TEST_REPO, '貼上鑰匙', () => {}, /不像一把鑰匙/, /Generate token/],
      ['someone/else', TEST_KEY, () => {}, /找不到這個教材庫/, /有選到它/],
      [TEST_REPO, TEST_KEY, (s) => void (s.cloudSide.state.contentsAllowed = false), /權限不夠/, /Contents/],
      [TEST_REPO, TEST_KEY, (s) => void (s.cloudSide.state.online = false), /連不上/, /等一下再試/],
      ['just-a-name', TEST_KEY, () => {}, /帳號\/名字/, /帳號\/名字/],
    ];
    for (const [repo, key, prepare, reason, hint] of cases) {
      const s = site();
      prepare(s);
      await open(s, '#/settings');
      await signInWith(repo, key);
      const alert = await within(card()).findByRole('alert');
      expect(alert.textContent, repo).toMatch(reason);
      expect(alert.textContent, repo).toMatch(hint);
      expect((await s.cloud.status()).signedIn).toBe(false);
      // 填過的教材庫還在，不用重打。
      expect(field(/教材庫/).value).toBe(repo);
      cleanup();
    }
  });

  it('登入之後，句子庫的「課本」和文章清單就有東西；這週的對話有標示；登出就沒有了', async () => {
    const s = site();
    await open(s, '#/settings');
    await signInWith(TEST_REPO, TEST_KEY);
    await waitFor(() => expect(within(card()).getByText(TEST_REPO)).toBeTruthy());

    await go('#/de/sentences?source=textbook');
    expect(await screen.findByText('Der Test Nummer 1 ist grün.')).toBeTruthy();
    await go('#/de/texts');
    const row = (await screen.findByText('測試用的對話 1')).closest('a') as HTMLElement;
    expect(row.getAttribute('href')).toBe('#/de/text/ptx001');
    expect(within(row).getByText('這週')).toBeTruthy();
    expect(screen.getAllByText('這週')).toHaveLength(1);
    expect(screen.getAllByRole('region')[0]?.getAttribute('aria-label')).toBe('課堂的對話');

    await go('#/settings');
    click('登出…');
    // 先說清楚會發生什麼，再按一次才登出。
    expect(card().textContent).toContain('練習的進度和作答紀錄不會動');
    expect((await s.cloud.status()).signedIn).toBe(true);
    await clickAndSettle('確定登出');
    await waitFor(() => expect(field('鑰匙')).toBeTruthy());

    await go('#/de/texts');
    await screen.findByText('文章');
    await waitFor(() => expect(screen.queryByText('測試用的對話 1')).toBeNull());
    expect(screen.queryByRole('region', { name: '課堂的對話' })).toBeNull();
    await go('#/de/text/ptx001');
    expect(await screen.findByText('沒有這一篇文章。')).toBeTruthy();
  });

  it('文章清單：又放上一週之後，新的一週在最上面而且打開，上一週收起來；拿掉過的舊課本照舊分級', async () => {
    const s = await signedInSite();
    await open(s, '#/de/texts');
    const group = () => screen.getByRole('region', { name: '課堂的對話' });
    const days = () => [...group().querySelectorAll('details')].map((d) => [d.querySelector('summary .grow')?.textContent, d.open]);
    await waitFor(() => expect(days()).toEqual([['12 月 31 日', true]]));

    const nextWeek = [privateText('ptx002', 2), privateText('ptx003', 3)].map((t) => ({ ...t, addedOn: '2027-01-07' }));
    s.cloudSide.state.files.de = {
      etag: '"v2"',
      body: privatePack({ week: ['ptx003', 'ptx001'], items: { text: [privateText('ptx001', 1), ...nextWeek, privateText('tx005', 5)] }, core: [] }),
    };
    await act(async () => void (await s.cloud.refresh({ force: true })));
    await waitFor(() => expect(days()).toEqual([['1 月 7 日', true], ['12 月 31 日', false]]));
    expect([...group().querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['#/de/text/ptx003', '#/de/text/ptx002', '#/de/text/ptx001']);
    expect(within(screen.getByRole('region', { name: '第二級' })).getByText('測試用的對話 5')).toBeTruthy();
  });

  it('「現在更新」：沒有新的就說已經是最新的；有新的就換成新的數字', async () => {
    const s = await signedInSite();
    await open(s, '#/settings');
    await waitFor(() => expect(within(card()).getByText(TEST_REPO)).toBeTruthy());
    await clickAndSettle('現在更新');
    expect(await within(card()).findByText('已經是最新的。')).toBeTruthy();
    s.cloudSide.state.files.de = { etag: '"v2"', body: privatePack({ items: { sentence: [privateSentence('ps001', 1)], text: [privateText('ptx001', 1), privateText('ptx002', 2)] } }) };
    s.clock.set('2026-12-30T10:30:00');
    await clickAndSettle('現在更新');
    expect(await within(card()).findByText('抓到新的了。')).toBeTruthy();
    expect(card().textContent).toContain('德文 1 句、2 篇');
  });

  it('鑰匙失效：說明原因，原本的教材還在，就地可以重新登入', async () => {
    const s = await signedInSite();
    s.cloudSide.state.keyValid = false;
    await open(s, '#/settings');
    await waitFor(() => expect(card().textContent).toContain('這把鑰匙失效了'));
    expect(card().textContent).toContain('德文 2 句、1 篇');
    // 教材庫的名字已經填好，只要貼新的鑰匙。
    expect(field(/教材庫/).value).toBe(TEST_REPO);
    s.cloudSide.state.keyValid = true;
    await signInWith(TEST_REPO, TEST_KEY);
    await waitFor(() => expect(card().textContent).not.toContain('失效'));
    expect(within(card()).queryByRole('form')).toBeNull();
  });
});

describe('四種情況：今天的三步都走得完', () => {
  /** 做完今天的複習一輪：每一題都按不知道（自評的按錯）。 */
  async function finishRound() {
    await waitFor(() => expect(document.querySelector('.round-count')).toBeTruthy());
    for (let i = 0; i < 30 && document.querySelector('.round-count'); i++) {
      if (screen.queryByRole('button', { name: '看答案' })) {
        click('看答案');
        click('✗ 錯');
      } else {
        click('不知道');
        click(/下一題|看結算/);
      }
      await act(async () => {});
    }
  }

  /** 聽讀今天這一篇（第一次），再說一句。 */
  async function finishText() {
    click('▶ 聽一遍');
    click('下一步');
    click('說了，看原文');
    click('讀完了，再聽一遍');
    await clickAndSettle('聽完了');
    await screen.findByRole('heading', { name: '說一句' });
    click('▶ 聽這一句');
    await clickAndSettle('說了');
    await screen.findByRole('heading', { name: '今天做完了' });
  }

  /** 首頁：一顆「開始」。回傳畫面上有沒有那一行小字。 */
  async function home(): Promise<boolean> {
    await waitFor(() => expect(document.querySelector('.today-pending')).toBeNull());
    const main = Array.from(document.querySelectorAll('.btn.pri')).map((b) => b.textContent?.trim());
    expect(main).toEqual(['開始']);
    // 不跳出任何擋住畫面的東西。
    expect(document.querySelector('dialog, [role="dialog"], [role="alertdialog"]')).toBeNull();
    return document.querySelector('.cloud-note') !== null;
  }

  /** 從首頁走完三步，回傳今天聽讀的是哪一篇。 */
  async function walk(s: Site): Promise<string> {
    await go('#/de/round?src=due&path=1');
    await finishRound();
    await waitFor(() => expect(screen.getByRole('link', { name: '接著聽今天這一篇' })).toBeTruthy());
    await go('#/de/today');
    const title = document.querySelector('.topbar .title')?.textContent ?? '';
    await finishText();
    await go('#/');
    await waitFor(() => expect(document.querySelectorAll('.steps .step.done')).toHaveLength(3));
    expect(s.speech.spoken.length).toBeGreaterThan(0);
    return title;
  }

  it('沒登入：用公開的內容走完；首頁不提登入', async () => {
    const s = site();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await open(s, '#/');
    expect(await home()).toBe(false);
    expect(document.body.textContent).not.toMatch(/登入/);
    expect(await walk(s)).toBe('L1 · 從哪裡來');
    expect(s.cloudSide.calls).toEqual([]);
  });

  it('離線：用這台裝置上的那一份走完，今天這一篇是這週的對話；首頁不提', async () => {
    const s = await signedInSite();
    s.cloudSide.state.online = false;
    await open(s, '#/');
    await waitFor(async () => expect((await s.cloud.status()).problem).toBe('network'));
    expect(await home()).toBe(false);
    expect(await walk(s)).toBe('測試用的對話 1');
    expect(await logOf(s, 'ptx001')).toEqual([{ day: TODAY, stage: 'first', said: true }]);
  });

  it('登入失效：照樣走完；首頁最下面多一行小字，連到設定，不是按鈕', async () => {
    const s = await signedInSite();
    s.cloudSide.state.keyValid = false;
    await open(s, '#/');
    await waitFor(() => expect(document.querySelector('.cloud-note')).toBeTruthy());
    expect(await home()).toBe(true);
    const note = document.querySelector('.cloud-note') as HTMLElement;
    expect(note.textContent).toContain('要重新登入');
    expect(note.textContent).toContain('照樣可以練');
    expect(note.querySelector('a')?.getAttribute('href')).toBe('#/settings');
    expect(note.querySelector('button, .btn')).toBeNull();
    // 排在三塊之後。
    expect(document.querySelector('main')?.lastElementChild).toBe(note);
    expect(await walk(s)).toBe('測試用的對話 1');
  });

  it('雲端卡住不回：首頁和三步都不等它', async () => {
    const s = await signedInSite();
    s.cloudSide.state.hold = new Promise<void>(() => {});
    await open(s, '#/');
    expect(await home()).toBe(false);
    expect(await walk(s)).toBe('測試用的對話 1');
    // 確實有去問，只是沒有人等它。
    expect(s.cloudSide.calls).toHaveLength(1);
  });

  it('雲端回來的是壞掉的內容：用上一份走完', async () => {
    const s = await signedInSite();
    s.cloudSide.state.files.de = { etag: '"bad"', body: { hello: 'world' } };
    await open(s, '#/');
    await waitFor(async () => expect((await s.cloud.status()).problem).toBe('content'));
    expect(await home()).toBe(false);
    expect(await walk(s)).toBe('測試用的對話 1');
  });
});

describe('背景更新', () => {
  it('打開站問一次；回到前景再問一次；沒登入都不問', async () => {
    const s = await signedInSite();
    await open(s, '#/');
    await waitFor(() => expect(s.cloudSide.calls).toHaveLength(1));
    await act(async () => {
      window.dispatchEvent(new Event('pageshow'));
    });
    await waitFor(() => expect(s.cloudSide.calls).toHaveLength(2));
    // 帶著上次的版本記號問，沒變就不重抓。
    expect(s.cloudSide.calls[1]?.headers['If-None-Match']).toBe('"v1"');
    cleanup();

    const out = site();
    await open(out, '#/');
    await act(async () => {
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(out.cloudSide.calls).toEqual([]);
  });

  it('開著文章清單的時候抓到新的一篇：清單自己多出來', async () => {
    const s = await signedInSite();
    await open(s, '#/de/texts');
    expect(await screen.findByText('測試用的對話 1')).toBeTruthy();
    s.cloudSide.state.files.de = { etag: '"v2"', body: privatePack({ week: ['ptx002', 'ptx001'], items: { text: [privateText('ptx001', 1), privateText('ptx002', 2)] } }) };
    s.clock.set('2026-12-30T10:00:00');
    await act(async () => {
      window.dispatchEvent(new Event('pageshow'));
    });
    const row = (await screen.findByText('測試用的對話 2')).closest('a') as HTMLElement;
    expect(within(row).getByText('這週')).toBeTruthy();
    expect(screen.getAllByText('這週')).toHaveLength(1);
  });

  it('今天這一篇讀到一半抓到新的一包：不換篇；做完、回首頁也還是這一篇', async () => {
    const s = await signedInSite();
    // 一開始沒有這週的對話，今天開的是公開的第一篇。
    s.cloudSide.state.files.de = { etag: '"v0"', body: privatePack({ week: [] }) };
    await s.cloud.refresh();
    await open(s, '#/de/today');
    expect(await screen.findByRole('heading', { name: 'L1 · 從哪裡來' })).toBeTruthy();
    click('▶ 聽一遍');
    click('下一步');
    click('說了，看原文');

    // 讀到一半，背景抓到新的一包，裡面有這週的對話。
    s.cloudSide.state.files.de = { etag: '"v1"', body: privatePack() };
    s.clock.set('2026-12-30T09:20:00');
    await act(async () => {
      window.dispatchEvent(new Event('pageshow'));
    });
    await waitFor(async () => expect((await s.cloud.stored('de'))?.pack.week).toEqual(['ptx001']));
    // 點一個字會寫點字紀錄，今天的路會重算：還是同一篇、同一步。
    fireEvent.click(screen.getByRole('button', { name: 'Tisch' }));
    await waitFor(async () => expect(await s.storage.getPackState('de', 'gloss', 'main')).toBeTruthy());
    await recomputed();
    expect(screen.getByRole('heading', { name: 'L1 · 從哪裡來' })).toBeTruthy();
    expect(document.querySelector('.path-step')?.textContent).toContain('讀一遍');
    click('讀完了，再聽一遍');
    await clickAndSettle('聽完了');
    expect(await logOf(s, 'tx001')).toEqual([{ day: TODAY, stage: 'first' }]);
    await screen.findByRole('heading', { name: '說一句' });
    await clickAndSettle('說了');

    // 回首頁：今天聽讀過了，不會因為有了這週的對話又變成還沒做。
    await go('#/');
    await waitFor(() => expect(document.querySelectorAll('.steps .step.done')).toHaveLength(2));
    expect(screen.getByRole('link', { name: '開始' })).toBeTruthy();
  });
});

describe('回到前景', () => {
  it('停在今天的結束畫面，隔天打開：等新的一包抓到，開的就是這週的對話', async () => {
    const s = await signedInSite();
    s.cloudSide.state.files.de = { etag: '"v0"', body: privatePack({ week: [] }) };
    await s.cloud.refresh();
    await s.storage.setPackState({
      lang: 'de',
      kind: 'text',
      id: 'tx001',
      value: { seen: [{ day: '2026-12-29', stage: 'first', said: true }, { day: TODAY, stage: 'again', said: true }] },
      updatedAt: `${TODAY}T08:00:00.000Z`,
    });
    await open(s, '#/de/today');
    expect(await screen.findByRole('heading', { name: '聽讀做完了' })).toBeTruthy();

    // 隔天：Claude 放上了這週的對話；手機把留在記憶體裡的站叫回來。
    s.cloudSide.state.files.de = { etag: '"v1"', body: privatePack() };
    s.clock.set('2026-12-31T08:00:00');
    await act(async () => {
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(await screen.findByRole('heading', { name: '測試用的對話 1' })).toBeTruthy();
  });

  it('還沒按過任何東西時抓到新的一包：換成這週的對話；按過就不換', async () => {
    const s = await signedInSite();
    s.cloudSide.state.files.de = { etag: '"v0"', body: privatePack({ week: [] }) };
    await s.cloud.refresh();
    await open(s, '#/de/today');
    expect(await screen.findByRole('heading', { name: 'L1 · 從哪裡來' })).toBeTruthy();
    s.cloudSide.state.files.de = { etag: '"v1"', body: privatePack() };
    s.clock.set('2026-12-30T09:10:00');
    await act(async () => {
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(await screen.findByRole('heading', { name: '測試用的對話 1' })).toBeTruthy();
    // 只是按了「下一步」、還沒有任何紀錄，也算開始了。
    click('下一步');
    s.cloudSide.state.files.de = { etag: '"v2"', body: privatePack({ week: [] }) };
    s.clock.set('2026-12-30T09:20:00');
    await act(async () => {
      window.dispatchEvent(new Event('pageshow'));
    });
    await waitFor(async () => expect((await s.cloud.stored('de'))?.pack.week).toEqual([]));
    await recomputed();
    expect(screen.getByRole('heading', { name: '測試用的對話 1' })).toBeTruthy();
    expect(document.querySelector('.path-step')?.textContent).toContain('說說大意');
  });

  it('設定頁打到一半切出去再回來：打的字還在（不管有沒有登入）', async () => {
    for (const s of [site(), await signedInSite()]) {
      await open(s, '#/settings');
      // 第一次打開會替每個有語言包的語言自動選一個語音，各存一次設定（假清單裡有德文和英文的聲音）。
      // 等它們都做完再打字，這裡要看的是「回到前景」。
      await waitFor(async () => {
        const voices = (await s.storage.getSettings()).voices;
        expect(voices.de).toBeTruthy();
        expect(voices.en).toBeTruthy();
      });
      await recomputed();
      const anchor = screen.getByPlaceholderText('例：早上咖啡之後做三步') as HTMLInputElement;
      const oldPage = screen.getByLabelText('西文的舊頁面') as HTMLInputElement;
      // 打了字、還沒離開那一格，所以還沒存。
      anchor.value = '睡前刷牙之後';
      oldPage.value = 'https://example.org/es';
      for (const type of ['focus', 'pageshow']) {
        await act(async () => {
          window.dispatchEvent(new Event(type));
        });
        await recomputed();
      }
      expect(anchor.value).toBe('睡前刷牙之後');
      expect(oldPage.value).toBe('https://example.org/es');
      cleanup();
    }
  });
});

describe('原本的進度', () => {
  it('拿掉過的課本句回來：原本的狀態接得回來；首頁不顯示累計的數字，題數不超過 10、新題不超過 3', async () => {
    const s = site();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    // 她手機上原本就有這一句的狀態（2026-12-30 拿掉內容時刻意沒刪）。
    await s.storage.setItemState(itemState('ps002', { status: 'weak', reps: 0, due: '2026-12-01' }));
    await open(s, '#/');
    await waitFor(() => expect(document.querySelector('.steps')?.textContent).toMatch(/複習 3 題/));
    await act(async () => {
      await s.cloud.signIn({ repo: TEST_REPO, token: TEST_KEY });
    });
    // 到期的那一句加進來：3 題新的加 1 題到期的。
    await waitFor(() => expect(document.querySelector('.steps')?.textContent).toMatch(/複習 4 題/));
    expect(document.body.textContent).not.toMatch(/到期 ?\d/);
    expect((await s.storage.getItemStates('de')).map((x) => x.itemId)).toEqual(['ps002']);
  });
});
