// 使用者資料與 drill 的共用型別。這個檔不依賴任何其他模組。

export const LANG_IDS = ['de', 'es', 'en', 'ja', 'fr'] as const;
export type LangId = (typeof LANG_IDS)[number];

/** 本地日期 YYYY-MM-DD。一天的分界是本地半夜。 */
export type Day = string;

/**
 * 一個項目練的是哪一邊。say：要會用（打得出來、說得出來）。read：聽得懂、看得懂就好。
 * 德文全是 say；法文的小句子是 read。兩軸的狀態分開記。
 */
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
  /** 0–7：已通過幾個間隔。 */
  reps: number;
  due: Day;
  /** 畢業的那一天：最後一階到期後答對。有這個欄位就不再算到期。 */
  retired?: Day;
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
  /** 新題第一次見面就答錯的那一筆。它不寫狀態，也不算進錯誤模式。 */
  fresh?: true;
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

/** 語言包自己的狀態：週計畫勾選、text 讀聽紀錄（kind: 'text'）、之後的單元過關。 */
export interface PackState {
  lang: LangId;
  kind: string;
  id: string;
  value: unknown;
  updatedAt: string;
}

/** 「今天碰過」。tick 是使用者自己按的；open 是站記的（聽讀了一篇）。 */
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
  /** 週表：星期幾（'0' 是週日）→ 語言或彈性。沒寫的日子是彈性。 */
  schedule: Record<string, ScheduleSlot>;
  /** 使用者自己寫的那一句：「每天＿＿之後做三步」。顯示在首頁的按鈕下面。 */
  anchor: string;
  /** 還沒有語言包的語言，舊頁面的網址。只存在裝置上。 */
  oldPages: Partial<Record<LangId, string>>;
  /** 每個語言選定的 voice（voiceURI）。 */
  voices: Partial<Record<LangId, string>>;
  rate: SpeechRate;
  /** 答完念一次正解。 */
  speakAnswer: boolean;
  theme: ThemeChoice;
}

export const DEFAULT_SETTINGS: Settings = {
  schedule: {},
  anchor: '',
  oldPages: {},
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
