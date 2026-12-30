// 德文的常數。執行期（drill）和 schema 都用得到，所以放在沒有 zod 的檔裡。

export const GENDERS = ['m', 'f', 'n', 'pl'] as const;
export type Gender = (typeof GENDERS)[number];

/** 性別對應的定冠詞。pl 是只有複數的名詞。 */
export const ARTICLE: Record<Gender, string> = { m: 'der', f: 'die', n: 'das', pl: 'die' };

export const PERSONS = ['ich', 'du', 'er', 'wir', 'ihr', 'sie'] as const;
export type Person = (typeof PERSONS)[number];

export const VERB_KINDS = ['regular', 'irregular', 'modal', 'vowel', 'separable'] as const;
export const ART_TYPES = ['def', 'indef', 'neg', 'contr'] as const;
export const CASE_TYPES = ['nom', 'akk', 'dat'] as const;
