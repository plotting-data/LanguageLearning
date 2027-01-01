import type { Word } from '../../content/schema/shared';
import type { GlossRules, LexEntry, LexForm } from '../../core/gloss';
import type { ItemBase } from '../../core/types';

// 法文文章的點字註解：字表的每一個字，會以哪些字形出現在句子裡。
// 查詞本身在 src/core/gloss.ts；這裡只負責把法文的字攤成字形。
//
// 法文沒有名詞、動詞的題庫，所以字表名詞和動詞都收，動詞的變位寫在 forms。
// 這份詞條是「點得到註解的字」，不是「已經會的字」，所以法文不標可理解度（語言包的 coverage 是 false）。

/** 法文的縮寫要拆開查：j'ai 是 j' 和 ai，dis-moi 是 dis 和 moi。 */
export const FR_GLOSS_RULES: GlossRules = { split: true };

/**
 * 母音前會縮寫的字，和它縮寫之後的樣子。字表裡有這個字，詞條就自動加上縮寫的字形，不用另外寫。
 * tu → t' 是口語（t'as、t'es）。
 */
export const ELISIONS: Readonly<Record<string, string>> = {
  je: "j'",
  me: "m'",
  te: "t'",
  tu: "t'",
  se: "s'",
  si: "s'",
  le: "l'",
  la: "l'",
  ne: "n'",
  de: "d'",
  que: "qu'",
  ce: "c'",
  jusque: "jusqu'",
  lorsque: "lorsqu'",
  puisque: "puisqu'",
};

/** 字表的一筆：它本身、forms 寫的字形，加上母音前的縮寫。 */
function wordEntry(w: Word): LexEntry {
  const forms: LexForm[] = [{ form: w.text }];
  const add = (form: string, info: string) => {
    if (!forms.some((f) => f.form === form)) forms.push({ form, info });
  };
  for (const form of w.forms ?? []) add(form, '變化形');
  for (const form of [w.text, ...(w.forms ?? [])]) {
    const elided = ELISIONS[form];
    if (elided !== undefined) add(elided, '母音前的縮寫');
  }
  const entry: LexEntry = { itemId: w.id, type: 'word', lemma: w.lemma ?? w.text, zh: w.zh, forms };
  if (w.pos === 'name') entry.proper = true;
  if (w.alike !== undefined) entry.alike = w.alike;
  if (w.note !== undefined) entry.note = w.note;
  return entry;
}

export function frLexicon(itemsOf: (type: string) => readonly ItemBase[]): LexEntry[] {
  return (itemsOf('word') as unknown as readonly Word[]).map(wordEntry);
}
