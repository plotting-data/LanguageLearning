import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { afterAll, describe, expect, it } from 'vitest';
import { registeredSitePages, sitePageDistIssues } from './lib/site-pages';

// 站裡的獨立靜態頁（docs/ARCHITECTURE.md 第 19 節）。
//
// 它們放在 public/，不是 src/ 的一部分，architecture.test.ts 的規則管不到。這裡看三件事：
//   1. 登記表（src/packs/registry.ts 的 SITE_PAGES）和 public/ 裡的檔對得上；
//   2. 日文「雪場行前八天」那一頁原樣沒有被改，而且守著它該守的線；
//   3. Service Worker 的設定讓這些頁面沒有網路也打得開。
// 登記表本身的規則在 src/packs/registry.test.ts；語言包和站內頁面誰先，在 src/app/services/today.test.ts。
// 這個檔是 node 的型別環境，import 不了登記表（它會帶進畫面的程式），所以路徑從原始碼讀。

const ROOT = resolve('.');
const PUBLIC = join(ROOT, 'public');
const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');

/** 登記表裡每一頁的路徑（相對於站的根）。 */
const registeredPaths = () => registeredSitePages(ROOT);

function htmlIn(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) htmlIn(path, out);
    else if (/\.html?$/i.test(name)) out.push(relative(PUBLIC, path).split(sep).join('/'));
  }
  return out;
}

describe('站內的獨立頁面：登記表和 public/ 對得上', () => {
  it('登記的每一頁都在 public/ 裡；public/ 裡的每一個 html 都有登記', () => {
    // 登記表的那一筆和 public/ 裡的檔要嘛都在、要嘛都不在：只留一邊，這裡會失敗。
    expect(htmlIn(PUBLIC).sort()).toEqual(registeredPaths().sort());
  });
});

// ───────── 日文「雪場行前八天」 ─────────
//
// 一個獨立的 HTML：內容、樣式、程式都在裡面。它不照站的硬規則做（自己的 localStorage、自己叫語音），
// 是為了出發前趕著用刻意做的例外。日文語言包做好時內容會搬進去；這一頁留不留由使用者決定，
// 它還在站裡的時候，這一組測試就留著。

const TRIP = 'trip/ja/index.html';
const TRIP_FILE = join(PUBLIC, TRIP);

/** 這一頁的指紋（SHA-256）。內容變了任何一個位元組都會不一樣。 */
const TRIP_SHA256 = 'be493584be74519c6aa739c45ceee07b1e7ba6e30bfdef34b9a66168e55721e1';

const CHANGED =
  'public/trip/ja/index.html 的內容變了。它的正本在本機的 out/ja-trip/index.html，claude.ai 上還有同一份；' +
  '日文逐句校對過，語音的念法也比對過。不要只在 repo 裡改：三份一起換、校對和比對重做之後，' +
  '再把這裡的指紋換成新的（docs/ARCHITECTURE.md 第 19 節）。';

interface Card {
  /** 哪一種卡：num 是數字，其他的帶著一句或一段對話。 */
  k: string;
  /** 數字卡顯示的數字。 */
  s?: string;
  /** 句子、標示，或一段對話（有 l：每一行是誰講的、日文、中文）。 */
  x?: { id: string; l?: string[][] };
}
interface Step {
  n: string;
  cards(): Card[];
}
interface Item {
  id: string;
  k: string;
  ja: string;
  re?: string;
  alt?: string;
}
interface Dialogue {
  id: string;
  /** 每一行：誰講的、日文、中文、（有的話）給語音念的寫法。 */
  l: string[][];
}
interface TripApi {
  steps(day: number): Step[];
  SAY: Item[];
  HEAR: Item[];
  READ: Item[];
  DLG: Dialogue[];
  /** 正在做的那一步：哪幾張卡、做到第幾張。不在做的時候是 null。 */
  P(): { cards: Card[]; i: number } | null;
}

interface TripRun {
  api: TripApi;
  /** 現在畫面上的 HTML。 */
  screen(): string;
  /** 按一顆按鈕：它的 data-a，和其他的 data-。 */
  press(action: string, data?: Record<string, string>): void;
  /** 數字題的輸入框。 */
  field: { value: string };
  /** 寫進 localStorage 的每一筆：鍵、值。 */
  writes: [string, string][];
  /** 這一頁用 createElement 做出來的元素（沒有聲音時的提示是這樣做的）。 */
  created: { textContent?: string }[];
}

