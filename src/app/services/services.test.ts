import { describe, expect, it, vi } from 'vitest';
import { ContentError, checkPackMeta, contentUrl, fetchContent, type FetchLike } from '../../content/load';
import { GERMAN_VOICES, createMockSpeech } from '../../speech/mock';
import { createTts } from '../../speech/tts';
import { MemoryStorage } from '../../storage/memory';
import { state } from '../../storage/contract';
import { TEST_DEF, TEST_META, TEST_NOUNS, TEST_PLAN, counterIds, fixedClock, rightAnswer, testPack, testRng } from '../../test/fixtures';
import { hashFor, parseHash } from '../router';
import { createContentService } from './content';
import { prepareRound, type RoundSession } from './round';
import { chooseVoice, ensureDefaultVoice, otherVoicesInUse, speakOptions, voiceInUse } from './speech';
import { scopeRows, summarizeLang } from './summary';
import { buildExport, readImport } from './transfer';
import { DEFAULT_SETTINGS } from '../../core/types';

function fakeFetch(files: Record<string, unknown>, log: string[] = []): FetchLike {
  return async (url) => {
    log.push(url);
    const hit = Object.entries(files).find(([path]) => url.endsWith(path));
    if (!hit) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => hit[1] };
  };
}

describe('內容的網址與載入', () => {
  it('網址從 BASE_URL 組出來，子路徑也對', () => {
    expect(contentUrl('/', 'de', 'nouns')).toBe('/content/de/nouns.json');
    expect(contentUrl('/LanguageLearning/', 'de', 'pack')).toBe('/LanguageLearning/content/de/pack.json');
    expect(contentUrl('/LanguageLearning', 'de', 'pack')).toBe('/LanguageLearning/content/de/pack.json');
  });

  it('每次都跟伺服器確認有沒有新版（no-cache）', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200, json: async () => [] }));
    await fetchContent('/', 'de', 'nouns', fetchImpl);
    expect(fetchImpl).toHaveBeenCalledWith('/content/de/nouns.json', { cache: 'no-cache' });
  });

  it('沒有網路、也沒有離線版本：說清楚', async () => {
    const offline: FetchLike = async () => {
      throw new TypeError('Failed to fetch');
    };
    await expect(fetchContent('/', 'de', 'nouns', offline)).rejects.toMatchObject({ kind: 'network' });
    await expect(fetchContent('/', 'de', 'nope', fakeFetch({}))).rejects.toBeInstanceOf(ContentError);
  });

  it('內容格式比程式新：請使用者更新', () => {
    expect(() => checkPackMeta({ ...TEST_META, schemaVersion: 2 }, 'de')).toThrow(/更新|重新整理/);
    expect(() => checkPackMeta({ ...TEST_META, schemaVersion: 0 }, 'de')).toThrow(ContentError);
    expect(() => checkPackMeta({ ...TEST_META, lang: 'es' }, 'de')).toThrow(ContentError);
    expect(() => checkPackMeta(null, 'de')).toThrow(ContentError);
    expect(checkPackMeta(TEST_META, 'de')).toBe(TEST_META);
  });

  it('只載有練習在用的型態，而且只載一次', async () => {
    const log: string[] = [];
    const files = { 'de/pack.json': TEST_META, 'de/plan.json': TEST_PLAN, 'de/nouns.json': TEST_NOUNS };
    const service = createContentService('/base/', fakeFetch(files, log), async () => TEST_DEF);
    const pack = await service.load('de');
    expect(log.sort()).toEqual(['/base/content/de/nouns.json', '/base/content/de/pack.json', '/base/content/de/plan.json']);
    expect(pack.itemsOf('noun')).toHaveLength(TEST_NOUNS.length);
    expect(pack.itemsOf('verb')).toEqual([]);
    expect(pack.byId.get('n001')?.id).toBe('n001');
    expect(pack.plan?.segments).toHaveLength(2);

    await service.load('de');
    expect(log).toHaveLength(3);
  });

  it('載入失敗不會卡住：下次再試', async () => {
    let online = false;
    const files = { 'de/pack.json': TEST_META, 'de/plan.json': TEST_PLAN, 'de/nouns.json': TEST_NOUNS };
    const fetchImpl: FetchLike = async (url, init) => {
      if (!online) throw new TypeError('offline');
      return fakeFetch(files)(url, init);
    };
    const service = createContentService('/', fetchImpl, async () => TEST_DEF);
    await expect(service.load('de')).rejects.toMatchObject({ kind: 'network' });
    online = true;
    expect((await service.load('de')).itemsOf('noun')).toHaveLength(TEST_NOUNS.length);
  });
});

