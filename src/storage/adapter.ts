import type { ExportFile, ImportMode, ImportReport } from '../core/transfer';
import type {
  Attempt,
  Day,
  Flag,
  ItemId,
  ItemState,
  LangId,
  PackState,
  RoundRecord,
  Settings,
  Status,
  Touch,
} from '../core/types';

// 業務邏輯只透過這個介面存取使用者資料。現在的實作是 IndexedDB，之後可以換成 Supabase。

export interface AttemptQuery {
  lang: LangId;
  /** 只取這一天（含）之後的。 */
  since?: Day;
  itemId?: ItemId;
  onlyWrong?: boolean;
  /** 取最新的幾筆。 */
  limit?: number;
}

export type StoreName =
  | 'itemState'
  | 'attempts'
  | 'rounds'
  | 'flags'
  | 'packState'
  | 'touches'
  | 'settings'
  | 'meta';

export interface StorageChange {
  stores: StoreName[];
}

export interface StorageAdapter {
  // 每題狀態與到期
  getItemStates(lang: LangId): Promise<ItemState[]>;
  /**
   * 答完一題：作答紀錄和新狀態一次寫入。
   * 新題第一次見面就答錯時不給 state：只寫作答紀錄，這一題還是沒有狀態。
   */
  recordAnswer(input: { attempt: Attempt; state?: ItemState }): Promise<void>;
  /** 結算頁覆寫一題的判定。overridden 為 null 是取消覆寫。 */
  markAnswer(input: { attemptId: string; overridden: Status | null; state: ItemState }): Promise<void>;
  setItemState(state: ItemState): Promise<void>;

  // 作答紀錄
  /** 新的在前。 */
  listAttempts(query: AttemptQuery): Promise<Attempt[]>;
  /** 每個語言最後一次碰的日子：作答紀錄和「今天碰過」取較晚的。 */
  lastActivity(): Promise<Partial<Record<LangId, Day>>>;

  // 回合紀錄
  saveRound(round: RoundRecord): Promise<void>;
  /** 新的在前。 */
  listRounds(lang: LangId, limit?: number): Promise<RoundRecord[]>;

  // 有疑問
  getFlags(lang: LangId): Promise<Flag[]>;
  setFlag(flag: Flag): Promise<void>;
  clearFlag(lang: LangId, itemId: ItemId): Promise<void>;

  // 語言包自己的狀態（週計畫勾選等）
  getPackState(lang: LangId, kind: string, id: string): Promise<PackState | undefined>;
  listPackState(lang: LangId, kind: string): Promise<PackState[]>;
  setPackState(state: PackState): Promise<void>;

  // 今天碰過
  touch(touch: Touch): Promise<void>;
  listTouches(lang: LangId, since?: Day): Promise<Touch[]>;

  // 設定
  getSettings(): Promise<Settings>;
  patchSettings(patch: Partial<Settings>): Promise<void>;

  // 匯出與匯入
  exportAll(info: { appVersion: string; now: string }): Promise<ExportFile>;
  /** file 要先過 export-schema 的驗證。 */
  importAll(file: ExportFile, mode: ImportMode): Promise<ImportReport>;

  // 只屬於這台裝置的資料：登入用的東西、上次從雲端抓到的不公開教材、語音的預設在這台裝置上換過了沒。
  // 不進匯出檔；匯入（合併或覆蓋）也不動它。寫入時通知的 store 是 'meta'。
  /** 沒有就回 undefined。 */
  getLocal(key: string): Promise<unknown>;
  /** value 給 undefined 是刪掉這一筆。 */
  setLocal(key: string, value: unknown): Promise<void>;

  /** 有寫入就通知。回傳取消訂閱的函式。 */
  subscribe(listener: (change: StorageChange) => void): () => void;
}