/**
 * 用假的 DOM 把這一頁的程式跑起來，像它在站裡被打開那樣：沒有 claude.ai 的東西，沒有存過的進度，也沒有語音。
 * 可以照 data-a 按它的按鈕，看它畫了什麼、往 localStorage 寫了什麼。
 */
function runTrip(html: string, options: { stored?: string; breakHome?: boolean } = {}): TripRun {
  const script = /<script>\n([\s\S]*?)<\/script>/.exec(html)?.[1];
  if (script === undefined) throw new Error('找不到這一頁的程式');
  let screen = '';
  let onClick: ((event: unknown) => void) | undefined;
  const writes: [string, string][] = [];
  const created: { textContent?: string }[] = [];
  const field = { value: '', focus() {} };
  const app = {
    set innerHTML(value: string) {
      screen = value;
    },
    addEventListener(type: string, handler: (event: unknown) => void) {
      if (type === 'click') onClick = handler;
    },
  };
  const sandbox: Record<string, unknown> = {
    document: {
      getElementById: (id: string) => (id === 'app' ? app : id === 'num' ? field : null),
      querySelector: () => null,
      createElement: () => {
        const element: { textContent?: string; setAttribute(): void } = { setAttribute() {} };
        created.push(element);
        return element;
      },
    },
    localStorage: {
      // 之前存過的那一份（options.stored）只在 ski8 這個鍵底下。
      getItem: (key: string) => writes.findLast(([k]) => k === key)?.[1] ?? (key === 'ski8' ? (options.stored ?? null) : null),
      setItem: (key: string, value: string) => void writes.push([key, value]),
    },
    addEventListener() {},
    // 首頁畫完會捲回最上面；讓這一步出錯，就是「首頁畫到一半出錯」。
    scrollTo() {
      if (options.breakHome) throw new Error('畫到一半出錯');
    },
  };
  sandbox.window = sandbox;
  runInContext(script, createContext(sandbox));
  const press = (action: string, data: Record<string, string> = {}) => {
    if (!onClick) throw new Error('這一頁沒有掛上按鈕的處理');
    onClick({ target: { closest: () => ({ dataset: { a: action, ...data } }) } });
  };
  return { api: sandbox.__t as TripApi, screen: () => screen, press, field, writes, created };
}

/** 把某一天的某一步從頭做到完，每一張都按「會」。 */
function playStep(trip: TripRun, day: number, step: number): void {
  trip.press('start', { d: String(day), s: String(step) });
  for (let guard = 0; guard < 500; guard++) {
    const playing = trip.api.P();
    if (!playing) return;
    const card = playing.cards[playing.i] as Card;
    if (card.k === 'look' || card.k === 'listen' || card.k === 'script') trip.press('next');
    else if (card.k === 'num') {
      trip.field.value = String(card.s);
      trip.press('check');
      trip.press('yes');
    } else if (card.k === 'role') {
      // 對話：對方講完換我講，一來一往是一回合；最後對方還有話的話，自己一回合。
      const lines = card.x?.l ?? [];
      const mine = lines.filter((line) => line[0] === 'm').length;
      const closing = lines.at(-1)?.[0] === 't';
      for (let turn = 0; turn < mine; turn++) {
        trip.press('open');
        if (turn < mine - 1 || closing) trip.press('turn');
      }
      trip.press('yes');
    } else {
      trip.press('open');
      trip.press('yes');
    }
  }
  throw new Error(`第 ${day} 天第 ${step + 1} 步做不完`);
}

/** 用到才算，算一次。放在測試裡面叫：檔案不在、或這一頁的程式跑不起來時，是那一條測試失敗，不是整個檔收不起來。 */
function once<T>(make: () => T): () => T {
  let made: { value: T } | undefined;
  return () => (made ??= { value: make() }).value;
}

