// 德文的常數。執行期（drill）和 schema 都用得到，所以放在沒有 zod 的檔裡。

export const GENDERS = ['m', 'f', 'n', 'pl'] as const;
export type Gender = (typeof GENDERS)[number];

/** 性別對應的定冠詞。pl 是只有複數的名詞。 */
export const ARTICLE: Record<Gender, string> = { m: 'der', f: 'die', n: 'das', pl: 'die' };

/** 性別的中文名稱。 */
export const GENDER_NAME: Record<Gender, string> = { m: '陽性', f: '陰性', n: '中性', pl: '複數' };

export const PERSONS = ['ich', 'du', 'er', 'wir', 'ihr', 'sie'] as const;
export type Person = (typeof PERSONS)[number];

/**
 * 每個人稱可以當主詞的代名詞。動詞反射的答案前面多打主詞也算對。
 * er 這個人稱顯示成「er / sie / es」，三個都接受；Sie 和 sie 比對時不分大小寫。
 */
export const SUBJECTS: Record<Person, readonly string[]> = {
  ich: ['ich'],
  du: ['du'],
  er: ['er', 'sie', 'es'],
  wir: ['wir'],
  ihr: ['ihr'],
  sie: ['sie'],
};

/** 反身代名詞（第四格）。文章的點字註解只比對動詞本身，不含這些。 */
export const REFLEXIVE_PRONOUNS: readonly string[] = ['mich', 'dich', 'sich', 'uns', 'euch'];

export const VERB_KINDS = ['regular', 'irregular', 'modal', 'vowel', 'separable'] as const;
export const ART_TYPES = ['def', 'indef', 'neg', 'contr'] as const;
export type ArtType = (typeof ART_TYPES)[number];
export const CASE_TYPES = ['nom', 'akk', 'dat'] as const;
export type CaseType = (typeof CASE_TYPES)[number];

/**
 * 2026-12-30 從公開內容拿掉的那一批（課本與講義的句子、只由它們組成的文章）的 id。
 * 這些 id 原樣留給不公開的那一包用；公開的 content/ 不能再用（docs/ARCHITECTURE.md 第 14 節第 15 點）。
 * 鍵是型態。
 */
export const DE_LEGACY_PRIVATE_IDS: Readonly<Record<string, RegExp>> = {
  sentence: /^tb\d+$/,
  text: /^tx0(?:0[1-9]|1[0-5])$/,
};
