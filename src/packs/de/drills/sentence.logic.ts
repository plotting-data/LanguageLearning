import type { PackMeta, Sentence } from '../../../content/schema/shared';
import { matchesWhere, type DrillLogic, type Question } from '../../../core/drill';
import { sameLoose } from '../../../core/normalize';

// 句子：看中文句意（有情境提示 cue 就用 cue），說或打出德文，看答案，自己按對或錯。
// 這是自評的練習：對錯由使用者判斷，這裡不比對打的字。
// 看答案時念出句子、按完直接下一題，都是引擎的事（見 docs/ARCHITECTURE.md 第 7、8 節）。

export const SENTENCE_DRILL_ID = 'de.sentence';

export interface SentencePayload {
  /** 題目：情境提示，沒有就是中文句意。 */
  prompt: string;
  /** 題目是不是情境提示。是的話，答案下面另外顯示中文句意。 */
  fromCue: boolean;
  zh: string;
  /** 德文句子，就是正解。 */
  text: string;
  /** 我寫的、課本 L4。 */
  sourceLabel: string;
  /** 我原本寫錯的句子。 */
  original?: string;
  /** 為什麼這樣改。 */
  why?: string;
  note?: string;
}

export type SentenceQuestion = Question<SentencePayload>;

export interface SentenceResponse {
  /** 使用者打的字。用說的、沒打字就是空字串。 */
  typed: string;
  /** 使用者看了答案之後自己按的：對或錯。 */
  ok: boolean;
}

/** 打的字和答案一樣嗎（只是提醒，對錯還是使用者自己按）。 */
export function matchesSentence(typed: string, text: string): boolean {
  return typed.trim() !== '' && sameLoose(typed, text);
}

export const sentenceLogic: DrillLogic<Sentence, SentencePayload, SentenceResponse, PackMeta> = {
  id: SENTENCE_DRILL_ID,
  itemType: 'sentence',
  label: '句子',
  axis: 'say',
  input: 'speak',
  selfRated: true,

  pool(items, where) {
    return items.filter((s) => matchesWhere(s, where));
  },

  build(item, ctx) {
    const source = ctx.pack.labels.source?.[item.source] ?? item.source;
    const payload: SentencePayload = {
      prompt: item.cue ?? item.zh,
      fromCue: item.cue !== undefined,
      zh: item.zh,
      text: item.text,
      sourceLabel: item.lesson ? `${source} ${item.lesson}` : source,
    };
    if (item.original !== undefined) payload.original = item.original;
    if (item.why !== undefined) payload.why = item.why;
    if (item.note !== undefined) payload.note = item.note;
    return { qid: `${SENTENCE_DRILL_ID}:${item.id}`, itemId: item.id, drill: SENTENCE_DRILL_ID, axis: 'say', payload };
  },

  judge(q, response) {
    return { ok: response.ok, expected: q.payload.text };
  },

  say(q, when) {
    return when === 'answer' ? q.payload.text : null;
  },

  summarize(q) {
    return { prompt: q.payload.prompt, answer: q.payload.text };
  },

  typed(response) {
    return response.typed.trim();
  },
};
