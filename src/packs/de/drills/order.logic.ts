import type { PackMeta } from '../../../content/schema/shared';
import type { DrillLogic, Question, Verdict } from '../../../core/drill';
import { norm } from '../../../core/normalize';
import { shuffle, type Rng } from '../../../core/rng';
import type { OrderItem } from '../schema';

// 語序：把字塊點成一個句子。
// 判題規則沿用舊頁面（見 docs/ARCHITECTURE.md 第 7 節）。

export const ORDER_DRILL_ID = 'de.order';

export interface OrderPayload {
  zh: string;
  /** 已經洗過的字塊，照這個順序顯示。 */
  tokens: string[];
  answer: string;
  /** 其他也算對的排法。 */
  alt: string[];
  hint?: string;
  note?: string;
}

export type OrderQuestion = Question<OrderPayload>;

/** 回答是排好的字塊，照順序。 */
export type OrderResponse = readonly string[];

/** 排好的字塊接成句子。 */
export function joinTokens(tokens: readonly string[]): string {
  return tokens.join(' ');
}

function isSolved(tokens: readonly string[], answers: readonly string[]): boolean {
  const built = norm(joinTokens(tokens));
  return answers.some((a) => norm(a) === built);
}

/** 洗字塊。洗完剛好就是正解的話再洗；真的洗不開（例如只有一種排法）就算了。 */
export function scramble(tokens: readonly string[], answers: readonly string[], rng: Rng): string[] {
  let out = shuffle(tokens, rng);
  for (let i = 0; i < 8 && isSolved(out, answers); i++) out = shuffle(tokens, rng);
  if (isSolved(out, answers) && out.length > 1) out = [...out.slice(1), out[0] as string];
  return out;
}

export function judgeOrder(p: OrderPayload, response: OrderResponse): Verdict {
  const verdict: Verdict = { ok: isSolved(response, [p.answer, ...p.alt]), expected: p.answer };
  if (p.note) verdict.note = p.note;
  return verdict;
}

export const orderLogic: DrillLogic<OrderItem, OrderPayload, OrderResponse, PackMeta> = {
  id: ORDER_DRILL_ID,
  itemType: 'order',
  label: '語序',
  axis: 'say',
  input: 'arrange',

  pool(items) {
    // 語序題沒有範圍條件。
    return [...items];
  },

  build(item, ctx) {
    const alt = [...(item.alt ?? [])];
    const payload: OrderPayload = {
      zh: item.zh,
      tokens: scramble(item.tokens, [item.answer, ...alt], ctx.rng),
      answer: item.answer,
      alt,
    };
    if (item.hint !== undefined) payload.hint = item.hint;
    if (item.note !== undefined) payload.note = item.note;
    return { qid: `${ORDER_DRILL_ID}:${item.id}`, itemId: item.id, drill: ORDER_DRILL_ID, axis: 'say', payload };
  },

  judge(q, response) {
    return judgeOrder(q.payload, response);
  },

  say(q, when) {
    return when === 'answer' ? q.payload.answer : null;
  },

  summarize(q) {
    return { prompt: q.payload.zh, answer: q.payload.answer };
  },

  typed(response) {
    return joinTokens(response);
  },
};
