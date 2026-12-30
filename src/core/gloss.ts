// 點字看註解：把文章裡的一個字對回題庫的詞條。純函式，不分語言。
// 詞條由語言包提供（LangPack.lexicon）。1C 的可理解度也會用這份索引。

export interface LexForm {
  /** 文章裡會出現的字形。只能是一個字，不含空白。 */
  form: string;
  /** 同一行裡也要有這個字才算（可分動詞的另一半）。 */
  requires?: string;
  /** 這個字形是什麼：複數、過去分詞、du… */
  info?: string;
}

/** 題庫裡一個可以被查到的項目。 */
export interface LexEntry {
  itemId: string;
  type: string;
  /** 顯示用的原形：der Tisch、einsteigen。 */
  lemma: string;
  zh: string;
  forms: readonly LexForm[];
}

export interface GlossHit {
  itemId: string;
  type: string;
  lemma: string;
  zh: string;
  info?: string;
}

export type GlossIndex = ReadonlyMap<string, readonly { entry: LexEntry; form: LexForm }[]>;

/** 比對用的鍵：不分大小寫，變音符統一成 NFC。 */
export function glossKey(word: string): string {
  return word.normalize('NFC').toLowerCase();
}

export function buildGlossIndex(entries: readonly LexEntry[]): GlossIndex {
  const index = new Map<string, { entry: LexEntry; form: LexForm }[]>();
  for (const entry of entries) {
    for (const form of entry.forms) {
      const key = glossKey(form.form);
      if (key === '' || /\s/.test(key)) continue;
      const list = index.get(key);
      if (list) list.push({ entry, form });
      else index.set(key, [{ entry, form }]);
    }
  }
  return index;
}

export interface TextToken {
  text: string;
  /** 是一個字（可以點）；不是的話是空白或標點。 */
  word: boolean;
}

// 一個字：字母或數字，中間可以有連字號或撇號（U-Bahn、geht's）。
const WORD = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;

/** 把一行切成字和字之間的東西。接起來會等於原本那一行。 */
export function tokenizeLine(text: string): TextToken[] {
  const out: TextToken[] = [];
  let last = 0;
  for (const match of text.matchAll(WORD)) {
    const start = match.index;
    if (start > last) out.push({ text: text.slice(last, start), word: false });
    out.push({ text: match[0], word: true });
    last = start + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), word: false });
  return out;
}

/** 一行裡的每個字（比對用的鍵）。 */
export function lineWords(line: string): string[] {
  return tokenizeLine(line)
    .filter((t) => t.word)
    .map((t) => glossKey(t.text));
}

/**
 * 查一個字。line 是它所在的那一行，用來確認可分動詞的另一半也在。
 * 另一半也在的排前面（比較明確）；同一個項目只回一次。
 */
export function lookupWord(index: GlossIndex, word: string, line: string): GlossHit[] {
  const candidates = index.get(glossKey(word));
  if (!candidates) return [];
  const others = new Set(lineWords(line));
  const usable = candidates.filter((c) => c.form.requires === undefined || others.has(glossKey(c.form.requires)));
  const ordered = [...usable.filter((c) => c.form.requires !== undefined), ...usable.filter((c) => c.form.requires === undefined)];
  const seen = new Set<string>();
  const hits: GlossHit[] = [];
  for (const { entry, form } of ordered) {
    if (seen.has(entry.itemId)) continue;
    seen.add(entry.itemId);
    const hit: GlossHit = { itemId: entry.itemId, type: entry.type, lemma: entry.lemma, zh: entry.zh };
    if (form.info !== undefined) hit.info = form.info;
    hits.push(hit);
  }
  return hits;
}
