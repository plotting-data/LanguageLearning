// 使用者資料與 drill 的共用型別。這個檔不依賴任何其他模組。

export const LANG_IDS = ['de', 'es', 'en', 'ja'] as const;
export type LangId = (typeof LANG_IDS)[number];

/** 本地日期 YYYY-MM-DD。一天的分界是本地半夜。 */
export type Day = string;

/** 德文全是 say；read 留給 Phase 3 的「看懂／會說」兩軸。 */
export type Axis = 'say' | 'read';

export type ItemId = string;
export type DrillId = string;

/** 每筆內容共通的欄位。舊 id 原樣保留，只在語言內唯一。 */
export interface ItemBase {
  id: ItemId;
  type: string;
  order: number;
  addedOn: Day;
  rev: number;
  checkedOn?: Day;
  note?: string;
  reply?: string;
  /** 具名子集，例如德文的 core 五動詞、之後日文的必背。 */
  sets?: string[];
  /** Phase 3 英文「只練教過的」。 */
  taught?: Day;
}

export type Status = 'weak' | 'known';

/** 每題狀態與到期。沒有紀錄＝未練。 */
export interface ItemState {
  lang: LangId;
  itemId: ItemId;
  axis: Axis;
  status: Status;
  /** 0–4：已通過幾個間隔。 */
  reps: number;
  due: Day;
  lastCorrect?: Day;
  lastSeen: Day;
  statusSince: Day;
  statusFrom: 'new' | Status;
  /** 同一題的不同出法（動詞的人稱）上次的結果。 */
  variants?: Record<string, { at: Day; ok: boolean }>;
  updatedAt: string;
}

/** 作答紀錄。對錯都寫；不記作答花了多久。 */
export interface Attempt {
  id: string;
  lang: LangId;
  itemId: ItemId;
  drill: DrillId;
  variant?: string;
  ok: boolean;
  typed: string;
  expected: string;
  at: string;
  day: Day;
  roundId?: string;
  /** 結算頁的覆寫：打錯字標會、猜對的標弱。 */
  overridden?: Status;
}

export type RoundSource = 'due' | 'scope' | 'retest' | 'exam';

export interface RoundRecord {
  id: string;
  lang: LangId;
  at: string;
  day: Day;
  source: RoundSource;
  scopeLabel: string;
  drills: DrillId[];
  total: number;
  correct: number;
  itemIds: ItemId[];
  /** 從舊頁面匯入的回合。 */
  legacy?: true;
}

/** 有疑問。 */
export interface Flag {
  lang: LangId;
  itemId: ItemId;
  text: string;
  at: string;
}

/** 語言包自己的狀態：週計畫勾選、text 讀聽紀錄、之後的單元過關。 */
export interface PackState {
  lang: LangId;
  kind: string;
  id: string;
  value: unknown;
  updatedAt: string;
}

/** 「今天碰過」。 */
export interface Touch {
  lang: LangId;
  day: Day;
  how: 'tick' | 'open';
  at: string;
}

export type ScheduleSlot = LangId | 'flex';
export type SpeechRate = 0.75 | 1 | 1.25;
export type ThemeChoice = 'auto' | 'light' | 'dark';

export interface Settings {
  /** 週表：星期幾（'0' 是週日）→ 語言或彈性。1C 才有畫面。 */
  schedule: Record<string, ScheduleSlot>;
  /** 每個語言選定的 voice（voiceURI）。 */
  voices: Partial<Record<LangId, string>>;
  rate: SpeechRate;
  /** 答完念一次正解。 */
  speakAnswer: boolean;
  theme: ThemeChoice;
}

export const DEFAULT_SETTINGS: Settings = {
  schedule: {},
  voices: {},
  rate: 1,
  speakAnswer: true,
  theme: 'auto',
};

export const SPEECH_RATES: readonly SpeechRate[] = [0.75, 1, 1.25];

/** itemState 在記憶體裡的鍵。語言由呼叫端分開。 */
export function stateKey(itemId: ItemId, axis: Axis): string {
  return `${itemId}|${axis}`;
}
