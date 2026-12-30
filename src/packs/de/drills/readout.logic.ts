import type { PackMeta } from '../../../content/schema/shared';
import type { DrillLogic, Question, Verdict } from '../../../core/drill';
import { normLoose } from '../../../core/normalize';
import type { ItemBase } from '../../../core/types';
import type { NumberItem, TimeItem } from '../schema';

// 時間、數字：看畫面上的數字（5:30、52），打出德文說法。
// 兩個練習的規則一樣，共用這個檔。判題規則沿用舊頁面（見 docs/ARCHITECTURE.md 第 7 節）。

export const TIME_DRILL_ID = 'de.time';
export const NUMBER_DRILL_ID = 'de.number';

export interface ReadoutPayload {
  /** 顯示的時間或數字。 */
  display: string;
  answer: string;
  /** 其他也對的說法。 */
  alt: string[];
  /** 時間題：口語或正式。 */
  hint?: string;
  /** 念的字和 answer 不同時才有。 */
  say?: string;
  note?: string;
}

export type ReadoutQuestion = Question<ReadoutPayload>;

interface ReadoutItem extends ItemBase {
  display: string;
  answer: string;
  alt?: string[] | undefined;
  hint?: string | undefined;
  say?: string | undefined;
}

export function judgeReadout(p: ReadoutPayload, typed: string): Verdict {
  const got = normLoose(typed);
  const verdict: Verdict = { ok: [p.answer, ...p.alt].some((a) => normLoose(a) === got), expected: p.answer };
  if (p.note) verdict.note = p.note;
  return verdict;
}

function makeReadoutLogic<I extends ReadoutItem>(config: {
  id: string;
  itemType: string;
  label: string;
}): DrillLogic<I, ReadoutPayload, string, PackMeta> {
  return {
    ...config,
    axis: 'say',
    input: 'type',

    pool(items) {
      // 沒有範圍條件。
      return [...items];
    },

    build(item) {
      const payload: ReadoutPayload = { display: item.display, answer: item.answer, alt: [...(item.alt ?? [])] };
      if (item.hint !== undefined) payload.hint = item.hint;
      if (item.say !== undefined) payload.say = item.say;
      if (item.note !== undefined) payload.note = item.note;
      return { qid: `${config.id}:${item.id}`, itemId: item.id, drill: config.id, axis: 'say', payload };
    },

    judge(q, response) {
      return judgeReadout(q.payload, response);
    },

    say(q, when) {
      return when === 'answer' ? (q.payload.say ?? q.payload.answer) : null;
    },

    summarize(q) {
      return { prompt: q.payload.display, answer: q.payload.answer };
    },

    typed(response) {
      return response;
    },
  };
}

export const timeLogic = makeReadoutLogic<TimeItem>({ id: TIME_DRILL_ID, itemType: 'time', label: '時間' });
export const numberLogic = makeReadoutLogic<NumberItem>({ id: NUMBER_DRILL_ID, itemType: 'number', label: '數字' });
