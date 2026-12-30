import type { PackMeta } from '../../../content/schema/shared';
import { matchesWhere, type DrillLogic, type Question, type Verdict } from '../../../core/drill';
import { normLoose } from '../../../core/normalize';
import { pick, type Rng } from '../../../core/rng';
import type { ItemState } from '../../../core/types';
import { PERSONS, SUBJECTS, type Person } from '../consts';
import type { Verb } from '../schema';

// 動詞反射：看「人稱 + 原形」，打出變化形。
// SRS 的單位是動詞；一題只出一個人稱（Question.variant）。
// 判題規則沿用舊頁面（見 docs/ARCHITECTURE.md 第 7 節）。沒有計時。

export const VERB_DRILL_ID = 'de.verb';

export interface VerbPayload {
  inf: string;
  zh: string;
  kindLabel: string;
  person: Person;
  /** 顯示用：er / sie / es。 */
  personLabel: string;
  /** 這個人稱的變化形，就是正解。可分動詞寫成「steige … ein」。 */
  form: string;
  /** 六個人稱，答完整個列出來。 */
  forms: Record<Person, string>;
  ipa?: string;
  note?: string;
}

export type VerbQuestion = Question<VerbPayload>;

/**
 * 這次出哪個人稱：
 * 1. 上次答錯的先出（有好幾個就出最久沒出的）。
 * 2. 再來是還沒出過的。
 * 3. 都出過、也都對，就出最久沒出的。
 * 同分用亂數挑。
 */
export function pickPerson(variants: ItemState['variants'], rng: Rng): Person {
  const seen = variants ?? {};
  const at = (p: Person): string => seen[p]?.at ?? '';
  const oldest = (list: readonly Person[]): Person => {
    const first = list.map(at).sort()[0] ?? '';
    return pick(
      list.filter((p) => at(p) === first),
      rng,
    ) as Person;
  };

  const wrong = PERSONS.filter((p) => seen[p]?.ok === false);
  if (wrong.length > 0) return oldest(wrong);
  const fresh = PERSONS.filter((p) => seen[p] === undefined);
  if (fresh.length > 0) return pick(fresh, rng) as Person;
  return oldest(PERSONS);
}

/** 完整的正解：du bist、ich steige … ein。 */
export function verbAnswer(p: Pick<VerbPayload, 'person' | 'form'>): string {
  return `${p.person} ${p.form}`;
}

export function judgeVerb(p: VerbPayload, typed: string): Verdict {
  const got = normLoose(typed);
  const want = normLoose(p.form);
  // 只打變化形，或前面加主詞，都算對。
  const ok = got === want || SUBJECTS[p.person].some((subject) => got === `${subject} ${want}`);
  const verdict: Verdict = { ok, expected: verbAnswer(p) };
  if (p.note) verdict.note = p.note;
  return verdict;
}

export const verbLogic: DrillLogic<Verb, VerbPayload, string, PackMeta> = {
  id: VERB_DRILL_ID,
  itemType: 'verb',
  label: '動詞反射',
  axis: 'say',
  input: 'type',

  pool(items, where) {
    return items.filter((v) => matchesWhere(v, where));
  },

  build(item, ctx) {
    const person = pickPerson(ctx.state?.variants, ctx.rng);
    const payload: VerbPayload = {
      inf: item.inf,
      zh: item.zh,
      kindLabel: ctx.pack.labels.kind?.[item.kind] ?? item.kind,
      person,
      personLabel: ctx.pack.labels.person?.[person] ?? person,
      form: item.forms[person],
      forms: { ...item.forms },
    };
    if (item.ipa !== undefined) payload.ipa = item.ipa;
    if (item.note !== undefined) payload.note = item.note;
    return {
      qid: `${VERB_DRILL_ID}:${item.id}:${person}`,
      itemId: item.id,
      drill: VERB_DRILL_ID,
      axis: 'say',
      variant: person,
      payload,
    };
  },

  judge(q, response) {
    return judgeVerb(q.payload, response);
  },

  say(q, when) {
    // 念「人稱 + 變化形」。可分動詞的「…」不念。
    if (when !== 'answer') return null;
    return verbAnswer(q.payload).replace(/…/g, ' ').replace(/\s+/g, ' ').trim();
  },

  summarize(q) {
    return { prompt: `${q.payload.personLabel} + ${q.payload.inf}`, answer: verbAnswer(q.payload) };
  },

  typed(response) {
    return response;
  },
};