describe('日文「雪場行前八天」（public/trip/ja/index.html）', () => {
  const bytes = once(() => readFileSync(TRIP_FILE));
  const html = once(() => bytes().toString('utf8'));

  it('登記的就是這一頁', () => {
    expect(registeredPaths()).toContain(TRIP);
  });

  it('原樣：和校對過的那一份一個位元組都不差', () => {
    expect(createHash('sha256').update(bytes()).digest('hex'), CHANGED).toBe(TRIP_SHA256);
  });

  it('不載任何外部資源：沒有 http(s) 網址，也沒有會去抓東西的寫法', () => {
    expect(html()).not.toMatch(/https?:\/\//i);
    // 不寫協定的網址（//example.com/…）。
    expect(html()).not.toMatch(/["'(=]\s*\/\/[a-z0-9]/i);
    expect(html()).not.toMatch(/<(?:link|img|iframe|audio|video|source|embed|object|base)\b/i);
    expect(html()).not.toMatch(/\bsrc\s*=|@import|\burl\(/i);
    expect(html()).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|\bimport\(/);
  });

  it('和站的首頁一樣，標了不給搜尋引擎收錄', () => {
    expect(html()).toContain('<meta name="robots" content="noindex, nofollow">');
    // 站的首頁也是這樣標的；兩邊要一致。
    expect(read('index.html')).toContain('<meta name="robots" content="noindex, nofollow" />');
  });

  it('舊一點的 iPhone 也讀得懂：顏色不用 light-dark()，regex 不往回看', () => {
    // light-dark() 要 iOS 17.5：不認得的手機上，主要的按鈕會變成白底白字。
    expect(html()).not.toMatch(/light-dark\(/);
    // regex 的往回看（lookbehind）要 iOS 16.4：不認得的手機上整段程式載不起來。
    expect(html()).not.toMatch(/\(\?<[=!]/);
  });

  it('不碰站的資料：只用自己的 localStorage 鍵 ski8，沒有 IndexedDB、cookie、快取、Service Worker', () => {
    expect(html()).toContain("const KEY='ski8'");
    const uses = [...html().matchAll(/localStorage\.(\w+)\(([^,)]*)/g)].map((m) => `${m[1]}(${m[2]})`);
    expect(uses.sort()).toEqual(['getItem(KEY)', 'setItem(KEY)']);
    expect(html().match(/localStorage/g)).toHaveLength(2);
    expect(html()).not.toMatch(/indexedDB|sessionStorage|document\.cookie|\bcaches\b|serviceWorker|langapp/);
  });

  it('介面文字沒有站不用的那幾個字，也沒有分數排名', () => {
    expect(html()).not.toMatch(/落後|逾期|補|欠|streak|\bXP\b|連續 ?\d+ ?天|排行/i);
  });

  it('沒有計時、倒數：碰到時間的只有兩處，都不量作答', () => {
    expect(html()).not.toMatch(/setInterval|requestAnimationFrame|performance\.now|countdown|stopwatch|elapsed/i);
    // 按了播放三秒還沒出聲，就提醒看看是不是靜音。
    expect(html().match(/setTimeout/g)).toHaveLength(1);
    // 記存檔的時間，兩份進度合起來時用。
    expect(html().match(/Date\.now|new Date/g)).toEqual(['Date.now']);
    expect(html()).toContain('function save(){S.at=Date.now();');
  });

  describe('在站裡打開', () => {
    /** 把這一頁跑起來，再把八天每一步的卡都抽出來。卡的順序是亂的，哪幾張是固定的。 */
    const trip = once(() => {
      const run = runTrip(html());
      const api = run.api;
      const home = run.screen();
      const shownOn = new Map<string, Set<number>>();
      const dialogueOn = new Map<string, Set<number>>();
      const numbers = new Set<string>();
      const stepsPerDay: number[] = [];
      const cardsPerDay: number[] = [];
      const emptySteps: string[] = [];
      const mark = (map: Map<string, Set<number>>, id: string, day: number) => map.set(id, (map.get(id) ?? new Set<number>()).add(day));
      for (let day = 1; day <= 8; day++) {
        const steps = api.steps(day);
        stepsPerDay.push(steps.length);
        let total = 0;
        for (const step of steps) {
          const cards = step.cards();
          total += cards.length;
          if (cards.length === 0) emptySteps.push(`第 ${day} 天「${step.n}」`);
          for (const card of cards) {
            if (card.k === 'num') numbers.add(String(card.s));
            else if (card.x?.l !== undefined) mark(dialogueOn, card.x.id, day);
            else if (card.x) mark(shownOn, card.x.id, day);
          }
        }
        cardsPerDay.push(total);
      }
      const items = [...api.SAY, ...api.HEAR, ...api.READ];
      const daysOf = (id: string) => [...(shownOn.get(id) ?? [])];
      return { api, home, items, daysOf, dialogueOn, numbers, stepsPerDay, cardsPerDay, emptySteps };
    });

    it('畫得出第 1 天，而且有「回語言練習」連回站的首頁', () => {
      const { home } = trip();
      expect(home).toContain('<h1>雪場行前八天</h1>');
      expect(home).toContain('第 1 天：餐廳');
      const back = /<a class="back" href="([^"]+)">回語言練習<\/a>/.exec(home)?.[1];
      // 加到主畫面的 app 沒有瀏覽器的上一頁按鈕，回站靠的就是這個連結。
      expect(back).toBe('../../');
      // 從登記的位置往上兩層剛好是站的根，不管站放在網域的哪一層。
      for (const base of ['/', '/LanguageLearning/']) {
        const page = new URL(TRIP, `https://example.test${base}`);
        expect(new URL(back as string, page).pathname, base).toBe(base);
      }
    });

    it('程式還沒跑、或跑不起來時，頁面上本來就有一個寫死的「回語言練習」，和程式畫的指到同一個地方', () => {
      // 加到主畫面的 app 沒有上一頁按鈕：程式在這台裝置上跑不起來的話，沒有這個連結就只能整個關掉重開。
      const shell = /<div id="app">([\s\S]*?)<\/div>/.exec(html())?.[1] ?? '';
      const fixed = /<a href="([^"]+)">回語言練習<\/a>/.exec(shell)?.[1];
      expect(fixed).toBe('../../');
      expect(/const SITE=window\.claude\?'':'([^']+)';/.exec(html())?.[1]).toBe(fixed);
    });

    it('存的進度壞掉：照樣畫得出第 1 天和回站的連結，而且載入時什麼都不寫', () => {
      const broken = ['{"v":1,"done":null,"weak":null}', '{"v":1,"done":{"1":"x","9":[0]},"weak":[1],"rate":"fast","at":"now"}', '{"v":2}', '[]', 'null', '不是 JSON'];
      for (const stored of broken) {
        const run = runTrip(html(), { stored });
        expect(run.screen(), stored).toContain('第 1 天：餐廳');
        expect(run.screen(), stored).toContain('<a class="back" href="../../">回語言練習</a>');
        expect(run.writes, stored).toEqual([]);
      }
    });

    it('存的進度是好的：接著上次做到的那一步', () => {
      const run = runTrip(html(), { stored: '{"v":1,"done":{"1":[0]},"weak":{},"rate":1,"at":1}' });
      expect(run.screen()).toContain('接著第 2 步');
      expect(run.writes).toEqual([]);
    });

    it('首頁畫到一半出錯：顯示一句話和回站的連結，不寫任何東西', () => {
      const run = runTrip(html(), { breakHome: true });
      expect(run.screen()).toContain('這一頁現在畫不出來。進度沒有動到。');
      expect(run.screen()).toContain('<a class="btn" href="../../">回語言練習</a>');
      expect(run.writes).toEqual([]);
    });

    it('沒有聲音時的提示：在站裡不叫人改用別的瀏覽器', () => {
      // 從加到主畫面的 app 改用瀏覽器開，會是另一份儲存：進度和離線快取都不在那邊。
      const run = runTrip(html());
      run.press('test');
      const hint = run.created.map((element) => element.textContent ?? '').join('');
      expect(hint).toContain('沒有聽到聲音嗎？');
      expect(hint).toContain('先看著字念也可以練');
      expect(hint).not.toMatch(/Safari|Chrome|瀏覽器/);
    });

    it('做完第 1 天：進度只寫進 ski8 這一個鍵；做完的畫面也有「回語言練習」', () => {
      const run = runTrip(html());
      expect(run.writes).toEqual([]);

      playStep(run, 1, 0);
      expect(run.screen()).toContain('第 1 步好了');
      expect(run.writes.map(([key]) => key)).toEqual(['ski8']);
      const saved = () => JSON.parse(run.writes.at(-1)?.[1] ?? '{}') as { v?: unknown; done?: unknown; weak?: unknown };
      expect([saved().v, saved().done, saved().weak]).toEqual([1, { '1': [0] }, {}]);

      for (const step of [1, 2, 3]) playStep(run, 1, step);
      expect(run.screen()).toContain('第 1 天做完了');
      expect(run.screen()).toContain('<a class="btn" href="../../">回語言練習</a>');
      expect([...new Set(run.writes.map(([key]) => key))]).toEqual(['ski8']);
      expect([saved().v, saved().done, saved().weak]).toEqual([1, { '1': [0, 1, 2, 3] }, {}]);
    });

    it('內容的數量：要說的 36 句、對方會說的 39 句、標示 42 個、對話 11 段，編號不重複', () => {
      const { api, items } = trip();
      expect([api.SAY.length, api.HEAR.length, api.READ.length, api.DLG.length]).toEqual([36, 39, 42, 11]);
      const ids = [...items, ...api.DLG].map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('八天各幾步、各幾張卡，沒有空的步驟', () => {
      const { stepsPerDay, cardsPerDay, emptySteps } = trip();
      expect(stepsPerDay).toEqual([4, 5, 5, 5, 5, 5, 4, 5]);
      // 還沒有任何進度時每天的張數。前幾天的句子隔幾天回來、第 7 天混哪幾天的，改了這裡就會變。
      expect(cardsPerDay).toEqual([47, 59, 58, 77, 81, 78, 79, 129]);
      expect(emptySteps).toEqual([]);
    });

    it('每一句、每一個標示至少出現在三個不同的日子', () => {
      const { items, daysOf } = trip();
      expect(items.filter((x) => daysOf(x.id).length < 3).map((x) => `${x.id}：第 ${daysOf(x.id).join('、')} 天`)).toEqual([]);
    });

    it('要說的和對方會說的，每一句在第 7 或第 8 天都會再出現', () => {
      const { api, daysOf } = trip();
      const spoken = [...api.SAY, ...api.HEAR];
      expect(spoken.filter((x) => !daysOf(x.id).some((day) => day >= 7)).map((x) => x.id)).toEqual([]);
    });

    it('每一段對話至少出現在兩個不同的日子', () => {
      const { api, dialogueOn } = trip();
      expect(api.DLG.filter((d) => (dialogueOn.get(d.id)?.size ?? 0) < 2).map((d) => d.id)).toEqual([]);
    });

    it('八天聽到 48 個不同的數字', () => {
      expect(trip().numbers.size).toBe(48);
    });

    it('每個漢字都有標音，標音的括號都成對', () => {
      const { api, items } = trip();
      const japanese: [string, string][] = [
        ...items.flatMap((x): [string, string][] => [
          [x.id, x.ja],
          ...(x.re ? [[`${x.id} 的回答`, x.re] as [string, string]] : []),
          ...(x.alt ? [[`${x.id} 的另一種說法`, x.alt] as [string, string]] : []),
        ]),
        ...api.DLG.flatMap((d) => d.l.map((line, i): [string, string] => [`${d.id} 第 ${i + 1} 行`, line[1] as string])),
      ];
      expect(japanese.length).toBeGreaterThan(200);
      // 把 {漢字|かな} 拿掉之後，不該還有漢字，也不該剩下落單的括號。
      const bare = japanese.filter(([, text]) => /[\u4e00-\u9fff々{}|]/.test(text.replace(/\{[^{}|]+\|[^{}|]+\}/g, '')));
      expect(bare.map(([where, text]) => `${where}：${text}`)).toEqual([]);
    });
  });
});

// ───────── PWA ─────────

describe('PWA：站內的獨立頁面沒有網路也打得開', () => {
  const config = read('vite.config.ts');
  /** workbox 設定裡的一個陣列，例如 globPatterns: [...]。陣列裡面沒有別的方括號，所以讀到第一個 ] 為止；換行排也讀得到。 */
  const list = (key: string) => new RegExp(`\\b${key}:\\s*\\[([\\s\\S]*?)\\]`).exec(config)?.[1];
  const folders = [...new Set(registeredPaths().map((path) => path.split('/')[0] as string))];

  it('有登記的頁面', () => {
    expect(folders).toEqual(['trip']);
  });

  it('precache 收 html，沒有把這些頁面排除在外', () => {
    expect(list('globPatterns')).toMatch(/\{[^}]*\bhtml\b[^}]*\}/);
    const ignores = list('globIgnores');
    expect(ignores).toBeDefined();
    expect(ignores).not.toMatch(/html/);
    for (const folder of folders) expect(ignores, folder).not.toContain(folder);
  });

  it('導覽到這些頁面所在的資料夾時，Service Worker 不會換成站的 index.html', () => {
    const denylist = list('navigateFallbackDenylist');
    for (const folder of folders) expect(denylist, folder).toContain('`^${escapeRegExp(base)}' + folder + '/`');
  });
});

// 上面三條看的是設定檔的文字。glob 改窄、或設了檔案大小的上限，那一頁會悄悄從離線快取裡不見，
// 設定檔上看不出來；所以建置的最後一步（npm run check:dist）直接看建出來的東西。這裡用假的建置結果試那個檢查。
describe('建置結果的檢查（npm run check:dist）', () => {
  const temps: string[] = [];
  afterAll(() => {
    for (const dir of temps) rmSync(dir, { recursive: true, force: true });
  });

  const PAGE = '<!doctype html><title>page</title>\n';
  /** 建置出來的 Service Worker 裡，和這件事有關的那兩段。 */
  const sw = (precache: string[], denylist: string) =>
    `e.precacheAndRoute([${precache.map((url) => `{url:"${url}",revision:"1"}`).join(',')}],{}),` +
    `e.registerRoute(new e.NavigationRoute(e.createHandlerBoundToURL("index.html"),{denylist:[${denylist}]}))`;
  const GOOD_SW = sw(['index.html', 'trip/ja/index.html'], String.raw`/^\/LanguageLearning\/content\//,/^\/LanguageLearning\/trip\//`);

  /** 一個假的專案：登記表一筆、public/ 裡一頁，加上一份建置結果。null 是不放那個檔。 */
  function project(options: { sw?: string | null; built?: string | null } = {}): [root: string, dist: string] {
    const root = mkdtempSync(join(tmpdir(), 'langapp-dist-'));
    temps.push(root);
    const write = (file: string, text: string) => {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), text);
    };
    write('src/packs/registry.ts', "export const SITE_PAGES: Readonly<Partial<Record<LangId, SitePage>>> = {\n  ja: { path: 'trip/ja/index.html', label: '行前八天' },\n};\n");
    write('public/trip/ja/index.html', PAGE);
    const swText = options.sw === undefined ? GOOD_SW : options.sw;
    if (swText !== null) write('dist/sw.js', swText);
    const built = options.built === undefined ? PAGE : options.built;
    if (built !== null) write('dist/trip/ja/index.html', built);
    return [root, join(root, 'dist')];
  }

  it('那一頁原樣在 dist/、在 precache 清單裡、資料夾在 denylist 裡：沒有問題', () => {
    expect(sitePageDistIssues(...project())).toEqual([]);
    // 站放在網域的根也一樣。
    expect(sitePageDistIssues(...project({ sw: sw(['trip/ja/index.html'], String.raw`/^\/content\//,/^\/trip\//`) }))).toEqual([]);
  });

  it('不在 precache 清單裡：擋下來（沒有網路時會打不開）', () => {
    const issues = sitePageDistIssues(...project({ sw: sw(['index.html'], String.raw`/^\/content\//,/^\/trip\//`) }));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain('precache');
  });

  it('資料夾不在 denylist 裡：擋下來（對不到的網址會變成站的首頁）', () => {
    const issues = sitePageDistIssues(...project({ sw: sw(['index.html', 'trip/ja/index.html'], String.raw`/^\/content\//`) }));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain('navigateFallbackDenylist');
  });

  it('建置結果裡的那一頁和 public/ 的不一樣、或根本沒有：擋下來', () => {
    expect(sitePageDistIssues(...project({ built: PAGE + ' ' }))).toEqual(['trip/ja/index.html：建置結果和 public/ 裡的那一份不一樣']);
    expect(sitePageDistIssues(...project({ built: null }))).toEqual(['trip/ja/index.html：建置結果裡沒有這個檔']);
  });

  it('沒有 Service Worker：擋下來', () => {
    const issues = sitePageDistIssues(...project({ sw: null }));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain('sw.js');
  });
});
