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
import { ensureDefaultVoice, speakOptions } from './speech';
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

describe('預設 voice：用名字猜一次並記住', () => {
  const hints = TEST_DEF.speech;

  it('第一次：猜一個存進設定', async () => {
    const storage = new MemoryStorage();
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Anna' });
  });

  it('之後只用存下來的，不再猜', async () => {
    const storage = new MemoryStorage();
    await storage.patchSettings({ voices: { de: 'uri:Markus' } });
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Markus');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Markus' });
  });

  it('存的 voice 不在這台裝置上（例如從別台匯入設定）：重猜', async () => {
    const storage = new MemoryStorage();
    await storage.patchSettings({ voices: { de: 'uri:別台的', ja: 'uri:Kyoko' } });
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Anna', ja: 'uri:Kyoko' });
  });

  it('存著的是機械聲、這台裝置上有人聲：換掉一次並記下來', async () => {
    const storage = new MemoryStorage();
    await storage.patchSettings({ voices: { de: 'uri:Eddy (Deutsch (Deutschland))' } });
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Anna' });
    expect(await storage.getLocal('voiceRepair')).toEqual({ de: true });
  });

  it('換過一次之後，使用者自己再選回機械聲就不動它', async () => {
    const storage = new MemoryStorage();
    await storage.patchSettings({ voices: { de: 'uri:Eddy (Deutsch (Deutschland))' } });
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    await ensureDefaultVoice(storage, tts, 'de', hints);
    await storage.patchSettings({ voices: { de: 'uri:Eddy (Deutsch (Deutschland))' } });
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Eddy (Deutsch (Deutschland))');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Eddy (Deutsch (Deutschland))' });
  });

  it('存著的本來就是人聲：不動，之後也不再看', async () => {
    const storage = new MemoryStorage();
    await storage.patchSettings({ voices: { de: 'uri:Markus' } });
    const tts = createTts(createMockSpeech(GERMAN_VOICES).env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Markus');
    expect(await storage.getLocal('voiceRepair')).toEqual({ de: true });
    // 之後自己選了機械聲，也不會被換掉。
    await storage.patchSettings({ voices: { de: 'uri:Eddy (Deutsch (Deutschland))' } });
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Eddy (Deutsch (Deutschland))');
  });

  it('這台裝置上這個語言只有機械聲：先不動，也不算做過；之後下載了人聲再來會換', async () => {
    const storage = new MemoryStorage();
    const robotsOnly = [{ name: 'Eddy (Deutsch (Deutschland))', lang: 'de-DE' }, { name: 'Flo (Deutsch (Deutschland))', lang: 'de-DE' }];
    const mock = createMockSpeech(robotsOnly);
    const tts = createTts(mock.env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Eddy (Deutsch (Deutschland))');
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Eddy (Deutsch (Deutschland))');
    expect(await storage.getLocal('voiceRepair')).toBeUndefined();
    mock.setVoices([...robotsOnly, { name: 'Anna', lang: 'de-DE' }]);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBe('uri:Anna');
    expect(await storage.getLocal('voiceRepair')).toEqual({ de: true });
  });

  it('一個語言處理過，不影響另一個語言', async () => {
    const storage = new MemoryStorage();
    await storage.patchSettings({ voices: { de: 'uri:Markus', fr: 'uri:Eddy (French (France))' } });
    const tts = createTts(createMockSpeech([...GERMAN_VOICES, { name: 'Eddy (French (France))', lang: 'fr-FR' }, { name: 'Thomas', lang: 'fr-FR' }]).env);
    await ensureDefaultVoice(storage, tts, 'de', hints);
    expect(await ensureDefaultVoice(storage, tts, 'fr', { locale: 'fr-FR', prefer: ['Thomas'], sample: 'Bonjour' })).toBe('uri:Thomas');
    expect((await storage.getSettings()).voices).toEqual({ de: 'uri:Markus', fr: 'uri:Thomas' });
    expect(await storage.getLocal('voiceRepair')).toEqual({ de: true, fr: true });
  });

  it('voice 清單還沒載入：先不猜，也不亂存', async () => {
    const storage = new MemoryStorage();
    const tts = createTts(createMockSpeech([]).env);
    expect(await ensureDefaultVoice(storage, tts, 'de', hints)).toBeUndefined();
    expect((await storage.getSettings()).voices).toEqual({});
  });

  it('speakOptions 帶語言、語速、選定的 voice，加上名字的線索（選定的不能用時照它挑）', () => {
    const settings = { ...DEFAULT_SETTINGS, rate: 0.75 as const, voices: { de: 'uri:Anna' } };
    expect(speakOptions(settings, 'de', hints)).toMatchObject({ locale: 'de-DE', voiceUri: 'uri:Anna', rate: 0.75 });
    expect(speakOptions(settings, 'de', hints).hints).toEqual({ prefer: hints.prefer, avoid: hints.avoid });
    // 這個語言還沒有存 voice：沒有指定的，念的時候就靠線索。
    expect(speakOptions(DEFAULT_SETTINGS, 'de', hints).voiceUri).toBeUndefined();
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