describe('首頁上的數字', () => {
  it('到期數只算有練習可出的題；不算逾期幾天', async () => {
    const storage = new MemoryStorage();
    const pack = testPack();
    await storage.setItemState(state('n001', { due: '2026-12-01', status: 'weak', reps: 0 })); // 逾期很久，也只算 1
    await storage.setItemState(state('n002', { due: '2026-12-30' }));
    await storage.setItemState(state('n003', { due: '2026-12-31' })); // 還沒到期
    await storage.setItemState(state('c002', { due: '2026-12-01', status: 'weak', reps: 0 })); // 格填空還沒有練習
    await storage.setItemState(state('n001', { lang: 'es', due: '2026-12-01' })); // 別的語言

    const summary = await summarizeLang(storage, pack, '2026-12-30');
    expect(summary.due).toBe(2);
    expect(summary.segmentTitle).toBe('第一段');
    // 第一段是家具 6 題，3 題已經有紀錄。
    expect(summary.fresh).toBe(3);
  });

  it('各範圍練了幾題、弱幾題', async () => {
    const storage = new MemoryStorage();
    const pack = testPack();
    await storage.setItemState(state('n001', { status: 'weak', reps: 0 }));
    await storage.setItemState(state('n002'));
    await storage.setItemState(state('n013', { status: 'weak', reps: 0 }));
    const summary = await summarizeLang(storage, pack, '2026-12-30');
    const rows = scopeRows(pack, TEST_DEF.drills[0]!, summary.states);
    expect(rows.map((r) => [r.label, r.practiced, r.total, r.weak])).toEqual([
      ['全部', 3, 14, 2],
      ['家具', 2, 6, 1],
      ['食物', 0, 6, 0],
      ['職業', 1, 2, 1],
    ]);
    expect(rows[1]?.scope).toEqual({ drill: 'de.noun', where: { theme: 'furniture' } });
  });

  it('數字裡沒有 streak、分數、落後幾天這類東西', async () => {
    const summary = await summarizeLang(new MemoryStorage(), testPack(), '2026-12-30');
    expect(Object.keys(summary).sort()).toEqual(['due', 'fresh', 'segmentTitle', 'states']);
  });
});

