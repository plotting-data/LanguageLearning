import type { Chunk, PackMeta } from '../../content/schema/shared';
import { matchesWhere, type DrillLogic, type Question } from '../../core/drill';
import { splitMarked, unmarked, type MarkedPart } from '../../core/mark';
import { pickVariant, variantKey } from '../../core/variants';

// 說出口：看一個情境（或先聽對方講一句），先說出口，再看示範，自己按說出來了沒。
// 這是跨語言共用的練習，語言包只給 id 和名字（docs/ARCHITECTURE.md 第 7 節）。
//
// - 項目是說法（chunk），它配幾個用得到的場合。一題出一個場合，記在 Question.variant；
//   下次出的是另一個場合（src/core/variants.ts），所以練的是這個說法，不是背某一句。
// - 自評：對錯由使用者判斷，這裡不比對任何東西。問的是示範裡標出來的那一塊說出來了沒。
// - 有「對方先說的那一句」的場合，題目是聲音：say(q, 'prompt') 回那一句，由引擎播，這裡不發聲。
// - 要會用，所以狀態記在 say 那一軸。

export interface ChunkPayload {
  /** 說法本身，和它的意思。 */
  chunk: string;
  chunkZh: string;
  /** 情境：中文寫的場合。 */
  cue: string;
  /** 對方先說的那一句：看答案時顯示的字，和交給語音的字。 */
  heard?: { text: string; say: string };
  /** 示範的那一句，拆成標出來的和沒標的幾段。 */
  parts: MarkedPart[];
  /** 示範的那一句（沒有星號）：就是正解。 */
  text: string;
  /** 念示範時交給語音的字。 */
  say: string;
  zh: string;
  /** 直白也可以的說法。 */
  plain?: string;
  note?: string;
}

export type ChunkQuestion = Question<ChunkPayload>;

export interface ChunkResponse {
  /** 使用者看了示範之後自己按的：標出來的那一塊說出來了沒。 */
  ok: boolean;
}

export interface ChunkOptions {
  /** 「語言.名稱」，例如 en.chunk。 */
  id: string;
  /** 顯示在語言首頁和回合上面的名字。 */
  label: string;
  /** 出哪一種內容。沒寫就是說法（chunk）。 */
  itemType?: string;
}

export function chunkLogic(options: ChunkOptions): DrillLogic<Chunk, ChunkPayload, ChunkResponse, PackMeta> {
  const { id, label } = options;
  return {
    id,
    itemType: options.itemType ?? 'chunk',
    label,
    axis: 'say',
    input: 'tap',
    selfRated: true,

    pool(items, where) {
      return items.filter((item) => matchesWhere(item, where));
    },

    build(item, ctx) {
      const index = pickVariant(item.uses.length, ctx.state?.variants, ctx.rng);
      // uses 至少有一個（schema 擋掉空的）；index 一定在範圍裡。
      const use = item.uses[index] ?? item.uses[0];
      if (!use) throw new Error(`${item.id} 沒有任何場合`);
      const text = unmarked(use.text);
      const payload: ChunkPayload = {
        chunk: item.text,
        chunkZh: item.zh,
        cue: use.cue,
        parts: splitMarked(use.text),
        text,
        say: use.say ?? text,
        zh: use.zh,
      };
      if (use.heard !== undefined) payload.heard = { text: use.heard.text, say: use.heard.say ?? use.heard.text };
      if (use.plain !== undefined) payload.plain = use.plain;
      if (item.note !== undefined) payload.note = item.note;
      const variant = variantKey(index);
      return { qid: `${id}:${item.id}:${variant}`, itemId: item.id, drill: id, axis: 'say', variant, payload };
    },

    judge(q, response) {
      return { ok: response.ok, expected: q.payload.text };
    },

    // 對方先說的那一句是題目；看答案時念示範。
    say(q, when) {
      if (when === 'prompt') return q.payload.heard?.say ?? null;
      return q.payload.say;
    },

    // 對方那一句用對話裡第二個人的聲音，自己的示範用主要的聲音。
    voice(_q, when) {
      return when === 'prompt' ? 1 : 0;
    },

    // 結算列：上面是情境，下面是示範的那一句。
    summarize(q) {
      return { prompt: q.payload.cue, answer: q.payload.text };
    },

    typed() {
      return '';
    },
  };
}
