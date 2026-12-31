import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { attempt, state, storageContract } from './contract';
import { DB_VERSION, openIdbStorage, type IdbStorage } from './idb';

let counter = 0;
const opened: IdbStorage[] = [];

async function make(name = `test-${++counter}`): Promise<IdbStorage> {
  const storage = await openIdbStorage(name);
  opened.push(storage);
  return storage;
}

afterEach(() => {
  for (const s of opened.splice(0)) s.close();
});

storageContract('IndexedDB（fake-indexeddb）', () => make());

describe('IndexedDB 特有的', () => {
  it('schema 和文件寫的一樣', async () => {
    const name = `schema-${++counter}`;
    (await make(name)).close();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(name);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    expect(db.version).toBe(DB_VERSION);
    expect([...db.objectStoreNames].sort()).toEqual(
      ['attempts', 'flags', 'itemState', 'meta', 'packState', 'rounds', 'settings', 'touches'].sort(),
    );
    const tx = db.transaction([...db.objectStoreNames]);
    expect(tx.objectStore('itemState').keyPath).toEqual(['lang', 'itemId', 'axis']);
    expect([...tx.objectStore('itemState').indexNames].sort()).toEqual(['byLang', 'byLangDue']);
    expect([...tx.objectStore('attempts').indexNames].sort()).toEqual(['byItem', 'byLangAt']);
    expect(tx.objectStore('packState').keyPath).toEqual(['lang', 'kind', 'id']);
    expect(tx.objectStore('touches').keyPath).toEqual(['lang', 'day']);
    db.close();
  });

  it('關掉再開，資料還在', async () => {
    const name = `persist-${++counter}`;
    const first = await make(name);
    await first.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
    await first.patchSettings({ rate: 0.75 });
    first.close();

    const second = await make(name);
    expect(await second.getItemStates('de')).toEqual([state('n001')]);
    expect((await second.listAttempts({ lang: 'de' })).map((a) => a.id)).toEqual(['a1']);
    expect((await second.getSettings()).rate).toBe(0.75);
  });

  it('裝置專用的資料放在既有的 meta 表：不用改版，關掉再開還在', async () => {
    const name = `local-${++counter}`;
    const first = await make(name);
    await first.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
    await first.setLocal('cloud.pack.de', { items: [{ id: 'ps001' }] });
    first.close();

    const second = await make(name);
    expect(DB_VERSION).toBe(1);
    expect(await second.getLocal('cloud.pack.de')).toEqual({ items: [{ id: 'ps001' }] });
    expect(await second.getItemStates('de')).toEqual([state('n001')]);
  });

  it('匯入中途失敗，裝置專用的資料和原本的資料都不會被清掉', async () => {
    const s = await make();
    await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
    await s.setLocal('cloud.session', { repo: 'someone/somewhere' });
    const file = await s.exportAll({ appVersion: 'test', now: '2026-12-30T12:00:00.000Z' });
    const broken = { ...file, data: { ...file.data, attempts: [{ ...attempt('a2'), id: undefined as unknown as string }] } };
    await expect(s.importAll(broken, 'replace')).rejects.toBeTruthy();
    expect(await s.getLocal('cloud.session')).toEqual({ repo: 'someone/somewhere' });
    expect((await s.listAttempts({ lang: 'de' })).map((a) => a.id)).toEqual(['a1']);
  });

  it('匯入中途失敗，原本的資料不會被清掉', async () => {
    const s = await make();
    await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
    const file = await s.exportAll({ appVersion: 'test', now: '2026-12-30T12:00:00.000Z' });
    // 少了鍵欄位的列會讓 put 失敗，整個交易要回復。
    const broken = { ...file, data: { ...file.data, attempts: [{ ...attempt('a2'), id: undefined as unknown as string }] } };
    await expect(s.importAll(broken, 'replace')).rejects.toBeTruthy();
    expect((await s.listAttempts({ lang: 'de' })).map((a) => a.id)).toEqual(['a1']);
    expect(await s.getItemStates('de')).toEqual([state('n001')]);
  });
});
