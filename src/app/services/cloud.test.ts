import { describe, expect, it } from 'vitest';
import { GITHUB_API } from '../../cloud/github';
import { CloudError } from '../../cloud/types';
import type { FetchLike } from '../../content/load';
import { parsePrivatePack } from '../../content/schema/private';
import { MemoryStorage } from '../../storage/memory';
import { TEST_KEY as KEY, TEST_REPO as REPO, fakeCloud, privatePack as pack, privateSentence, privateText } from '../../test/cloud-fixtures';
import { DE_DRILL_ITEMS, DE_TEST_DEF, DE_VIEW_ITEMS } from '../../test/de-pack';
import { DE_META, DE_PLAN, SENTENCES, TEXTS } from '../../test/de-fixtures';
import { fixedClock } from '../../test/fixtures';
import { createCloudService, needsSignIn } from './cloud';
import { createContentService } from './content';
import { loadGlossIndex } from './coverage';
import { buildExport } from './transfer';

// 不公開的教材：登入、登出、背景更新，以及和公開內容合在一起。
// 雲端是假的（一個照 GitHub 的樣子回應的 fetch）；句子都是測試用自己編的。

/**
 * 假時鐘用的是本地時間，存下來的是 UTC。換算要用算的，不能寫死：
 * 寫死的話只有在同一個時區才會過（2026-12-31 部署時就是這樣失敗的，GitHub 的電腦是 UTC）。
 */
const SIGNED_IN_AT = '2026-12-31T09:00:00';
const LATER = '2027-01-05T08:00:00';
const utc = (local: string) => new Date(local).toISOString();

function setup() {
  const cloudSide = fakeCloud();
  const storage = new MemoryStorage();
  const clock = fixedClock(SIGNED_IN_AT);
  const cloud = createCloudService({ storage, fetch: cloudSide.fetchImpl, clock, langs: ['de'], validate: async (raw) => parsePrivatePack(raw) });
  return { ...cloudSide, storage, clock, cloud };
}

async function kindOf(work: Promise<unknown>): Promise<string> {
  try {
    await work;
    return 'ok';
  } catch (error) {
    return error instanceof CloudError ? error.kind : `other: ${String(error)}`;
  }
}

