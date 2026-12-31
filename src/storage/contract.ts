import { describe, expect, it } from 'vitest';
import { EXPORT_VERSION, type ExportFile } from '../core/transfer';
import { DEFAULT_SETTINGS, type Attempt, type ItemState, type LangId, type RoundRecord } from '../core/types';
import type { StorageAdapter, StorageChange } from './adapter';

// StorageAdapter 的共用測試。每個實作（記憶體、IndexedDB）都要過同一組，
// 之後換成別的後端也拿這組來驗。

export function state(itemId: string, over: Partial<ItemState> = {}): ItemState {
  return {
    lang: 'de',
    itemId,
    axis: 'say',
    status: 'known',
    reps: 1,
    due: '2027-01-02',
    lastCorrect: '2026-12-30',
    lastSeen: '2026-12-30',
    statusSince: '2026-12-30',
    statusFrom: 'new',
    updatedAt: '2026-12-30T09:00:00.000Z',
    ...over,
  };
}

export function attempt(id: string, over: Partial<Attempt> = {}): Attempt {
  return {
    id,
    lang: 'de',
    itemId: 'n001',
    drill: 'de.noun',
    ok: true,
    typed: 'der Tisch',
    expected: 'der Tisch',
    at: '2026-12-30T09:00:00.000Z',
    day: '2026-12-30',
    roundId: 'r1',
    ...over,
  };
}

function round(id: string, at: string, lang: LangId = 'de'): RoundRecord {
  return {
    id,
    lang,
    at,
    day: at.slice(0, 10),
    source: 'due',
    scopeLabel: '今天的複習',
    drills: ['de.noun'],
    total: 10,
    correct: 8,
    itemIds: ['n001', 'n002'],
  };
}

const INFO = { appVersion: 'test', now: '2026-12-30T12:00:00.000Z' };

function comparable(file: ExportFile): unknown {
  const sortBy = <T>(list: T[], key: (x: T) => string) => [...list].sort((a, b) => (key(a) < key(b) ? -1 : 1));
  return {
    ...file,
    exportedAt: '',
    data: {
      itemStates: sortBy(file.data.itemStates, (s) => `${s.lang}|${s.itemId}|${s.axis}`),
      attempts: sortBy(file.data.attempts, (a) => a.id),
      rounds: sortBy(file.data.rounds, (r) => r.id),
      flags: sortBy(file.data.flags, (f) => `${f.lang}|${f.itemId}`),
      packStates: sortBy(file.data.packStates, (s) => `${s.lang}|${s.kind}|${s.id}`),
      touches: sortBy(file.data.touches, (t) => `${t.lang}|${t.day}`),
      settings: file.data.settings,
    },
  };
}

async function seed(storage: StorageAdapter): Promise<void> {
  await storage.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
  await storage.recordAnswer({
    attempt: attempt('a2', { itemId: 'n002', ok: false, typed: 'die Stuhl', expected: 'der Stuhl', at: '2026-12-30T09:01:00.000Z' }),
    state: state('n002', { status: 'weak', reps: 0, due: '2026-12-31' }),
  });
  await storage.saveRound(round('r1', '2026-12-30T09:02:00.000Z'));
  await storage.setFlag({ lang: 'de', itemId: 'n001', text: '為什麼是 der？', at: '2026-12-30T09:03:00.000Z' });
  await storage.setPackState({ lang: 'de', kind: 'plan', id: 'main', value: { done: { 'w1.v1': '2026-12-30' } }, updatedAt: '2026-12-30T09:04:00.000Z' });
  await storage.touch({ lang: 'ja', day: '2026-12-29', how: 'tick', at: '2026-12-29T20:00:00.000Z' });
  await storage.patchSettings({ rate: 0.75, voices: { de: 'Anna' } });
}

