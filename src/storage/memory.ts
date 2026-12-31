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

// 記憶體版的 StorageAdapter，給測試用。行為要和 IndexedDB 版一致（兩邊跑同一組測試）。

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function filterAttempts(all: readonly Attempt[], query: AttemptQuery): Attempt[] {
  let list = all.filter((a) => a.lang === query.lang);
  if (query.itemId !== undefined) list = list.filter((a) => a.itemId === query.itemId);
  if (query.since !== undefined) {
    const since = query.since;
    list = list.filter((a) => a.day >= since);
  }
  if (query.onlyWrong) list = list.filter((a) => !a.ok);
  list = list.slice().sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  return query.limit !== undefined ? list.slice(0, query.limit) : list;
}

export class MemoryStorage implements StorageAdapter {
  private itemStates = new Map<string, ItemState>();
  private attempts = new Map<string, Attempt>();
  private rounds = new Map<string, RoundRecord>();
  private flags = new Map<string, Flag>();
  private packStates = new Map<string, PackState>();
  private touches = new Map<string, Touch>();
  private settings: Partial<Settings> = {};
  private legacy: Record<string, unknown> | undefined;
  /** 只屬於這台裝置的資料：不進匯出檔，匯入也不動它。 */
  private local = new Map<string, unknown>();
  private listeners = new Set<(change: StorageChange) => void>();

  private emit(...stores: StoreName[]): void {
    for (const fn of [...this.listeners]) fn({ stores });
  }

  async getItemStates(lang: LangId): Promise<ItemState[]> {
    return clone([...this.itemStates.values()].filter((s) => s.lang === lang));
  }

  async recordAnswer(input: { attempt: Attempt; state?: ItemState }): Promise<void> {
    this.attempts.set(input.attempt.id, clone(input.attempt));
    if (!input.state) {
      this.emit('attempts');
      return;
    }
    this.putState(input.state);
    this.emit('attempts', 'itemState');
  }

  async markAnswer(input: { attemptId: string; overridden: Status | null; state: ItemState }): Promise<void> {
    const attempt = this.attempts.get(input.attemptId);
    if (attempt) {
      const { overridden: _old, ...rest } = attempt;
      this.attempts.set(attempt.id, input.overridden ? { ...rest, overridden: input.overridden } : rest);
    }
    this.putState(input.state);
    this.emit('attempts', 'itemState');
  }

  async setItemState(state: ItemState): Promise<void> {
    this.putState(state);
    this.emit('itemState');
  }

  private putState(state: ItemState): void {
    this.itemStates.set(`${state.lang}|${state.itemId}|${state.axis}`, clone(state));
  }

  async listAttempts(query: AttemptQuery): Promise<Attempt[]> {
    return clone(filterAttempts([...this.attempts.values()], query));
  }

  async lastActivity(): Promise<Partial<Record<LangId, Day>>> {
    const out: Partial<Record<LangId, Day>> = {};
    const see = (lang: LangId, day: Day) => {
      const cur = out[lang];
      if (cur === undefined || day > cur) out[lang] = day;
    };
    for (const a of this.attempts.values()) see(a.lang, a.day);
    for (const t of this.touches.values()) see(t.lang, t.day);
    return out;
  }

  async saveRound(round: RoundRecord): Promise<void> {
    this.rounds.set(round.id, clone(round));
    this.emit('rounds');
  }

  async listRounds(lang: LangId, limit?: number): Promise<RoundRecord[]> {
    const list = [...this.rounds.values()]
      .filter((r) => r.lang === lang)
      .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    return clone(limit !== undefined ? list.slice(0, limit) : list);
  }

  async getFlags(lang: LangId): Promise<Flag[]> {
    return clone([...this.flags.values()].filter((f) => f.lang === lang));
  }

  async setFlag(flag: Flag): Promise<void> {
    this.flags.set(`${flag.lang}|${flag.itemId}`, clone(flag));
    this.emit('flags');
  }

  async clearFlag(lang: LangId, itemId: ItemId): Promise<void> {
    this.flags.delete(`${lang}|${itemId}`);
    this.emit('flags');
  }

  async getPackState(lang: LangId, kind: string, id: string): Promise<PackState | undefined> {
    const s = this.packStates.get(`${lang}|${kind}|${id}`);
    return s ? clone(s) : undefined;
  }

  async listPackState(lang: LangId, kind: string): Promise<PackState[]> {
    return clone([...this.packStates.values()].filter((s) => s.lang === lang && s.kind === kind));
  }

  async setPackState(state: PackState): Promise<void> {
    this.packStates.set(`${state.lang}|${state.kind}|${state.id}`, clone(state));
    this.emit('packState');
  }

  async touch(touch: Touch): Promise<void> {
    this.touches.set(`${touch.lang}|${touch.day}`, clone(touch));
    this.emit('touches');
  }

  async listTouches(lang: LangId, since?: Day): Promise<Touch[]> {
    return clone(
      [...this.touches.values()]
        .filter((t) => t.lang === lang && (since === undefined || t.day >= since))
        .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)),
    );
  }

  async getSettings(): Promise<Settings> {
    return clone({ ...DEFAULT_SETTINGS, ...this.settings });
  }

  async patchSettings(patch: Partial<Settings>): Promise<void> {
    this.settings = { ...this.settings, ...clone(patch) };
    this.emit('settings');
  }

  private snapshot(): ExportData {
    return clone({
      itemStates: [...this.itemStates.values()],
      attempts: [...this.attempts.values()],
      rounds: [...this.rounds.values()],
      flags: [...this.flags.values()],
      packStates: [...this.packStates.values()],
      touches: [...this.touches.values()],
      settings: this.settings,
    });
  }

  async exportAll(info: { appVersion: string; now: string }): Promise<ExportFile> {
    const file: ExportFile = {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: info.now,
      appVersion: info.appVersion,
      data: this.snapshot(),
    };
    if (this.legacy) file.legacy = clone(this.legacy);
    return file;
  }

  async importAll(file: ExportFile, mode: ImportMode): Promise<ImportReport> {
    const { data, legacy, report } = resolveImport({ data: this.snapshot(), legacy: this.legacy }, clone(file), mode);
    this.itemStates = new Map(data.itemStates.map((s) => [`${s.lang}|${s.itemId}|${s.axis}`, s]));
    this.attempts = new Map(data.attempts.map((a) => [a.id, a]));
    this.rounds = new Map(data.rounds.map((r) => [r.id, r]));
    this.flags = new Map(data.flags.map((f) => [`${f.lang}|${f.itemId}`, f]));
    this.packStates = new Map(data.packStates.map((s) => [`${s.lang}|${s.kind}|${s.id}`, s]));
    this.touches = new Map(data.touches.map((t) => [`${t.lang}|${t.day}`, t]));
    this.settings = data.settings;
    this.legacy = legacy;
    this.emit('itemState', 'attempts', 'rounds', 'flags', 'packState', 'touches', 'settings', 'meta');
    return report;
  }

  async getLocal(key: string): Promise<unknown> {
    const value = this.local.get(key);
    return value === undefined ? undefined : clone(value);
  }

  async setLocal(key: string, value: unknown): Promise<void> {
    if (value === undefined) this.local.delete(key);
    else this.local.set(key, clone(value));
    this.emit('meta');
  }

  subscribe(listener: (change: StorageChange) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
