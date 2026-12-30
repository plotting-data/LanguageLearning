import type { LexEntry, LexForm } from '../../core/gloss';
import type { ItemBase } from '../../core/types';
import { ARTICLE, PERSONS, REFLEXIVE_PRONOUNS } from './consts';
import type { Noun, Verb } from './schema';

// 文章的點字註解：題庫裡的名詞、動詞會以哪些字形出現在句子裡。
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

function verbEntry(v: Verb): LexEntry {
  const separable = v.kind === 'separable';
  // 同一個字形常常不只一種身分（wir sind、sie sind；原形和 wir 的形一樣），合成一筆。
  const byForm = new Map<string, { form: string; requires?: string; labels: string[] }>();
  const add = (form: string, label: string, requires?: string) => {
    if (form === '') return;
    const key = `${form}|${requires ?? ''}`;
    const hit = byForm.get(key);
    if (hit) hit.labels.push(label);
    else byForm.set(key, { form, ...(requires !== undefined ? { requires } : {}), labels: [label] });
  };

  add(v.inf.replace(/^sich\s+/, ''), '原形');
  for (const person of PERSONS) {
    const { finite, prefix } = splitForm(v.forms[person], separable);
    if (prefix === undefined) {
      add(finite, person);
      continue;
    }
    // 主句裡拆開：兩半都在同一行才算。
    add(finite, person, prefix);
    add(prefix, person, finite);
    // 子句裡不拆：einsteige。
    add(`${prefix}${finite}`, person);
  }
  if (v.pp !== undefined) add(v.pp, '過去分詞');

  const forms: LexForm[] = [...byForm.values()].map(({ form, requires, labels }) => ({
    form,
    info: labels.join('、'),
    ...(requires !== undefined ? { requires } : {}),
  }));
  return { itemId: v.id, type: 'verb', lemma: v.inf, zh: v.zh, forms };
}

export function deLexicon(itemsOf: (type: string) => readonly ItemBase[]): LexEntry[] {
  return [...(itemsOf('noun') as readonly Noun[]).map(nounEntry), ...(itemsOf('verb') as readonly Verb[]).map(verbEntry)];
}