describe('不公開的教材：登入與登出', () => {
  it('沒登入：什麼都沒有，也不會去問雲端', async () => {
    const { cloud, calls } = setup();
    expect(await cloud.status()).toEqual({ signedIn: false, repo: undefined, packs: [], checkedAt: undefined, problem: undefined });
    await cloud.refresh();
    await cloud.refresh({ force: true });
    expect(calls).toEqual([]);
    expect(await cloud.stored('de')).toBeUndefined();
  });

  it('登入：讀得到教材才算登入成功；之後這台裝置上就有那一包', async () => {
    const { cloud, calls } = setup();
    const seen: number[] = [];
    cloud.subscribe(() => seen.push(1));
    const status = await cloud.signIn({ repo: `  https://github.com/${REPO}  `, token: ` ${KEY} ` });
    expect(status).toMatchObject({ signedIn: true, repo: REPO, problem: undefined });
    expect(status.packs).toEqual([{ lang: 'de', sentences: 2, texts: 1, words: 0, fetchedAt: utc(SIGNED_IN_AT) }]);
    expect(status.checkedAt).toBe(utc(SIGNED_IN_AT));
    // 直接問教材本身：讀得到它，才算登入成功。
    expect(calls.map((c) => c.url.replace(GITHUB_API, ''))).toEqual([`/repos/${REPO}/contents/de/pack.json`]);
    expect((await cloud.stored('de'))?.pack.items.sentence?.map((s) => s.id)).toEqual(['ps001', 'ps002']);
    expect(seen).toHaveLength(1);
    // 鑰匙不在網址裡，也不在狀態裡。
    expect(calls.every((c) => !c.url.includes(KEY))).toBe(true);
    expect(JSON.stringify(status)).not.toContain(KEY);
  });

  it('鑰匙不對、教材庫讀不到、連不上：登入失敗，什麼都不存', async () => {
    const wrongKey = setup();
    expect(await kindOf(wrongKey.cloud.signIn({ repo: REPO, token: 'some-other-key-of-the-right-shape' }))).toBe('auth');
    expect(await wrongKey.cloud.status()).toMatchObject({ signedIn: false, packs: [] });

    const otherRepo = setup();
    expect(await kindOf(otherRepo.cloud.signIn({ repo: 'someone/else', token: KEY }))).toBe('missing');
    expect(await otherRepo.cloud.stored('de')).toBeUndefined();

    const offline = setup();
    offline.state.online = false;
    expect(await kindOf(offline.cloud.signIn({ repo: REPO, token: KEY }))).toBe('network');
    expect(await offline.cloud.status()).toMatchObject({ signedIn: false });

    // 開鑰匙的時候忘了給 Contents：看得到 repo，讀不到檔。不能變成「已登入、但什麼都沒有」。
    const noContents = setup();
    noContents.state.contentsAllowed = false;
    expect(await kindOf(noContents.cloud.signIn({ repo: REPO, token: KEY }))).toBe('forbidden');
    expect(await noContents.cloud.status()).toMatchObject({ signedIn: false, problem: undefined });
  });

  it('教材庫讀得到、只是還沒放任何教材：登入成功，這台裝置上是空的', async () => {
    const { cloud, state, calls } = setup();
    state.files.de = undefined;
    const status = await cloud.signIn({ repo: REPO, token: KEY });
    expect(status).toMatchObject({ signedIn: true, packs: [], problem: undefined });
    // 檔案是 404 時多問一次 repo，才分得出「還沒放」和「讀不到」。
    expect(calls.map((c) => c.url.replace(GITHUB_API, ''))).toEqual([`/repos/${REPO}/contents/de/pack.json`, `/repos/${REPO}`]);
  });

  it('重新登入沒成功：原本的登入和這台裝置上的教材都維持原樣', async () => {
    const { cloud, state } = setup();
    await cloud.signIn({ repo: REPO, token: KEY });
    state.keyValid = false;
    await cloud.refresh();
    expect(await kindOf(cloud.signIn({ repo: REPO, token: 'another-bad-key-of-the-right-shape' }))).toBe('auth');
    expect(await cloud.status()).toMatchObject({ signedIn: true, repo: REPO, problem: 'auth' });
    expect((await cloud.stored('de'))?.pack.items.sentence).toHaveLength(2);
    // 換成別的教材庫也一樣：沒登入成功就不清掉原本的。
    state.keyValid = true;
    expect(await kindOf(cloud.signIn({ repo: 'someone/else', token: KEY }))).toBe('missing');
    expect(await cloud.status()).toMatchObject({ signedIn: true, repo: REPO });
    expect(await cloud.stored('de')).toBeDefined();
  });

  it('登入時雲端的教材格式壞了：鑰匙是對的，所以算登入成功，說明是教材的問題', async () => {
    const { cloud, state } = setup();
    state.files.de = { etag: '"bad"', body: { hello: 'world' } };
    const status = await cloud.signIn({ repo: REPO, token: KEY });
    expect(status).toMatchObject({ signedIn: true, packs: [], problem: 'content' });
    expect(needsSignIn(status)).toBe(false);
  });

  it('教材庫寫得不像「帳號/名字」、沒貼鑰匙、貼成別的東西：不去問雲端，也不說成連不上', async () => {
    const { cloud, calls } = setup();
    expect(await kindOf(cloud.signIn({ repo: 'just-a-name', token: KEY }))).toBe('missing');
    expect(await kindOf(cloud.signIn({ repo: REPO, token: '   ' }))).toBe('auth');
    // 2026-12-31 實際發生過：貼到中文，瀏覽器不肯送出去，畫面卻說「連不上雲端」。
    expect(await kindOf(cloud.signIn({ repo: REPO, token: '貼上鑰匙' }))).toBe('auth');
    expect(calls).toEqual([]);
  });

  it('登出：鑰匙和這台裝置上的不公開教材一起刪掉；練習的進度不動', async () => {
    const { cloud, storage } = setup();
    await storage.touch({ lang: 'de', day: '2026-12-31', how: 'tick', at: '2026-12-31T01:00:00.000Z' });
    await cloud.signIn({ repo: REPO, token: KEY });
    await cloud.signOut();
    expect(await cloud.status()).toEqual({ signedIn: false, repo: undefined, packs: [], checkedAt: undefined, problem: undefined });
    expect(await cloud.stored('de')).toBeUndefined();
    for (const key of ['cloud.session', 'cloud.pack.de', 'cloud.state']) expect(await storage.getLocal(key), key).toBeUndefined();
    expect(await storage.listTouches('de')).toHaveLength(1);
  });

  it('登出的同時剛好在更新：做完之後這台裝置上沒有留下教材', async () => {
    const { cloud, state } = setup();
    await cloud.signIn({ repo: REPO, token: KEY });
    state.files.de = { etag: '"v2"', body: pack({ updated: '2027-01-05' }) };
    let release = () => {};
    state.hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const refreshing = cloud.refresh();
    const leaving = cloud.signOut();
    state.hold = undefined;
    release();
    await Promise.all([refreshing, leaving]);
    expect(await cloud.stored('de')).toBeUndefined();
    expect((await cloud.status()).signedIn).toBe(false);
  });

  it('有一個請求卡住不回的時候：登出、換一把鑰匙登入都不用等它；它回來了也不算數', async () => {
    const { cloud, state } = setup();
    await cloud.signIn({ repo: REPO, token: KEY });
    let release = () => {};
    state.hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    state.files.de = { etag: '"late"', body: pack({ updated: '2027-01-05' }) };
    const stuck = cloud.refresh();
    // 等它真的送出去了才登出。
    await new Promise((resolve) => setTimeout(resolve, 5));
    await cloud.signOut();
    expect((await cloud.status()).signedIn).toBe(false);

    // 之後的請求不卡了：重新登入也馬上好。
    state.hold = undefined;
    state.files.de = { etag: '"now"', body: pack({ updated: '2027-02-01' }) };
    await cloud.signIn({ repo: REPO, token: KEY });
    expect((await cloud.stored('de'))?.pack.updated).toBe('2027-02-01');

    // 卡住的那一個最後回來：不會蓋掉現在的狀態。
    state.files.de = { etag: '"late"', body: pack({ updated: '2027-01-05' }) };
    release();
    await stuck;
    expect((await cloud.stored('de'))?.pack.updated).toBe('2027-02-01');
  });

  it('重新登入的途中又按了「現在更新」：舊鑰匙的失敗結果晚到，也不會蓋掉剛登入成功的新鑰匙', async () => {
    const storage = new MemoryStorage();
    const clock = fixedClock('2026-12-31T09:00:00');
    const OLD = 'the-old-key-that-got-revoked';
    const gates: { key: string; open(): void }[] = [];
    // 每個請求都停住，由測試決定誰先回來。舊鑰匙是 401，新鑰匙拿得到教材。
    const cloud = createCloudService({
      storage,
      clock,
      langs: ['de'],
      validate: async (raw) => parsePrivatePack(raw),
      fetch: (_url, init) =>
        new Promise((resolve) => {
          const key = String(init.headers.Authorization).replace('Bearer ', '');
          gates.push({
            key,
            open: () =>
              resolve({
                status: key === OLD ? 401 : 200,
                headers: { get: (name) => (name.toLowerCase() === 'etag' ? '"v1"' : null) },
                json: async () => pack(),
              }),
          });
        }),
    });
    await storage.setLocal('cloud.session', { repo: REPO, token: OLD });
    await storage.setLocal('cloud.state', { problem: 'auth' });
    const tick = () => new Promise((resolve) => setTimeout(resolve, 2));

    const signing = cloud.signIn({ repo: REPO, token: KEY });
    const updating = cloud.refresh({ force: true });
    await tick();
    expect(gates.map((g) => g.key).sort()).toEqual([KEY, OLD].sort());
    gates.find((g) => g.key === KEY)?.open();
    await signing;
    gates.find((g) => g.key === OLD)?.open();
    await updating;
    expect(await cloud.status()).toMatchObject({ signedIn: true, problem: undefined });
  });

  it('按登出的同一刻有一個更新開始問：回來之後不會把教材寫回這台裝置', async () => {
    const { cloud, state, storage } = setup();
    await cloud.signIn({ repo: REPO, token: KEY });
    state.files.de = { etag: '"v2"', body: pack({ updated: '2027-01-05' }) };
    const leaving = cloud.signOut();
    const refreshing = cloud.refresh();
    await Promise.all([leaving, refreshing]);
    expect(await cloud.stored('de')).toBeUndefined();
    expect(await storage.getLocal('cloud.pack.de')).toBeUndefined();
    expect((await cloud.status()).signedIn).toBe(false);
  });

  it('沒有登入卻留著一包（另一個分頁登出時剛好在更新）：不拿來用，下次打開就清掉', async () => {
    const { cloud, storage, calls } = setup();
    await storage.setLocal('cloud.pack.de', { etag: '"v1"', fetchedAt: '2026-12-31T01:00:00.000Z', pack: pack() });
    expect(await cloud.stored('de')).toBeUndefined();
    expect((await cloud.status()).packs).toEqual([]);
    await cloud.refresh();
    expect(await storage.getLocal('cloud.pack.de')).toBeUndefined();
    expect(calls).toEqual([]);
  });

  it('換一個教材庫登入：之前那一個的教材不留', async () => {
    const { cloud, state, storage } = setup();
    await cloud.signIn({ repo: REPO, token: KEY });
    // 同一個教材庫重新登入：留著，沒變就不用重抓。
    await cloud.signIn({ repo: REPO, token: KEY });
    expect((await cloud.stored('de'))?.pack.updated).toBe('2026-12-31');
    // 這個假的雲端只認一個教材庫；把存著的改成像是另一個的，再登入原本那個。
    await storage.setLocal('cloud.session', { repo: 'someone/old-one', token: KEY });
    state.files.de = undefined;
    await cloud.signIn({ repo: REPO, token: KEY });
    expect(await cloud.stored('de')).toBeUndefined();
  });

  it('匯出檔裡沒有鑰匙，也沒有整份不公開的教材；練過的句子留在作答紀錄裡；匯入之後登入還在', async () => {
    const { cloud, storage, clock } = setup();
    await cloud.signIn({ repo: REPO, token: KEY });
    // 練過一句：作答紀錄本來就會記正解，那是她自己的紀錄，匯出檔裡會有。
    await storage.recordAnswer({
      attempt: { id: 'a1', lang: 'de', itemId: 'ps001', drill: 'de.sentence', ok: false, typed: '', expected: 'Ein geübter Satz.', at: '2026-12-31T01:00:00.000Z', day: '2026-12-31' },
    });
    const out = await buildExport(storage, clock, 'test');
    expect(out.text).toContain('Ein geübter Satz.');
    expect(out.text).not.toContain(KEY);
    expect(out.text).not.toContain('Der Test Nummer');
    expect(out.text).not.toContain(REPO);
    await storage.importAll(JSON.parse(out.text), 'replace');
    expect(await cloud.status()).toMatchObject({ signedIn: true, repo: REPO });
    expect((await cloud.stored('de'))?.pack.items.text).toHaveLength(1);
  });
});

