import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb';
import {
  EXPORT_FORMAT,
  EXPORT_VERSION,
  resolveImport,
  type ExportData,
  type ExportFile,
  type ImportMode,
  type ImportReport,
} from '../core/transfer';
import {
  DEFAULT_SETTINGS,
  LANG_IDS,
  type Attempt,
  type Day,
  type Flag,
  type ItemId,
  type ItemState,
  type LangId,
  type PackState,
  type RoundRecord,
  type Settings,
  type Status,
  type Touch,
} from '../core/types';
import type { AttemptQuery, StorageAdapter, StorageChange, StoreName } from './adapter';
import { filterAttempts } from './memory';

// IndexedDB 版的 StorageAdapter。schema 見 docs/ARCHITECTURE.md 第 5 節。

export const DB_NAME = 'langapp';
export const DB_VERSION = 1;

interface KeyValue {
  key: string;
  value: unknown;
}

interface LangAppDB extends DBSchema {
  itemState: {
    key: [string, string, string];
    value: ItemState;
    indexes: { byLang: string; byLangDue: [string, string] };
  };
  attempts: {
    key: string;
    value: Attempt;
    indexes: { byLangAt: [string, string]; byItem: [string, string, string] };
  };
  rounds: {
    key: string;
    value: RoundRecord;
    indexes: { byLangAt: [string, string] };
  };
  flags: {
    key: [string, string];
    value: Flag;
    indexes: { byLang: string };
  };
  packState: {
    key: [string, string, string];
    value: PackState;
    indexes: { byLangKind: [string, string] };
  };
  touches: {
    key: [string, string];
    value: Touch;
    indexes: { byLang: string };
  };
  settings: { key: string; value: KeyValue };
  meta: { key: string; value: KeyValue };
}

const ALL_STORES = [
  'itemState',
  'attempts',
  'rounds',
  'flags',
  'packState',
  'touches',
  'settings',
  'meta',
] as const satisfies readonly StoreName[];

const LEGACY_KEY = 'legacy';
const LAST_EXPORT_KEY = 'lastExportAt';
/**
 * 只屬於這台裝置的資料（getLocal／setLocal）放在 meta 這張表，鍵加這個開頭。
 * 用既有的表，資料庫就不用改版。
 */
const LOCAL_PREFIX = 'local:';

/** 字串鍵的上界：比任何實際的值都大。 */
const MAX = '\uffff';

type WriteTx = IDBPTransaction<LangAppDB, StoreName[], 'readwrite'>;
type Track = <T>(request: Promise<T>) => Promise<T>;

export async function openIdbStorage(name: string = DB_NAME): Promise<IdbStorage> {
  const db = await openDB<LangAppDB>(name, DB_VERSION, {
    upgrade(database) {
      const itemState = database.createObjectStore('itemState', { keyPath: ['lang', 'itemId', 'axis'] });
      itemState.createIndex('byLang', 'lang');
      itemState.createIndex('byLangDue', ['lang', 'due']);

      const attempts = database.createObjectStore('attempts', { keyPath: 'id' });
      attempts.createIndex('byLangAt', ['lang', 'at']);
      attempts.createIndex('byItem', ['lang', 'itemId', 'at']);

      const rounds = database.createObjectStore('rounds', { keyPath: 'id' });
      rounds.createIndex('byLangAt', ['lang', 'at']);

      const flags = database.createObjectStore('flags', { keyPath: ['lang', 'itemId'] });
      flags.createIndex('byLang', 'lang');

      const packState = database.createObjectStore('packState', { keyPath: ['lang', 'kind', 'id'] });
      packState.createIndex('byLangKind', ['lang', 'kind']);

      const touches = database.createObjectStore('touches', { keyPath: ['lang', 'day'] });
      touches.createIndex('byLang', 'lang');

      database.createObjectStore('settings', { keyPath: 'key' });
      database.createObjectStore('meta', { keyPath: 'key' });
    },
    blocking(_current, _blocked, event) {
      // 另一個分頁要升級資料庫：讓路，不要卡住它。
      (event.target as IDBDatabase | null)?.close();
    },
  });
  return new IdbStorage(db);
}

export class IdbStorage implements StorageAdapter {
  private listeners = new Set<(change: StorageChange) => void>();

  constructor(private readonly db: IDBPDatabase<LangAppDB>) {}

  close(): void {
    this.db.close();
  }

  private emit(...stores: StoreName[]): void {
    for (const fn of [...this.listeners]) fn({ stores });
  }