export function storageContract(name: string, make: () => Promise<StorageAdapter>): void {
  describe(`StorageAdapter：${name}`, () => {
    it('一開始是空的，設定是預設值', async () => {
      const s = await make();
      expect(await s.getItemStates('de')).toEqual([]);
      expect(await s.listAttempts({ lang: 'de' })).toEqual([]);
      expect(await s.listRounds('de')).toEqual([]);
      expect(await s.lastActivity()).toEqual({});
      expect(await s.getSettings()).toEqual(DEFAULT_SETTINGS);
    });

    it('recordAnswer 同時寫入作答紀錄和狀態', async () => {
      const s = await make();
      await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
      expect(await s.listAttempts({ lang: 'de' })).toEqual([attempt('a1')]);
      expect(await s.getItemStates('de')).toEqual([state('n001')]);
    });

    it('recordAnswer 不給狀態：只寫作答紀錄，這一題還是沒有狀態', async () => {
      const s = await make();
      const seen: StorageChange[] = [];
      s.subscribe((change) => seen.push(change));
      const fresh = attempt('a1', { ok: false, typed: '', fresh: true });
      await s.recordAnswer({ attempt: fresh });
      expect(await s.listAttempts({ lang: 'de' })).toEqual([fresh]);
      expect(await s.getItemStates('de')).toEqual([]);
      expect(seen).toEqual([{ stores: ['attempts'] }]);
      // 作答紀錄還是算有碰過。
      expect(await s.lastActivity()).toEqual({ de: '2026-12-30' });
    });

    it('同一題再答一次是更新狀態，不是多一筆', async () => {
      const s = await make();
      await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
      await s.recordAnswer({ attempt: attempt('a2', { at: '2026-12-31T09:00:00.000Z' }), state: state('n001', { reps: 2 }) });
      expect(await s.getItemStates('de')).toEqual([state('n001', { reps: 2 })]);
      expect(await s.listAttempts({ lang: 'de' })).toHaveLength(2);
    });

    it('id 只在語言內唯一：德文和西文的 v001 是兩題', async () => {
      const s = await make();
      await s.setItemState(state('v001'));
      await s.setItemState(state('v001', { lang: 'es', status: 'weak' }));
      expect(await s.getItemStates('de')).toEqual([state('v001')]);
      expect(await s.getItemStates('es')).toEqual([state('v001', { lang: 'es', status: 'weak' })]);
    });

    it('同一題的兩個軸分開存', async () => {
      const s = await make();
      await s.setItemState(state('p001', { lang: 'en', axis: 'say' }));
      await s.setItemState(state('p001', { lang: 'en', axis: 'read', status: 'weak' }));
      expect(await s.getItemStates('en')).toHaveLength(2);
    });

    it('markAnswer 記下覆寫並換掉狀態；null 取消覆寫', async () => {
      const s = await make();
      await s.recordAnswer({ attempt: attempt('a1', { ok: false }), state: state('n001', { status: 'weak', reps: 0 }) });
      await s.markAnswer({ attemptId: 'a1', overridden: 'known', state: state('n001') });
      expect((await s.listAttempts({ lang: 'de' }))[0]).toEqual(attempt('a1', { ok: false, overridden: 'known' }));
      expect(await s.getItemStates('de')).toEqual([state('n001')]);

      await s.markAnswer({ attemptId: 'a1', overridden: null, state: state('n001', { status: 'weak', reps: 0 }) });
      const back = (await s.listAttempts({ lang: 'de' }))[0];
      expect(back).toEqual(attempt('a1', { ok: false }));
      expect(back).not.toHaveProperty('overridden');
    });

    it('listAttempts：新的在前，可依題目、日期、對錯、筆數篩', async () => {
      const s = await make();
      await s.recordAnswer({ attempt: attempt('a1', { at: '2026-12-28T09:00:00.000Z', day: '2026-12-28' }), state: state('n001') });
      await s.recordAnswer({ attempt: attempt('a2', { at: '2026-12-29T09:00:00.000Z', day: '2026-12-29', ok: false }), state: state('n001') });
      await s.recordAnswer({ attempt: attempt('a3', { at: '2026-12-30T09:00:00.000Z', itemId: 'n002' }), state: state('n002') });
      await s.recordAnswer({ attempt: attempt('a4', { lang: 'es', at: '2026-12-30T10:00:00.000Z' }), state: state('n001', { lang: 'es' }) });

      const ids = async (q: Parameters<StorageAdapter['listAttempts']>[0]) => (await s.listAttempts(q)).map((a) => a.id);
      expect(await ids({ lang: 'de' })).toEqual(['a3', 'a2', 'a1']);
      expect(await ids({ lang: 'de', itemId: 'n001' })).toEqual(['a2', 'a1']);
      expect(await ids({ lang: 'de', since: '2026-12-29' })).toEqual(['a3', 'a2']);
      expect(await ids({ lang: 'de', onlyWrong: true })).toEqual(['a2']);
      expect(await ids({ lang: 'de', limit: 1 })).toEqual(['a3']);
      expect(await ids({ lang: 'es' })).toEqual(['a4']);
    });

    it('lastActivity：作答紀錄和「今天碰過」取較晚的', async () => {
      const s = await make();
      await s.recordAnswer({ attempt: attempt('a1', { at: '2026-12-28T09:00:00.000Z', day: '2026-12-28' }), state: state('n001') });
      await s.recordAnswer({ attempt: attempt('a2', { at: '2026-12-26T09:00:00.000Z', day: '2026-12-26' }), state: state('n001') });
      await s.touch({ lang: 'de', day: '2026-12-27', how: 'tick', at: '2026-12-27T20:00:00.000Z' });
      await s.touch({ lang: 'ja', day: '2026-12-29', how: 'tick', at: '2026-12-29T20:00:00.000Z' });
      expect(await s.lastActivity()).toEqual({ de: '2026-12-28', ja: '2026-12-29' });

      await s.touch({ lang: 'de', day: '2026-12-30', how: 'open', at: '2026-12-30T08:00:00.000Z' });
      expect((await s.lastActivity()).de).toBe('2026-12-30');
    });

    it('回合：同一個 id 再存是更新；列表新的在前，可限筆數', async () => {
      const s = await make();
      await s.saveRound(round('r1', '2026-12-28T09:00:00.000Z'));
      await s.saveRound(round('r2', '2026-12-30T09:00:00.000Z'));
      await s.saveRound(round('r3', '2026-12-29T09:00:00.000Z'));
      await s.saveRound(round('rx', '2026-12-31T09:00:00.000Z', 'es'));
      await s.saveRound({ ...round('r1', '2026-12-28T09:00:00.000Z'), correct: 9 });
      const list = await s.listRounds('de');
      expect(list.map((r) => r.id)).toEqual(['r2', 'r3', 'r1']);
      expect(list[2]?.correct).toBe(9);
      expect((await s.listRounds('de', 2)).map((r) => r.id)).toEqual(['r2', 'r3']);
    });

    it('有疑問：一題一則，可清掉', async () => {
      const s = await make();
      await s.setFlag({ lang: 'de', itemId: 'n001', text: '一', at: '2026-12-30T09:00:00.000Z' });
      await s.setFlag({ lang: 'de', itemId: 'n001', text: '二', at: '2026-12-30T10:00:00.000Z' });
      await s.setFlag({ lang: 'es', itemId: 'n001', text: '西', at: '2026-12-30T10:00:00.000Z' });
      expect((await s.getFlags('de')).map((f) => f.text)).toEqual(['二']);
      await s.clearFlag('de', 'n001');
      expect(await s.getFlags('de')).toEqual([]);
      expect(await s.getFlags('es')).toHaveLength(1);
    });

    it('packState：依語言、種類、id 存取', async () => {
      const s = await make();
      const plan = { lang: 'de' as const, kind: 'plan', id: 'main', value: { done: { 'w1.v1': '2026-12-30' } }, updatedAt: 'x' };
      const text = { lang: 'de' as const, kind: 'text', id: 'tx001', value: { read: 1 }, updatedAt: 'x' };
      await s.setPackState(plan);
      await s.setPackState(text);
      expect(await s.getPackState('de', 'plan', 'main')).toEqual(plan);
      expect(await s.getPackState('de', 'plan', 'other')).toBeUndefined();
      expect(await s.getPackState('es', 'plan', 'main')).toBeUndefined();
      expect(await s.listPackState('de', 'text')).toEqual([text]);
    });

    it('今天碰過：一個語言一天一筆', async () => {
      const s = await make();
      await s.touch({ lang: 'de', day: '2026-12-29', how: 'tick', at: 'a' });
      await s.touch({ lang: 'de', day: '2026-12-30', how: 'tick', at: 'b' });
      await s.touch({ lang: 'de', day: '2026-12-30', how: 'open', at: 'c' });
      expect((await s.listTouches('de')).map((t) => t.day)).toEqual(['2026-12-29', '2026-12-30']);
      expect(await s.listTouches('de', '2026-12-30')).toEqual([{ lang: 'de', day: '2026-12-30', how: 'open', at: 'c' }]);
      expect(await s.listTouches('ja')).toEqual([]);
    });

    it('設定：只改有給的欄位，其他維持', async () => {
      const s = await make();
      await s.patchSettings({ rate: 1.25 });
      await s.patchSettings({ speakAnswer: false, voices: { de: 'Anna' } });
      expect(await s.getSettings()).toEqual({ ...DEFAULT_SETTINGS, rate: 1.25, speakAnswer: false, voices: { de: 'Anna' } });
    });

    it('匯出 → 覆蓋匯入到另一個空的儲存 → 再匯出，內容一樣', async () => {
      const a = await make();
      await seed(a);
      const file = await a.exportAll(INFO);
      expect(file).toMatchObject({ format: 'langapp.export', version: EXPORT_VERSION, appVersion: 'test', exportedAt: INFO.now });

      const b = await make();
      const report = await b.importAll(JSON.parse(JSON.stringify(file)) as ExportFile, 'replace');
      expect(report).toMatchObject({ mode: 'replace', incoming: { itemStates: 2, attempts: 2, rounds: 1 }, result: { itemStates: 2, attempts: 2, rounds: 1 } });
      expect(comparable(await b.exportAll(INFO))).toEqual(comparable(file));
      expect(await b.getSettings()).toEqual({ ...DEFAULT_SETTINGS, rate: 0.75, voices: { de: 'Anna' } });
    });

    it('覆蓋匯入會清掉原本的資料', async () => {
      const a = await make();
      await seed(a);
      const file = await a.exportAll(INFO);

      const b = await make();
      await b.recordAnswer({ attempt: attempt('old', { itemId: 'n099' }), state: state('n099') });
      await b.patchSettings({ theme: 'dark' });
      await b.importAll(file, 'replace');
      expect((await b.getItemStates('de')).map((s) => s.itemId).sort()).toEqual(['n001', 'n002']);
      expect((await b.listAttempts({ lang: 'de' })).map((x) => x.id).sort()).toEqual(['a1', 'a2']);
      expect((await b.getSettings()).theme).toBe('auto');
    });

    it('合併匯入：兩邊都留，狀態取較新的，設定保留本機', async () => {
      const a = await make();
      await seed(a);
      const file = await a.exportAll(INFO);

      const b = await make();
      await b.recordAnswer({
        attempt: attempt('b1', { itemId: 'n001', at: '2026-12-31T09:00:00.000Z', day: '2026-12-31' }),
        state: state('n001', { reps: 2, updatedAt: '2026-12-31T09:00:00.000Z' }),
      });
      await b.setItemState(state('n002', { status: 'known', updatedAt: '2026-12-01T00:00:00.000Z' }));
      await b.setPackState({ lang: 'de', kind: 'plan', id: 'main', value: { done: { 'w1.n1': '2026-12-31' } }, updatedAt: '2026-12-31T00:00:00.000Z' });
      await b.patchSettings({ rate: 1.25 });

      const report = await b.importAll(file, 'merge');
      expect(report.mode).toBe('merge');
      expect(report.result).toMatchObject({ itemStates: 2, attempts: 3 });

      const states = Object.fromEntries((await b.getItemStates('de')).map((s) => [s.itemId, s]));
      expect(states.n001?.reps).toBe(2); // 本機的比較新
      expect(states.n002?.status).toBe('weak'); // 匯入檔的比較新
      expect((await b.getPackState('de', 'plan', 'main'))?.value).toEqual({
        done: { 'w1.v1': '2026-12-30', 'w1.n1': '2026-12-31' },
      });
      expect((await b.getSettings()).rate).toBe(1.25);
      expect(await b.listTouches('ja')).toHaveLength(1);
    });

    it('同一份檔合併匯入兩次，結果和匯入一次一樣', async () => {
      const a = await make();
      await seed(a);
      const file = await a.exportAll(INFO);
      const b = await make();
      await b.importAll(file, 'merge');
      const once = comparable(await b.exportAll(INFO));
      await b.importAll(file, 'merge');
      expect(comparable(await b.exportAll(INFO))).toEqual(once);
    });

    it('legacy 區跟著匯入匯出走', async () => {
      const a = await make();
      const file = await a.exportAll(INFO);
      const withLegacy: ExportFile = { ...file, legacy: { de: { drills: { nouns: { attempts: 62, correct: 47 } } } } };
      await a.importAll(withLegacy, 'merge');
      expect((await a.exportAll(INFO)).legacy).toEqual(withLegacy.legacy);
    });

    it('有寫入就通知訂閱者；取消訂閱後不再通知', async () => {
      const s = await make();
      const seen: StorageChange[] = [];
      const off = s.subscribe((c) => seen.push(c));
      await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
      expect(seen).toHaveLength(1);
      expect(seen[0]?.stores).toEqual(expect.arrayContaining(['attempts', 'itemState']));
      await s.patchSettings({ rate: 1 });
      expect(seen).toHaveLength(2);
      off();
      await s.patchSettings({ rate: 1.25 });
      expect(seen).toHaveLength(2);
    });

    it('拿回來的物件改了，不會影響存著的', async () => {
      const s = await make();
      await s.setItemState(state('n001'));
      const [got] = await s.getItemStates('de');
      (got as ItemState).status = 'weak';
      expect((await s.getItemStates('de'))[0]?.status).toBe('known');
    });

    // 只屬於這台裝置的資料：登入用的東西、上次從雲端抓到的不公開教材。
    it('getLocal／setLocal：存得進去、拿得出來；給 undefined 是刪掉', async () => {
      const s = await make();
      expect(await s.getLocal('cloud.session')).toBeUndefined();
      await s.setLocal('cloud.session', { repo: 'someone/somewhere', n: 1 });
      await s.setLocal('cloud.pack.de', { items: [{ id: 'ps001' }] });
      expect(await s.getLocal('cloud.session')).toEqual({ repo: 'someone/somewhere', n: 1 });
      expect(await s.getLocal('cloud.pack.de')).toEqual({ items: [{ id: 'ps001' }] });
      await s.setLocal('cloud.session', { repo: 'someone/elsewhere' });
      expect(await s.getLocal('cloud.session')).toEqual({ repo: 'someone/elsewhere' });
      await s.setLocal('cloud.session', undefined);
      expect(await s.getLocal('cloud.session')).toBeUndefined();
      expect(await s.getLocal('cloud.pack.de')).toEqual({ items: [{ id: 'ps001' }] });
    });

    it('setLocal 會通知訂閱者（meta）；拿回來的物件改了，不會影響存著的', async () => {
      const s = await make();
      const seen: StorageChange[] = [];
      s.subscribe((c) => seen.push(c));
      await s.setLocal('k', { list: [1] });
      expect(seen.map((c) => c.stores)).toEqual([['meta']]);
      const got = (await s.getLocal('k')) as { list: number[] };
      got.list.push(2);
      expect(await s.getLocal('k')).toEqual({ list: [1] });
    });

    it('裝置專用的資料不進匯出檔，而且和設定、legacy 區互不相干', async () => {
      const s = await make();
      await s.patchSettings({ rate: 0.75 });
      await s.setLocal('cloud.session', { token: 'not-a-real-token' });
      await s.setLocal('legacy', { fake: true });
      const file = await s.exportAll(INFO);
      expect(JSON.stringify(file)).not.toContain('not-a-real-token');
      expect(file.legacy).toBeUndefined();
      expect(file.data.settings).toEqual({ rate: 0.75 });
    });

    it('匯入（覆蓋或合併）不動裝置專用的資料', async () => {
      const a = await make();
      await a.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
      const file = await a.exportAll(INFO);

      for (const mode of ['replace', 'merge'] as const) {
        const b = await make();
        await b.setLocal('cloud.session', { repo: 'someone/somewhere' });
        await b.setLocal('cloud.pack.de', { items: [{ id: 'ps001' }] });
        await b.importAll(file, mode);
        expect(await b.getLocal('cloud.session'), mode).toEqual({ repo: 'someone/somewhere' });
        expect(await b.getLocal('cloud.pack.de'), mode).toEqual({ items: [{ id: 'ps001' }] });
        expect((await b.listAttempts({ lang: 'de' })).map((x) => x.id), mode).toEqual(['a1']);
      }
    });
  });
}
