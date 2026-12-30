import type { PackMeta } from '../../../content/schema/shared';
import { matchesWhere, type DrillLogic, type Question, type Verdict, type VerdictPart } from '../../../core/drill';
import { norm, sameLoose } from '../../../core/normalize';
import { ARTICLE, type Gender } from '../consts';
import type { Noun } from '../schema';

// 名詞性別：看中文，打「冠詞 + 德文」，可以加「, 複數」。
// 判題規則沿用舊頁面（見 docs/ARCHITECTURE.md 第 7 節）。

export const NOUN_DRILL_ID = 'de.noun';

export interface NounPayload {
  zh: string;
  themeLabel: string;
  de: string;
  gender: Gender;
  plural?: string;
  fem?: string;
  ipa?: string;
  note?: string;
}

export type NounQuestion = Question<NounPayload>;

const ARTICLES = ['der', 'die', 'das'];

/** 完整的正解：der Tisch, die Tische。只有複數或不可數的就沒有後半。 */
export function nounAnswer(p: Pick<NounPayload, 'de' | 'gender' | 'plural'>): string {
  const base = `${ARTICLE[p.gender]} ${p.de}`;
  return p.gender !== 'pl' && p.plural ? `${base}, die ${p.plural}` : base;
}

export interface ParsedNoun {
  /** 打的冠詞；沒打是空字串。 */
  article: string;
  word: string;
  /** 逗號後面的複數，已經去掉開頭的 die。沒打是 undefined。 */
  plural: string | undefined;
}

/** 把「der Tisch, Tische」拆開。逗號也接受全形的。 */
export function parseNounAnswer(typed: string): ParsedNoun {
  const parts = typed
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const tokens = norm(parts[0]).split(' ').filter(Boolean);
  let article = tokens[0] ?? '';
  let word = tokens.slice(1).join(' ');
  // 只打了一個字、而且不是冠詞：那個字是單字，冠詞沒打。
  if (tokens.length === 1 && !ARTICLES.includes(article)) {
    word = article;
    article = '';
  }
  const plural = parts.length > 1 ? norm(parts[1]).replace(/^die\s+/, '') : undefined;
  return { article, word, plural };
}

export function judgeNoun(p: NounPayload, typed: string): Verdict {
  const parsed = parseNounAnswer(typed);
  const isBase = sameLoose(parsed.word, p.de);
  const isFem = p.fem !== undefined && sameLoose(parsed.word, p.fem);
  const wordOk = isBase || isFem;
  // 打女性形就要配 die；其他情況配這個字本身的冠詞。
  const wantArticle = isFem && !isBase ? 'die' : ARTICLE[p.gender];
  const articleOk = parsed.article === wantArticle;

  // 有打複數才檢查。只有複數的名詞和不可數名詞沒有複數可對，打了也不算錯。
  const checkPlural = parsed.plural !== undefined && p.gender !== 'pl' && p.plural !== undefined;
  const pluralOk = checkPlural && sameLoose(parsed.plural, p.plural);

  const parts: VerdictPart[] = [
    { label: parsed.article === '' ? '少了冠詞' : '性別', ok: articleOk },
    { label: '單字', ok: wordOk },
  ];
  if (checkPlural) parts.push({ label: '複數', ok: pluralOk });

  const verdict: Verdict = {
    ok: articleOk && wordOk && (!checkPlural || pluralOk),
    expected: nounAnswer(p),
    parts,
  };
  if (p.note) verdict.note = p.note;
  return verdict;
}

export const nounLogic: DrillLogic<Noun, NounPayload, string, PackMeta> = {
  id: NOUN_DRILL_ID,
  itemType: 'noun',
  label: '名詞性別',
  axis: 'say',
  input: 'type',

  pool(items, where) {
    return items.filter((n) => matchesWhere(n, where));
  },

  build(item, ctx) {
    const payload: NounPayload = {
      zh: item.zh,
      themeLabel: ctx.pack.themes.find((t) => t.id === item.theme)?.label ?? item.theme,
      de: item.de,
      gender: item.gender,
    };
    if (item.plural !== undefined) payload.plural = item.plural;
    if (item.fem !== undefined) payload.fem = item.fem;
    if (item.ipa !== undefined) payload.ipa = item.ipa;
    if (item.note !== undefined) payload.note = item.note;
    return { qid: `${NOUN_DRILL_ID}:${item.id}`, itemId: item.id, drill: NOUN_DRILL_ID, axis: 'say', payload };
  },

  judge(q, response) {
    return judgeNoun(q.payload, response);
  },

  say(q, when) {
    // 題目是中文，不念。答完念完整的正解，複數也一起聽。
    return when === 'answer' ? nounAnswer(q.payload) : null;
  },

  summarize(q) {
    return { prompt: q.payload.zh, answer: nounAnswer(q.payload) };
  },

  typed(response) {
    return response;
  },
};