describe('每個語言用哪個聲音：站挑的預設，和使用者自己選的', () => {
  const hints = TEST_DEF.speech;
  const EDDY = 'uri:Eddy (Deutsch (Deutschland))';
  const ROBOTS = [
    { name: 'Eddy (Deutsch (Deutschland))', lang: 'de-DE' },
    { name: 'Flo (Deutsch (Deutschland))', lang: 'de-DE' },
  ];
  /** 只屬於這台裝置的那一筆：使用者自己選的是哪一個。 */
  const chosen = (storage: MemoryStorage) => storage.getLocal('voiceChosen');

  it('第一次：挑一個存進設定；這不算使用者自己選的', async () => {
    const storage = new MemoryStorage();
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Anna' });
    expect(await chosen(storage)).toBeUndefined();
  });

  it('存著的是人聲、沒有更好的：留著，不會因為偏好名單上有別的名字就換', async () => {
    const storage = new MemoryStorage();
    await storage.patchSettings({ voices: { de: 'uri:Markus' } });
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    // Markus 在測試語言包的迴避名單上，Anna 在偏好名單上；兩個一樣是這個地區的一般聲音，所以不換。
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Markus');
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Markus');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Markus' });
  });

  it('存的 voice 不在這台裝置上（例如從別台匯入設定）：用挑到的念，存著的不蓋掉', async () => {
    const storage = new MemoryStorage();
    await storage.patchSettings({ voices: { de: 'uri:別台的', ja: 'uri:Kyoko' } });
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:別台的', ja: 'uri:Kyoko' });
  });

  it('存著的是機械聲、這台裝置上有人聲：換成人聲', async () => {
    const storage = new MemoryStorage();
    await storage.patchSettings({ voices: { de: EDDY } });
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Anna' });
    expect(await chosen(storage)).toBeUndefined();
  });

  it('使用者在設定頁自己選的機械聲：站不換掉它，每次都一樣', async () => {
    const storage = new MemoryStorage();
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    await ensureDefaultVoice(storage, tts, 'de', hints);
    await chooseVoice(storage, 'de', EDDY);
    expect((await storage.getSettings()).voices).toEqual({ de: EDDY });
    expect(await chosen(storage)).toEqual({ de: EDDY });
    for (let i = 0; i < 3; i++) expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe(EDDY);
    expect((await storage.getSettings()).voices).toEqual({ de: EDDY });
  });

  it('剛挑完預設、使用者馬上自己選：後面那一個算數（兩個寫入排著做）', async () => {
    const storage = new MemoryStorage();
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    const first = ensureDefaultVoice(storage, tts, 'de', hints);
    const second = chooseVoice(storage, 'de', EDDY);
    await Promise.all([first, second]);
    expect((await storage.getSettings()).voices).toEqual({ de: EDDY });
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe(EDDY);
  });

  it('設定裡的機械聲不是在這台裝置選的（覆蓋匯入舊備份、或以前存下來的）：照樣換成人聲，幾次都會', async () => {
    const storage = new MemoryStorage();
    const tts = createTts(createMockSpeech([...GERMAN_VOICES, { name: 'Flo (Deutsch (Deutschland))', lang: 'de-DE' }]).env);
    await chooseVoice(storage, 'de', EDDY);
    // 匯入把設定整份換掉：裡面是另一個機械聲。這台裝置記的「自己選的」是 Eddy，不是它。
    await storage.patchSettings({ voices: { de: 'uri:Flo (Deutsch (Deutschland))' } });
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    await storage.patchSettings({ voices: { de: 'uri:Flo (Deutsch (Deutschland))' } });
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Anna' });
  });

  it('這台裝置上這個語言只有機械聲：這一次用它念，但不存；之後有了人聲才存', async () => {
    const storage = new MemoryStorage();
    const mock = createMockSpeech(ROBOTS);
    const tts = createTts(mock.env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe(EDDY);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe(EDDY);
    expect((await storage.getSettings()).voices).toEqual({});
    mock.setVoices([...ROBOTS, { name: 'Anna', lang: 'de-DE' }]);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Anna' });
  });

  it('聲音的清單有一次不完整（只看得到機械聲）：存著的人聲不會被蓋掉，清單回來就照舊', async () => {
    const storage = new MemoryStorage();
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    mock.setVoices(ROBOTS);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe(EDDY);
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Anna' });
    mock.setVoices(GERMAN_VOICES);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Anna' });
  });

  it('使用者自己選的聲音一時不在清單上：先用挑到的念，選的那一個留著', async () => {
    const storage = new MemoryStorage();
    const mock = createMockSpeech(GERMAN_VOICES);
    const tts = createTts(mock.env);
    await chooseVoice(storage, 'de', 'uri:Markus');
    mock.setVoices(GERMAN_VOICES.filter((v) => v.name !== 'Markus'));
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Markus' });
    expect(await chosen(storage)).toEqual({ de: 'uri:Markus' });
    mock.setVoices(GERMAN_VOICES);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Markus');
  });

  it('下載了品質更好的版本：站挑的預設自己換過去；使用者自己選的不換', async () => {
    const compact = { name: 'Anna', lang: 'de-DE', voiceURI: 'com.apple.voice.compact.de-DE.Anna' };
    // 名字是照系統的語言顯示的，這裡故意用認不出來的寫法：靠的是識別碼中間那一段。
    const enhanced = { name: 'Anna（比較好的）', lang: 'de-DE', voiceURI: 'com.apple.voice.enhanced.de-DE.Anna' };
    const storage = new MemoryStorage();
    const mock = createMockSpeech([compact]);
    const tts = createTts(mock.env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe(compact.voiceURI);
    mock.setVoices([compact, enhanced]);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe(enhanced.voiceURI);
    expect((await storage.getSettings()).voices).toEqual({ de: enhanced.voiceURI });

    // 自己選回一般的那一個：之後不再換。
    await chooseVoice(storage, 'de', compact.voiceURI);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe(compact.voiceURI);
    expect((await storage.getSettings()).voices).toEqual({ de: compact.voiceURI });
  });

  it('存著的是別的地區的聲音、現在有對的地區的人聲：換過去', async () => {
    const storage = new MemoryStorage();
    await storage.patchSettings({ voices: { de: 'uri:Leonie' } });
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Anna' });
  });

  it('一個語言換了，不影響另一個語言', async () => {
    const storage = new MemoryStorage();
    await storage.patchSettings({ voices: { de: 'uri:Markus', fr: 'uri:Eddy (French (France))' } });
    const tts = createTts(createMockSpeech([...GERMAN_VOICES, { name: 'Eddy (French (France))', lang: 'fr-FR' }, { name: 'Thomas', lang: 'fr-FR' }]).env);
    await ensureDefaultVoice(storage, tts, 'de', hints);
    expect(await ensureDefaultVoice(storage, tts, 'fr', { locale: 'fr-FR', prefer: ['Thomas'], sample: 'Bonjour' })).toBe('uri:Thomas');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Markus', fr: 'uri:Thomas' });
    // 自己選的也是一個語言一筆。
    await chooseVoice(storage, 'de', 'uri:Anna');
    await chooseVoice(storage, 'fr', 'uri:Eddy (French (France))');
    expect(await chosen(storage)).toEqual({ de: 'uri:Anna', fr: 'uri:Eddy (French (France))' });
  });

  it('自己選的那一筆：設定沒寫成功就不記；存著的是怪東西就當成沒有', async () => {
    const storage = new MemoryStorage();
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    const patch = storage.patchSettings.bind(storage);
    storage.patchSettings = () => Promise.reject(new Error('寫不進去'));
    await expect(chooseVoice(storage, 'de', EDDY)).rejects.toThrow('寫不進去');
    expect(await chosen(storage)).toBeUndefined();
    storage.patchSettings = patch;

    // 前一次失敗不擋後面的。
    await storage.patchSettings({ voices: { de: EDDY } });
    await storage.setLocal('voiceChosen', ['不是這個形狀']);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    await storage.patchSettings({ voices: { de: EDDY } });
    await storage.setLocal('voiceChosen', { de: 42 });
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
  });

  it('voice 清單還沒載入：先不挑，也不亂存', async () => {
    const storage = new MemoryStorage();
    const tts = createTts(createMockSpeech([]).env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBeUndefined();
    expect((await storage.getSettings()).voices).toEqual({});
  });

  it('voiceInUse：設定頁顯示的就是念的時候會用的那一個', () => {
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    const voices = tts.voices('de-DE');
    expect(voiceInUse(voices, 'uri:Markus', hints)?.name).toBe('Markus');
    expect(voiceInUse(voices, undefined, hints)?.name).toBe('Anna');
    expect(voiceInUse(voices, 'uri:別台的', hints)?.name).toBe('Anna');
    expect(voiceInUse([], 'uri:Anna', hints)).toBeUndefined();
  });

  it('speakOptions 帶語言、語速、選定的 voice，加上名字的線索（選定的不能用時照它挑）', () => {
    const settings = { ...DEFAULT_SETTINGS, rate: 0.75 as const, voices: { de: 'uri:Anna' } };
    expect(speakOptions(settings, 'de', hints)).toMatchObject({ locale: 'de-DE', voiceUri: 'uri:Anna', rate: 0.75 });
    expect(speakOptions(settings, 'de', hints).hints).toEqual({ prefer: hints.prefer, avoid: hints.avoid });
    // 這個語言還沒有存 voice：沒有指定的，念的時候就靠線索。
    expect(speakOptions(DEFAULT_SETTINGS, 'de', hints).voiceUri).toBeUndefined();
  });

  // 對話裡每個人一個聲音：只有語言包列了其他說話者的聲音（speech.cast）的語言才有，現在是英文。
  const EN_HINTS = { locale: 'en-GB', prefer: ['Daniel'], cast: ['Samantha', 'Karen'], sample: 'Hello' };

  it('speakOptions 的第幾個說話者：語言包有列才帶，而且第 1 個起才帶', () => {
    expect(speakOptions(DEFAULT_SETTINGS, 'en', EN_HINTS, 1)).toMatchObject({ locale: 'en-GB', cast: ['Samantha', 'Karen'], slot: 1 });
    expect(speakOptions(DEFAULT_SETTINGS, 'en', EN_HINTS, 2)).toMatchObject({ slot: 2 });
    // 主要的聲音（第 0 個、或沒給）：和不分聲音的語言一樣，什麼都不多帶。
    for (const slot of [undefined, 0]) {
      const options = speakOptions(DEFAULT_SETTINGS, 'en', EN_HINTS, slot);
      expect(Object.keys(options).sort()).toEqual(['hints', 'locale', 'rate', 'voiceUri']);
    }
  });

  it('沒有列其他說話者的語言（德文、法文）：多給一個號碼，出來的和沒給一模一樣', () => {
    const settings = { ...DEFAULT_SETTINGS, voices: { de: 'uri:Anna' } };
    for (const slot of [0, 1, 2]) expect(speakOptions(settings, 'de', hints, slot)).toEqual(speakOptions(settings, 'de', hints));
    expect(Object.keys(speakOptions(settings, 'de', hints, 1)).sort()).toEqual(['hints', 'locale', 'rate', 'voiceUri']);
  });

  it('otherVoicesInUse：設定頁寫的是對話裡其他人會用的聲音，不含主要的那一個', () => {
    const english = [
      { name: 'Albert', lang: 'en-US' },
      { name: 'Daniel', lang: 'en-GB' },
      { name: 'Eddy (English (UK))', lang: 'en-GB' },
      { name: 'Karen', lang: 'en-AU' },
      { name: 'Moira', lang: 'en-IE' },
      { name: 'Samantha', lang: 'en-US' },
    ];
    const voices = createTts(createMockSpeech(english).env).voices('en-GB');
    const names = (saved?: string, others?: number) => otherVoicesInUse(voices, saved, EN_HINTS, others).map((v) => v.name);
    expect(names()).toEqual(['Samantha', 'Karen']);
    expect(names(undefined, 1)).toEqual(['Samantha']);
    // 使用者自己選了 Samantha：她是主要的聲音。名單上剩下的是 Karen，再來照清單的順序（英式的 Daniel 排最前面）。
    expect(names('uri:Samantha')).toEqual(['Karen', 'Daniel']);
    // 只有兩個人聲：輪回來的不重複列。
    const two = createTts(createMockSpeech([{ name: 'Daniel', lang: 'en-GB' }, { name: 'Samantha', lang: 'en-US' }]).env).voices('en-GB');
    expect(otherVoicesInUse(two, undefined, EN_HINTS).map((v) => v.name)).toEqual(['Samantha']);
    // 只有一個人聲、或這個語言沒有聲音：空的。
    const one = createTts(createMockSpeech([{ name: 'Daniel', lang: 'en-GB' }, { name: 'Albert', lang: 'en-US' }]).env).voices('en-GB');
    expect(otherVoicesInUse(one, undefined, EN_HINTS)).toEqual([]);
    expect(otherVoicesInUse([], undefined, EN_HINTS)).toEqual([]);
    // 語言包沒有列：不管裝置上有幾個聲音都是空的。
    expect(otherVoicesInUse(createTts(createMockSpeech(GERMAN_VOICES).env).voices('de-DE'), undefined, hints)).toEqual([]);
  });
});

describe('匯出檔', () => {
  it('檔名帶日期；內容讀回來會過驗證', async () => {
    const storage = new MemoryStorage();
    const clock = fixedClock('2026-12-30T09:00:00');
    const session = (await prepareRound({ storage, clock, rng: testRng(), newId: counterIds() }, testPack(), { kind: 'due' })) as RoundSession;
    // 第一題是新題，答錯：只有作答紀錄（fresh），沒有狀態。第二題答對：有狀態。
    await session.answer('der Quatsch').saved;
    session.next();
    const second = TEST_NOUNS.find((n) => n.id === session.current?.question.itemId);
    await session.answer(rightAnswer(second as (typeof TEST_NOUNS)[number])).saved;

    const out = await buildExport(storage, clock, '0.1.0 (test)');
    expect(out.filename).toBe('langapp-2026-12-30.json');
    const parsed = await readImport(out.text);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.file.appVersion).toBe('0.1.0 (test)');
      expect(parsed.file.data.attempts).toHaveLength(2);
      expect(parsed.file.data.attempts.filter((a) => a.fresh)).toHaveLength(1);
      expect(parsed.file.data.itemStates).toHaveLength(1);
    }
  });

  it('不是匯出檔會被擋下來', async () => {
    expect(await readImport('{"statuses":{}}')).toMatchObject({ ok: false, reason: 'not-export' });
  });
});