describe('不公開的教材：在背景更新', () => {
  async function signedIn() {
    const ctx = setup();
    await ctx.cloud.signIn({ repo: REPO, token: KEY });
    ctx.calls.length = 0;
    ctx.clock.set(LATER);
    return ctx;
  }

  it('沒變：帶著上次的版本記號問一次，那一包和它的記號都不變', async () => {
    const { cloud, calls } = await signedIn();
    const before = await cloud.stored('de');
    const status = await cloud.refresh();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers['If-None-Match']).toBe('"v1"');
    expect(await cloud.stored('de')).toEqual(before);
    expect(status).toMatchObject({ checkedAt: utc(LATER), problem: undefined });
  });

  it('有新的：換成新的那一包，記號跟著變', async () => {
    const { cloud, state } = await signedIn();
    const before = await cloud.stored('de');
    state.files.de = { etag: '"v2"', body: pack({ updated: '2027-01-05', week: [], items: { text: [privateText('ptx001', 1), privateText('ptx002', 2)] } }) };
    const status = await cloud.refresh();
    expect(status.packs).toEqual([{ lang: 'de', sentences: 0, texts: 2, words: 0, fetchedAt: utc(LATER) }]);
    const after = await cloud.stored('de');
    expect(after?.stamp).not.toBe(before?.stamp);
    expect(after?.pack.updated).toBe('2027-01-05');
  });

  it('連不上（離線、服務暫停）：照用這台裝置上的那一份，下次再問', async () => {
    const { cloud, state, calls } = await signedIn();
    state.online = false;
    const status = await cloud.refresh();
    expect(status).toMatchObject({ signedIn: true, problem: 'network', checkedAt: utc(SIGNED_IN_AT) });
    expect(status.packs).toHaveLength(1);
    expect(needsSignIn(status)).toBe(false);
    expect((await cloud.stored('de'))?.pack.items.sentence).toHaveLength(2);
    state.online = true;
    calls.length = 0;
    expect(await cloud.refresh()).toMatchObject({ problem: undefined, checkedAt: utc(LATER) });
    expect(calls).toHaveLength(1);
  });

  it('鑰匙失效：照用裝置上的那一份；之後不再自己去問，要重新登入或按按鈕才問', async () => {
    const { cloud, state, calls } = await signedIn();
    state.keyValid = false;
    const status = await cloud.refresh();
    expect(status).toMatchObject({ signedIn: true, problem: 'auth' });
    expect(needsSignIn(status)).toBe(true);
    expect((await cloud.stored('de'))?.pack.items.sentence).toHaveLength(2);
    calls.length = 0;
    await cloud.refresh();
    await cloud.refresh();
    expect(calls).toEqual([]);
    await cloud.refresh({ force: true });
    expect(calls).toHaveLength(1);
    // 換一把有效的鑰匙重新登入就好了。
    state.keyValid = true;
    expect(await cloud.signIn({ repo: REPO, token: KEY })).toMatchObject({ signedIn: true, problem: undefined });
    expect(needsSignIn(await cloud.status())).toBe(false);
  });

  it('整個教材庫讀不到了（被刪掉、鑰匙被收回這個 repo 的權限）：要重新登入；裝置上的那一份先留著', async () => {
    const { cloud, state } = await signedIn();
    state.repoReadable = false;
    const status = await cloud.refresh();
    expect(status.problem).toBe('missing');
    expect(needsSignIn(status)).toBe(true);
    expect(await cloud.stored('de')).toBeDefined();
  });

  it('教材庫還在，只是這個語言的檔拿掉了：這台裝置上的也跟著拿掉', async () => {
    const { cloud, state } = await signedIn();
    state.files.de = undefined;
    const status = await cloud.refresh();
    expect(status).toMatchObject({ signedIn: true, problem: undefined, packs: [] });
    expect(await cloud.stored('de')).toBeUndefined();
  });

  it('雲端的內容壞了：不套用，留著上一份', async () => {
    const { cloud, state } = await signedIn();
    const before = await cloud.stored('de');
    for (const body of [{ hello: 'world' }, { ...pack(), items: { sentence: [{ id: 'ps001' }] } }, { ...pack(), lang: 'es' }, [1, 2, 3]]) {
      state.files.de = { etag: `"bad-${JSON.stringify(body).length}"`, body };
      const status = await cloud.refresh();
      expect(status.problem, JSON.stringify(body).slice(0, 40)).toBe('content');
      expect(needsSignIn(status)).toBe(false);
      expect(await cloud.stored('de')).toEqual(before);
    }
    // 修好之後就換成新的。
    state.files.de = { etag: '"v3"', body: pack({ updated: '2027-01-06' }) };
    expect((await cloud.refresh()).problem).toBeUndefined();
    expect((await cloud.stored('de'))?.pack.updated).toBe('2027-01-06');
  });

  it('雲端的那一包格式比程式新：不套用，說明是版本的關係', async () => {
    const { cloud, state } = await signedIn();
    state.files.de = { etag: '"v9"', body: { ...pack(), version: 2, somethingNew: true } };
    expect((await cloud.refresh()).problem).toBe('version');
    expect((await cloud.stored('de'))?.pack.version).toBe(1);
  });

  it('同時叫兩次只問一輪；更新完會通知', async () => {
    const { cloud, calls } = await signedIn();
    let notified = 0;
    cloud.subscribe(() => notified++);
    await Promise.all([cloud.refresh(), cloud.refresh(), cloud.refresh()]);
    expect(calls).toHaveLength(1);
    expect(notified).toBe(1);
  });

  it('手機鎖螢幕時請求斷了：回來又問一次的話，斷掉的那一個失敗之後會再問一次', async () => {
    const { cloud, state, calls } = await signedIn();
    let release = () => {};
    state.hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    state.online = false;
    const first = cloud.refresh();
    await new Promise((resolve) => setTimeout(resolve, 2));
    // 回到前景：又叫了幾次，接到的是同一個還沒回來的請求。
    const joined = [cloud.refresh(), cloud.refresh()];
    expect(calls).toHaveLength(1);
    // 那一個斷掉了；這時候其實已經連得上。
    state.hold = undefined;
    release();
    setTimeout(() => void (state.online = true), 0);
    state.online = false;
    await Promise.resolve();
    state.files.de = { etag: '"v2"', body: pack({ updated: '2027-01-05' }) };
    await Promise.all([first, ...joined]);
    // 多問的只有一次，不會一直重試。
    expect(calls.length).toBeLessThanOrEqual(2);
    expect(calls).toHaveLength(2);
  });

  it('連不上、而且沒有人再叫：只問一次，不會自己一直重試', async () => {
    const { cloud, state, calls } = await signedIn();
    state.online = false;
    await cloud.refresh();
    expect(calls).toHaveLength(1);
  });

  it('存著的東西形狀不對（之後格式改版）：當作沒有，重抓', async () => {
    const { cloud, storage, calls } = await signedIn();
    await storage.setLocal('cloud.pack.de', { etag: '"v1"', fetchedAt: '2026-12-31T01:00:00.000Z', pack: { format: 'something-else' } });
    expect(await cloud.stored('de')).toBeUndefined();
    await cloud.refresh();
    expect(calls[0]?.headers['If-None-Match']).toBeUndefined();
    expect((await cloud.stored('de'))?.pack.items.sentence).toHaveLength(2);
  });
});

