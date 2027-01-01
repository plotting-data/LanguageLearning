import type { ComponentType } from 'preact';
import type { PackMeta } from '../content/schema/shared';
import type { DrillLogic, Question, Verdict } from '../core/drill';
import type { GlossRules, LexEntry } from '../core/gloss';
import type { MainMode } from '../core/path';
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
  /**
   * 先播音再作答的練習用：播這一題的聲音（say(q, 'prompt') 回的那一句）。
   * 要在點擊的同步呼叫裡叫，引擎才能在同一個呼叫裡發聲。練習自己不碰語音。
   * 回 false 表示這一次沒有念出去（這台裝置沒有這個語言的語音）：畫面不要當成聽過了。
   */
  onListen?(): boolean | void;
  /**
   * 這一題的聲音引擎已經播過了：上一題按完的那一下，引擎接著播了這一題。
   * 一輪的第一題不會是 true（每次載入後的第一句一定要自己按）。
   */
  promptPlayed?: boolean | undefined;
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
  /**
   * 對話裡其他說話者用的聲音，照名字排先後（比對方式和 prefer 一樣）。
   * 有寫的語言，對話裡每個人一個聲音：使用者當的那個人（文章的 role；沒寫就是第一個出現的人）用設定裡選的那個，
   * 其他人從這台裝置別的人聲裡挑。
   * 沒寫就是每一行都用同一個聲音。
   */
  cast?: readonly string[];
  /** 設定頁「試聽」念的句子。 */
  sample: string;
}

/** 這個語言主要練哪種模式（LEARNING.md 的「轉移」）。它怎麼排三步在 src/core/path.ts。 */
export type { MainMode };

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
  /** 查字的規則：整個字對不到時要不要拆開查（法文的 j'ai）。沒寫就只查整個字。 */
  glossRules?: GlossRules;
  /**
   * 文章清單要不要標可理解度。false 是不標：詞條只是「點得到註解的字」，
   * 不能當成「已經會的字」（法文還在初級，名詞、動詞都收在字表裡）。沒寫就是標。
   */
  coverage?: false;
  /**
   * 聽完那一篇「說說大意」用哪個語言說。target：用這個語言自己說（英文）。沒寫就是用中文說。
   */
  gist?: 'target';
  /** Phase 3：這個項目今天能不能出（英文「只練教過的」）。沒有就是全部能出。 */
  gate?(item: ItemBase, today: Day): boolean;
}