describe('路由', () => {
  it('parseHash：路徑和查詢參數', () => {
    expect(parseHash('')).toEqual({ path: [], query: {} });
    expect(parseHash('#/')).toEqual({ path: [], query: {} });
    expect(parseHash('#/de')).toEqual({ path: ['de'], query: {} });
    expect(parseHash('#/de/round?src=due')).toEqual({ path: ['de', 'round'], query: { src: 'due' } });
    expect(parseHash('#/de/round?drill=de.noun&theme=furniture,objects')).toEqual({
      path: ['de', 'round'],
      query: { drill: 'de.noun', theme: 'furniture,objects' },
    });
  });

  it('中文和特殊字元會正確編碼、解碼', () => {
    const hash = hashFor(['de', 'grammar'], { family: '語序', q: 'a&b=c' });
    expect(hash.startsWith('#/de/grammar?')).toBe(true);
    expect(parseHash(hash)).toEqual({ path: ['de', 'grammar'], query: { family: '語序', q: 'a&b=c' } });
  });

  it('hashFor：逗號留著，網址比較好讀', () => {
    expect(hashFor([])).toBe('#/');
    expect(hashFor(['de', 'round'], { drill: 'de.noun', theme: 'a,b' })).toBe('#/de/round?drill=de.noun&theme=a,b');
  });

  it('壞掉的編碼不會讓整頁掛掉', () => {
    expect(parseHash('#/de/round?theme=%E0%A4%A')).toEqual({ path: ['de', 'round'], query: { theme: '%E0%A4%A' } });
  });
});