  /**
   * 多筆寫入要嘛全成、要嘛全不算。
   * 出錯時明確中止交易：不中止的話，已經排進去的寫入（例如前面的 clear）會照樣提交。
   * 排進去的請求用 track() 登記，交易中止時它們會跟著失敗，要有人接住。
   */
  private async write(stores: StoreName[], fn: (tx: WriteTx, track: Track) => Promise<void>): Promise<void> {
    const tx: WriteTx = this.db.transaction(stores, 'readwrite');
    const tracked: Promise<unknown>[] = [];
    const track: Track = (request) => {
      tracked.push(request);
      return request;
    };
    try {
      await fn(tx, track);
      await Promise.all(tracked);
      await tx.done;
    } catch (error) {
      for (const request of tracked) request.catch(() => undefined);
      try {
        tx.abort();
      } catch {
        // 交易已經自己中止了
      }
      await tx.done.catch(() => undefined);
      throw error;
    }
  }

  async getItemStates(lang: LangId): Promise<ItemState[]> {
    return this.db.getAllFromIndex('itemState', 'byLang', lang);
  }

  async recordAnswer(input: { attempt: Attempt; state?: ItemState }): Promise<void> {
    const { attempt, state } = input;
    await this.write(['attempts', 'itemState'], async (tx, track) => {
      void track(tx.objectStore('attempts').put(attempt));
      if (state) void track(tx.objectStore('itemState').put(state));
    });
    if (state) this.emit('attempts', 'itemState');
    else this.emit('attempts');
  }

  async markAnswer(input: { attemptId: string; overridden: Status | null; state: ItemState }): Promise<void> {
    await this.write(['attempts', 'itemState'], async (tx, track) => {
      const attempts = tx.objectStore('attempts');
      const attempt = await attempts.get(input.attemptId);
      if (attempt) {
        const { overridden: _old, ...rest } = attempt;
        void track(attempts.put(input.overridden ? { ...rest, overridden: input.overridden } : rest));
      }
      void track(tx.objectStore('itemState').put(input.state));
    });
    this.emit('attempts', 'itemState');
  }

  async setItemState(state: ItemState): Promise<void> {
    await this.db.put('itemState', state);
    this.emit('itemState');
  }

  async listAttempts(query: AttemptQuery): Promise<Attempt[]> {
    const all =
      query.itemId !== undefined
        ? await this.db.getAllFromIndex(
            'attempts',
            'byItem',
            IDBKeyRange.bound([query.lang, query.itemId, ''], [query.lang, query.itemId, MAX]),
          )
        : await this.db.getAllFromIndex(
            'attempts',
            'byLangAt',
            IDBKeyRange.bound([query.lang, ''], [query.lang, MAX]),
          );
    return filterAttempts(all, query);
  }

  async lastActivity(): Promise<Partial<Record<LangId, Day>>> {
    const out: Partial<Record<LangId, Day>> = {};
    const tx = this.db.transaction(['attempts', 'touches'], 'readonly');
    for (const lang of LANG_IDS) {
      const range = IDBKeyRange.bound([lang, ''], [lang, MAX]);
      const lastAttempt = await tx.objectStore('attempts').index('byLangAt').openCursor(range, 'prev');
      const lastTouch = await tx.objectStore('touches').openCursor(range, 'prev');
      const days = [lastAttempt?.value.day, lastTouch?.value.day].filter((d): d is Day => d !== undefined);
      if (days.length > 0) out[lang] = days.sort().at(-1) as Day;
    }
    await tx.done;
    return out;
  }

  async saveRound(round: RoundRecord): Promise<void> {
    await this.db.put('rounds', round);
    this.emit('rounds');
  }

  async listRounds(lang: LangId, limit?: number): Promise<RoundRecord[]> {
    const out: RoundRecord[] = [];
    const range = IDBKeyRange.bound([lang, ''], [lang, MAX]);
    let cursor = await this.db.transaction('rounds').store.index('byLangAt').openCursor(range, 'prev');
    while (cursor && (limit === undefined || out.length < limit)) {
      out.push(cursor.value);
      cursor = await cursor.continue();
    }
    return out;
  }

  async getFlags(lang: LangId): Promise<Flag[]> {
    return this.db.getAllFromIndex('flags', 'byLang', lang);
  }

  async setFlag(flag: Flag): Promise<void> {
    await this.db.put('flags', flag);
    this.emit('flags');
  }

  async clearFlag(lang: LangId, itemId: ItemId): Promise<void> {
    await this.db.delete('flags', [lang, itemId]);
    this.emit('flags');
  }

  async getPackState(lang: LangId, kind: string, id: string): Promise<PackState | undefined> {
    return this.db.get('packState', [lang, kind, id]);
  }

