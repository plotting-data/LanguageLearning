import type { ComponentType } from 'preact';
import type { PackMeta } from '../content/schema/shared';
import type { DrillLogic, Question, Verdict } from '../core/drill';
import type { LexEntry } from '../core/gloss';
import type { Day, ItemBase, LangId } from '../core/types';

// Drill 加上畫面的完整形狀，以及語言包的定義。
// 純邏輯的部分（DrillLogic）在 src/core/drill.ts。

export interface DrillViewProps<P = unknown, R = unknown> {
  q: Question<P>;
  /** ask：作答中。feedback：已經判過，顯示正解。 */
  phase: 'ask' | 'feedback';
  /** feedback 時才有。 */
  verdict?: Verdict | undefined;
  /** 使用者送出答案。要在點擊或按鍵的同步呼叫裡叫，引擎才能在同一個呼叫裡發聲。 */
  onAnswer(response: R): void;
  /**
   * 自評的練習用：答案已經顯示出來了。
   * 要在「看答案」那個點擊（或按鍵）的同步呼叫裡叫，引擎才能在同一個呼叫裡念出正解。
   * 練習自己不碰語音。
   */
  onReveal?(): void;
}

/**
 * 一個練習：純邏輯加畫面。
 * 畫面只管這一題怎麼問、怎麼顯示正解；「下一題」、結算、標記、念答案都是引擎的事。
 */
// 登記表裡放的是各種不同的 drill，項目、題目、回答的型別各不相同。
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface Drill<I extends ItemBase = any, P = any, R = any> extends DrillLogic<I, P, R, PackMeta> {
  render: ComponentType<DrillViewProps<P, R>>;
  /** 語言首頁把這個練習依哪些條件分組列出（例如名詞依 theme）。沒寫就只列「全部」。 */
  browseBy?: readonly string[];
}

/** 用名字猜預設 voice 的線索。 */
export interface SpeechHints {
  /** 例如 de-DE。 */
  locale: string;
  /** 偏好的 voice 名字（不分大小寫，比對名字裡有沒有這個字），越前面越優先。 */
  prefer: readonly string[];
  /** 盡量不要選的。 */
  avoid?: readonly string[];
  /** 設定頁「試聽」念的句子。 */
  sample: string;
}

/** 這個語言主要練哪種模式（LEARNING.md 的「轉移」）。 */
export type MainMode = 'type' | 'speak' | 'listen' | 'read';

export interface LangPack {
  id: LangId;
  name: string;
  /** 內容型態 → content/<lang>/ 裡的檔名（不含 .json）。 */
  files: Record<string, string>;
  /** 週計畫的檔名（不含 .json）。沒有週計畫的語言就不寫。 */
  planFile?: string;
  drills: readonly Drill[];
  mainMode: MainMode;
  speech: SpeechHints;
  /** 文章點字註解用的詞條：哪些項目、會以哪些字形出現。沒有就不提供點字註解。可理解度用的也是這一份。 */
  lexicon?(itemsOf: (type: string) => readonly ItemBase[]): LexEntry[];
  /** lexicon 會讀哪幾種內容。沒有練習在用的型態（基礎字表）要列在這裡，app 才會先把它載進來。 */
  lexiconTypes?: readonly string[];
  /** Phase 3：這個項目今天能不能出（英文「只練教過的」）。沒有就是全部能出。 */
  gate?(item: ItemBase, today: Day): boolean;
}