describe('內容：公開的加上這台裝置上的不公開那一包', () => {
  /** 公開的 pack.json：這裡給它一個小的核心集，才看得出不公開的名單排在哪裡。 */
  const META = { ...DE_META, core: { limit: 6, ids: ['s001', 'c001', 'v001'] } };
  const FILES: Record<string, unknown> = {
    'de/pack.json': META,
    'de/plan.json': DE_PLAN,
    'de/nouns.json': DE_DRILL_ITEMS.noun,
    'de/verbs.json': DE_DRILL_ITEMS.verb,
    'de/cases.json': DE_DRILL_ITEMS.case,
    'de/orders.json': DE_DRILL_ITEMS.order,
    'de/times.json': DE_DRILL_ITEMS.time,
    'de/numbers.json': DE_DRILL_ITEMS.number,
    'de/sentences.json': SENTENCES,
    'de/grammar.json': DE_VIEW_ITEMS.grammar,
    'de/errors.json': DE_VIEW_ITEMS.error,
    'de/texts.json': TEXTS,
    'de/words.json': DE_VIEW_ITEMS.word,
  };
  const publicFetch = (log: string[] = []): FetchLike => async (url) => {
    log.push(url);
    const hit = Object.entries(FILES).find(([path]) => url.endsWith(path));
    if (!hit) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => hit[1] };
  };

  function site() {
    const ctx = setup();
    const log: string[] = [];
    const content = createContentService('/', publicFetch(log), async () => DE_TEST_DEF, ctx.cloud);
    return { ...ctx, content, log };
  }

  it('沒登入：就是公開的內容', async () => {
    const { content } = site();
    const loaded = await content.load('de');
    expect(loaded.itemsOf('sentence')).toHaveLength(SENTENCES.length);
    expect(loaded.meta.core).toEqual(META.core);
    expect(loaded.lead).toEqual([]);
    expect(await content.loadItems('de', 'text')).toHaveLength(TEXTS.length);
  });

  it('登入之後：句子、文章合進同一個地方；核心名單排在公開的前面；這週的對話帶出來', async () => {
    const { content, cloud } = site();
    await cloud.signIn({ repo: REPO, token: KEY });
    const loaded = await content.load('de');
    expect(loaded.itemsOf('sentence').map((s) => s.id)).toEqual([...SENTENCES.map((s) => s.id), 'ps001', 'ps002']);
    expect(loaded.byId.get('ps001')).toMatchObject({ source: 'textbook' });
    expect(loaded.lead).toEqual(['ptx001']);
    expect(loaded.meta.core).toEqual({ limit: 6, ids: ['ps001', 's001', 'c001', 'v001'] });
    // 其他設定原樣。
    expect(loaded.meta.themes).toEqual(META.themes);
    const texts = await content.loadItems('de', 'text');
    expect(texts.map((t) => t.id)).toEqual([...TEXTS.map((t) => t.id), 'ptx001']);
  });

  it('內容沒換的時候，拿到的是同一個物件；公開的檔不會重抓', async () => {
    const { content, cloud, log } = site();
    await cloud.signIn({ repo: REPO, token: KEY });
    const first = await content.load('de');
    const texts = await content.loadItems('de', 'text');
    await cloud.refresh();
    expect(await content.load('de')).toBe(first);
    expect(await content.loadItems('de', 'text')).toBe(texts);
    expect(log.filter((url) => url.endsWith('de/sentences.json'))).toHaveLength(1);
    expect(log.filter((url) => url.endsWith('de/texts.json'))).toHaveLength(1);
  });

  it('抓到新的一包、或登出：下一次載入就換了，不用重新整理', async () => {
    const { content, cloud, state, clock } = site();
    await cloud.signIn({ repo: REPO, token: KEY });
    const first = await content.load('de');
    state.files.de = { etag: '"v2"', body: pack({ week: ['ptx002'], core: [], items: { text: [privateText('ptx001', 1), privateText('ptx002', 2)] } }) };
    clock.set('2027-01-05T08:00:00');
    await cloud.refresh();
    const second = await content.load('de');
    expect(second).not.toBe(first);
    expect(second.lead).toEqual(['ptx002']);
    expect(second.itemsOf('sentence')).toHaveLength(SENTENCES.length);
    expect((await content.loadItems('de', 'text')).map((t) => t.id).slice(-2)).toEqual(['ptx001', 'ptx002']);

    await cloud.signOut();
    const third = await content.load('de');
    expect(third.lead).toEqual([]);
    expect((await content.loadItems('de', 'text')).map((t) => t.id)).toEqual(TEXTS.map((t) => t.id));
    expect(third.byId.has('ps001')).toBe(false);
  });

  it('雲端卡住的時候，內容照樣馬上載得出來', async () => {
    const { content, cloud, state } = site();
    await cloud.signIn({ repo: REPO, token: KEY });
    // 之後的每個請求都停住不回。
    state.hold = new Promise<void>(() => {});
    void cloud.refresh();
    const loaded = await content.load('de');
    expect(loaded.itemsOf('sentence').some((s) => s.id === 'ps001')).toBe(true);
    expect((await content.loadItems('de', 'text')).some((t) => t.id === 'ptx001')).toBe(true);
  });

  it('不公開的那一包和公開的 id 撞在一起：用公開的那一筆', async () => {
    const { content, cloud, state } = site();
    const clash = { ...privateSentence('ps001', 1), id: SENTENCES[0]?.id as string, text: 'Das ist nicht das Original.' };
    state.files.de = { etag: '"v2"', body: pack({ core: [], week: [], items: { sentence: [clash, privateSentence('ps002', 2)] } }) };
    await cloud.signIn({ repo: REPO, token: KEY });
    const loaded = await content.load('de');
    expect(loaded.byId.get(clash.id)).toEqual(SENTENCES[0]);
    expect(loaded.itemsOf('sentence')).toHaveLength(SENTENCES.length + 1);
  });

  it('點字註解的詞條跟著內容換：登入前後不是同一份', async () => {
    const { content, cloud } = site();
    const before = await loadGlossIndex(content, 'de');
    expect(await loadGlossIndex(content, 'de')).toBe(before);
    await cloud.signIn({ repo: REPO, token: KEY });
    const after = await loadGlossIndex(content, 'de');
    expect(after).not.toBe(before);
    expect(await loadGlossIndex(content, 'de')).toBe(after);
  });
});
