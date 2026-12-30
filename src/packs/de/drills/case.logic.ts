import type { PackMeta } from '../../../content/schema/shared';
import { matchesWhere, type DrillLogic, type Question, type Verdict } from '../../../core/drill';
import { norm } from '../../../core/normalize';
import type { ArtType, Gender } from '../consts';
import type { CaseItem } from '../schema';

// 格填空：句子裡有一個 ___，打出冠詞。
// 介詞＋冠詞題（artType contr）要打整段：im、in der、mit dem。
// 判題規則沿用舊頁面（見 docs/ARCHITECTURE.md 第 7 節）。不做選擇模式。

export const CASE_DRILL_ID = 'de.case';

export interface CasePayload {
  template: string;
  answer: string;
  zh: string;
  artType: ArtType;
  /** 主格、受格、第三格。 */
  caseLabel: string;
  gender: Gender;
  /** 顯示用，例如 der Tisch。 */
  noun: string;
  /** 為什麼是這個格。 */
  trigger: string;
  /** 按「提示」才顯示的選項。 */
  options: string[];
  note?: string;
}

export type CaseQuestion = Question<CasePayload>;

const BLANK = /_{3,}/;

/** 空格前後的兩段。 */
export function splitTemplate(template: string): [string, string] {
  const match = BLANK.exec(template);
  if (!match) return [template, ''];
  return [template.slice(0, match.index), template.slice(match.index + match[0].length)];
}

/** 把空格換成 fill。 */
export function fillTemplate(template: string, fill: string): string {
  const [before, after] = splitTemplate(template);
  return `${before}${fill}${after}`;
}

/** 這一題要打什麼。 */
export function caseAsk(artType: ArtType): string {
  return artType === 'contr' ? '介詞 + 冠詞' : '冠詞';
}

export function judgeCase(p: CasePayload, typed: string): Verdict {
  const verdict: Verdict = { ok: norm(typed) === norm(p.answer), expected: p.answer };
  if (p.note) verdict.note = p.note;
  return verdict;
}

export const caseLogic: DrillLogic<CaseItem, CasePayload, string, PackMeta> = {
  id: CASE_DRILL_ID,
  itemType: 'case',
  label: '格填空',
  axis: 'say',
  input: 'type',

  pool(items, where) {
    return items.filter((c) => matchesWhere(c, where));
  },

  build(item, ctx) {
    const payload: CasePayload = {
      template: item.template,
      answer: item.answer,
      zh: item.zh,
      artType: item.artType,
      caseLabel: ctx.pack.labels.caseType?.[item.caseType] ?? item.caseType,
      gender: item.gender,
      noun: item.noun,
      trigger: item.trigger,
      options: [...(item.options ?? ctx.pack.options?.[item.artType] ?? [])],
    };
    if (item.note !== undefined) payload.note = item.note;
    return { qid: `${CASE_DRILL_ID}:${item.id}`, itemId: item.id, drill: CASE_DRILL_ID, axis: 'say', payload };
  },

  judge(q, response) {
    return judgeCase(q.payload, response);
  },

  say(q, when) {
    // 念整句，聽得到冠詞在句子裡的樣子。
    return when === 'answer' ? fillTemplate(q.payload.template, q.payload.answer) : null;
  },

  summarize(q) {
    return { prompt: q.payload.zh, answer: fillTemplate(q.payload.template, `[${q.payload.answer}]`) };
  },

  typed(response) {
    return response.trim();
  },
};