  async listPackState(lang: LangId, kind: string): Promise<PackState[]> {
    return this.db.getAllFromIndex('packState', 'byLangKind', [lang, kind]);
  }

  async setPackState(state: PackState): Promise<void> {
    await this.db.put('packState', state);
    this.emit('packState');
  }

  async touch(touch: Touch): Promise<void> {
    await this.db.put('touches', touch);
    this.emit('touches');
  }

  async listTouches(lang: LangId, since?: Day): Promise<Touch[]> {
    return this.db.getAll('touches', IDBKeyRange.bound([lang, since ?? ''], [lang, MAX]));
  }

  async getSettings(): Promise<Settings> {
    const rows = await this.db.getAll('settings');
    return { ...DEFAULT_SETTINGS, ...(Object.fromEntries(rows.map((r) => [r.key, r.value])) as Partial<Settings>) };
  }

  async patchSettings(patch: Partial<Settings>): Promise<void> {
    const tx = this.db.transaction('settings', 'readwrite');
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) await tx.store.put({ key, value });
    }
    await tx.done;
    this.emit('settings');
  }

  private async snapshot(): Promise<{ data: ExportData; legacy: Record<string, unknown> | undefined }> {
    const tx = this.db.transaction(ALL_STORES, 'readonly');
    const [itemStates, attempts, rounds, flags, packStates, touches, settingRows, legacyRow] = await Promise.all([
      tx.objectStore('itemState').getAll(),
      tx.objectStore('attempts').getAll(),
      tx.objectStore('rounds').getAll(),
      tx.objectStore('flags').getAll(),
      tx.objectStore('packState').getAll(),
      tx.objectStore('touches').getAll(),
      tx.objectStore('settings').getAll(),
      tx.objectStore('meta').get(LEGACY_KEY),
    ]);
    await tx.done;
    const settings = Object.fromEntries(settingRows.map((r) => [r.key, r.value])) as Partial<Settings>;
    return {
      data: { itemStates, attempts, rounds, flags, packStates, touches, settings },
      legacy: legacyRow?.value as Record<string, unknown> | undefined,
    };
  }

  async exportAll(info: { appVersion: string; now: string }): Promise<ExportFile> {
    const { data, legacy } = await this.snapshot();
    const file: ExportFile = {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: info.now,
      appVersion: info.appVersion,
      data,
    };
    if (legacy) file.legacy = legacy;
    await this.db.put('meta', { key: LAST_EXPORT_KEY, value: info.now });
    return file;
  }

  async importAll(file: ExportFile, mode: ImportMode): Promise<ImportReport> {
    const local = await this.snapshot();
    const { data, legacy, report } = resolveImport(local, file, mode);

    // 清空再寫回，全部在同一個交易裡：中途失敗就整個不算。
    await this.write([...ALL_STORES], async (tx, track) => {
      const metaRows = await tx.objectStore('meta').getAll();
      const lastExport = metaRows.find((row) => row.key === LAST_EXPORT_KEY);
      // 只屬於這台裝置的資料不跟著匯入走：清空之後原樣放回去。
      const locals = metaRows.filter((row) => row.key.startsWith(LOCAL_PREFIX));
      for (const name of ALL_STORES) void track(tx.objectStore(name).clear());
      for (const s of data.itemStates) void track(tx.objectStore('itemState').put(s));
      for (const a of data.attempts) void track(tx.objectStore('attempts').put(a));
      for (const r of data.rounds) void track(tx.objectStore('rounds').put(r));
      for (const f of data.flags) void track(tx.objectStore('flags').put(f));
      for (const s of data.packStates) void track(tx.objectStore('packState').put(s));
      for (const t of data.touches) void track(tx.objectStore('touches').put(t));
      for (const [key, value] of Object.entries(data.settings)) {
        if (value !== undefined) void track(tx.objectStore('settings').put({ key, value }));
      }
      if (legacy) void track(tx.objectStore('meta').put({ key: LEGACY_KEY, value: legacy }));
      if (lastExport) void track(tx.objectStore('meta').put(lastExport));
      for (const row of locals) void track(tx.objectStore('meta').put(row));
    });

    this.emit(...ALL_STORES);
    return report;
  }

  async getLocal(key: string): Promise<unknown> {
    return (await this.db.get('meta', LOCAL_PREFIX + key))?.value;
  }

  async setLocal(key: string, value: unknown): Promise<void> {
    if (value === undefined) await this.db.delete('meta', LOCAL_PREFIX + key);
    else await this.db.put('meta', { key: LOCAL_PREFIX + key, value });
    this.emit('meta');
  }

  subscribe(listener: (change: StorageChange) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
