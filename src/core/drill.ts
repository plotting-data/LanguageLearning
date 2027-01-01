import type { Rng } from './rng';
import type { Axis, DrillId, ItemBase, ItemId, ItemState } from './types';

/** 範圍條件：欄位名 → 要等於的值（或其中之一）。 */
export type Where = Record<string, string | string[] | boolean>;

/** 一個可以練的範圍。內容裡的「去練」連結就是這個形狀。 */
export interface Scope {
  drill: DrillId;
  where?: Where;
  ids?: ItemId[];
}

export interface Question<P = unknown> {
  /** 這一題在回合裡的鍵。 */
  qid: string;
  itemId: ItemId;
  drill: DrillId;
  axis: Axis;
  /** 同一題的出法，例如動詞的人稱。 */
  variant?: string;
  payload: P;
}

export interface VerdictPart {
  label: string;
  ok: boolean;
}

export interface Verdict {
  ok: boolean;
  /** 正解，寫進作答紀錄。 */
  expected: string;
  parts?: VerdictPart[];
  note?: string;
}

export interface BuildContext<M = unknown> {
  rng: Rng;
  state?: ItemState;
  /** 語言包設定（pack.json）。 */
  pack: M;
}

/**
 * Drill 的純邏輯部分：不碰 DOM、不發聲、不存資料。
 * 引擎負責抽題、到期、寫紀錄、結算、重測、標記、念答案。
 */
export interface DrillLogic<I extends ItemBase = ItemBase, P = unknown, R = unknown, M = unknown> {
  id: DrillId;
  itemType: string;
  label: string;
  axis: Axis;
  /** type 打字；arrange 排字塊（不用鍵盤）；speak 說出來（也可以打）；tap 只用按的（不用鍵盤）。 */
  input: 'type' | 'arrange' | 'speak' | 'tap';
  /**
   * 自評：使用者先看答案，再自己按對或錯。
   * 答案在作答前就看過了，所以引擎寫完紀錄直接到下一題，不再停在回饋。
   */
  selfRated?: boolean;
  /** 這個範圍裡可以出的項目。 */
  pool(items: readonly I[], where?: Where): I[];
  /** 把一個項目變成一題。隨機性只能來自 ctx.rng。 */
  build(item: I, ctx: BuildContext<M>): Question<P>;
  judge(q: Question<P>, response: R): Verdict;
  /**
   * 要念的字；null 是不念。只回字串，不發聲。
   * prompt 回的不是 null，就表示這一題的題目是聲音（先播音再作答）：引擎負責播，見 docs/ARCHITECTURE.md 第 7 節。
   */
  say(q: Question<P>, when: 'prompt' | 'answer'): string | null;
  /**
   * 念那一句用第幾個聲音：0 是這個語言主要的聲音，1 起是對話裡其他人的聲音（docs/ARCHITECTURE.md 第 10 節）。
   * 沒寫就一律用主要的聲音。先聽對方講一句再接話的題，對方那一句用 1，自己的示範用 0。
   */
  voice?(q: Question<P>, when: 'prompt' | 'answer'): number;
  /** 結算列顯示的題目與答案。 */
  summarize(q: Question<P>): { prompt: string; answer: string };
  /** 寫進作答紀錄的「我打的內容」。 */
  typed(response: R): string;
}

/** where 的通用比對。項目的欄位可以是單值或陣列。 */
export function matchesWhere(item: object, where?: Where): boolean {
  if (!where) return true;
  const record = item as Record<string, unknown>;
  for (const [key, want] of Object.entries(where)) {
    const have = record[key];
    if (typeof want === 'boolean') {
      if (Boolean(have) !== want) return false;
      continue;
    }
    const wants = Array.isArray(want) ? want : [want];
    const haves = Array.isArray(have) ? have : [have];
    if (!haves.some((h) => typeof h === 'string' && wants.includes(h))) return false;
  }
  return true;
}
