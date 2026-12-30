import type { Word } from '../../content/schema/shared';
import type { LexEntry, LexForm } from '../../core/gloss';
import type { ItemBase } from '../../core/types';
import { ARTICLE, PERSONS, REFLEXIVE_PRONOUNS } from './consts';
import type { Noun, Verb } from './schema';

// 文章的點字註解：題庫裡的名詞、動詞，以及基礎字表的字，會以哪些字形出現在句子裡。
// 查詞本身在 src/core/gloss.ts；這裡只負責把德文的項目攤成字形。

function nounEntry(n: Noun): LexEntry {
  const forms: LexForm[] = [{ form: n.de }];
  if (n.plural !== undefined && n.plural !== n.de) forms.push({ form: n.plural, info: '複數' });
  if (n.fem !== undefined) forms.push({ form: n.fem, info: '女性形' });
  return { itemId: n.id, type: 'noun', lemma: `${ARTICLE[n.gender]} ${n.de}`, zh: n.zh, forms };
}

/** 「stelle mich … vor」→ 動詞本身 stelle、前綴 vor。反身代名詞不算。 */
function splitForm(form: string, separable: boolean): { finite: string; prefix: string | undefined } {
  const parts = form
    .replace(/…/g, ' ')
    .split(/\s+/)
    .filter((part) => part !== '' && !REFLEXIVE_PRONOUNS.includes(part.toLowerCase()));
  const finite = parts[0] ?? '';
  const prefix = separable && parts.length > 1 ? parts[parts.length - 1] : undefined;
  return { finite, prefix };
}

/**
 * 子句的最後後面可以接的字。拆開的前綴放在子句的最後，所以它後面只會是標點、行尾，或這幾個字：
 * - 連接詞：「Ich räume auf und kaufe ein.」的 auf 是前綴，「auf den Tisch」的 auf 不是。
 * - 比較的 als、wie：「Ich stehe früher auf als du.」
 */
export const CLAUSE_JOINERS: readonly string[] = ['und', 'oder', 'aber', 'denn', 'sondern', 'als', 'wie'];

function verbEntry(v: Verb): LexEntry {
  const separable = v.kind === 'separable';
  // 同一個字形常常不只一種身分（wir sind、sie sind；原形和 wir 的形一樣），合成一筆。
  const byForm = new Map<string, { form: string; split?: { requires: string; half: 'head' | 'tail' }; labels: string[] }>();
  const add = (form: string, label: string, split?: { requires: string; half: 'head' | 'tail' }) => {
    if (form === '') return;
    const key = `${form}|${split?.requires ?? ''}`;
    const hit = byForm.get(key);
    if (hit) hit.labels.push(label);
    else byForm.set(key, { form, ...(split !== undefined ? { split } : {}), labels: [label] });
  };

  add(v.inf.replace(/^sich\s+/, ''), '原形');
  for (const person of PERSONS) {
    const { finite, prefix } = splitForm(v.forms[person], separable);
    if (prefix === undefined) {
      add(finite, person);
      continue;
    }
    // 主句裡拆開：動詞在前、前綴在子句的最後，兩半都在才算。
    add(finite, person, { requires: prefix, half: 'head' });
    add(prefix, person, { requires: finite, half: 'tail' });
    // 子句裡不拆：einsteige。
    add(`${prefix}${finite}`, person);
  }
  if (v.pp !== undefined) add(v.pp, '過去分詞');

  const forms: LexForm[] = [...byForm.values()].map(({ form, split, labels }) => ({
    form,
    info: labels.join('、'),
    ...(split !== undefined ? { ...split, joiners: CLAUSE_JOINERS } : {}),
  }));
  return { itemId: v.id, type: 'verb', lemma: v.inf, zh: v.zh, forms };
}

/**
 * 形容詞放在名詞前面時的字尾：schön → schöne、schöner、schönes、schönen、schönem。
 * 本身以 e 結尾的（müde）只加 r、s、n、m。不照這個規則的（teuer → teure）在字表裡自己寫 forms。
 */
export function adjectiveForms(base: string): string[] {
  const endings = base.endsWith('e') ? ['r', 's', 'n', 'm'] : ['e', 'er', 'es', 'en', 'em'];
  return endings.map((ending) => `${base}${ending}`);
}

/**
 * 基礎字表的一筆。字表有寫 forms 就只用那些；沒寫的話，形容詞自動加字尾。
 * 冠詞和所有格（pos 是 art）後面通常還接著名詞，標成 leads：落在子句最後時排到其他意思後面
 * （sein 在「sein Bruder」是「他的」，在「Was darf es sein?」是動詞）。
 */
function wordEntry(w: Word): LexEntry {
  const others = w.forms ?? (w.pos === 'adj' ? adjectiveForms(w.text) : []);
  const leads = w.pos === 'art' ? ({ leads: true, joiners: CLAUSE_JOINERS } as const) : {};
  const forms: LexForm[] = [{ form: w.text, ...leads }];
  for (const form of others) {
    if (form !== w.text && !forms.some((f) => f.form === form)) forms.push({ form, info: '變化形', ...leads });
  }
  const entry: LexEntry = { itemId: w.id, type: 'word', lemma: w.text, zh: w.zh, forms };
  if (w.pos === 'name') entry.proper = true;
  return entry;
}

/**
 * 基礎字表在前，題庫的名詞、動詞在後。
 * 同一個字形兩邊都有時（meine：mein 的變化形，也是 meinen 的 ich），多半是字表的那個意思，所以先列。
 */
export function deLexicon(itemsOf: (type: string) => readonly ItemBase[]): LexEntry[] {
  return [
    ...(itemsOf('word') as unknown as readonly Word[]).map(wordEntry),
    ...(itemsOf('noun') as readonly Noun[]).map(nounEntry),
    ...(itemsOf('verb') as readonly Verb[]).map(verbEntry),
  ];
}
