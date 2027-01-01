// 點字看註解：把文章裡的一個字對回詞條。純函式，不分語言。
// 詞條由語言包提供（LangPack.lexicon）：題庫的名詞、動詞，加上基礎字表。
// 可理解度（src/core/coverage.ts）用的是同一份索引。

export interface LexForm {
  /** 文章裡會出現的字形。只能是一個字，不含空白。 */
  form: string;
  /** 同一句裡也要有這個字才算（可分動詞的另一半）。 */
  requires?: string;
  /**
   * 拆成兩半的字，這個字形是哪一半。有寫 requires 才有用：
   *   head：前面那一半（變位的動詞）。它配的是同一句裡、它後面最近的、在子句最後的那個前綴。
   *   tail：後面那一半（前綴）。它自己要在子句的最後，而且前面有一個動詞配的正是它。
   * 沒寫就只看另一半在不在同一行。
   */
  half?: 'head' | 'tail';
  /** 子句的最後後面可以接的字（und、oder…）。後面是標點或行尾一定算。 */
  joiners?: readonly string[];
  /**
   * 這個字形後面通常還接著別的字（冠詞、所有格）。它落在子句最後的時候，排到其他意思後面：
   * 「Was darf es sein?」的 sein 是動詞，不是「他的」。只影響順序，不會讓它查不到。
   */
  leads?: true;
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
  /** 人名、地名。查得到註解，但不算進可理解度。 */
  proper?: true;
  /** 和哪個英文字長得像（念法不一樣）。 */
  alike?: string;
  /** 這個字的補充說明。 */
  note?: string;
}

export interface GlossHit {
  itemId: string;
  type: string;
  lemma: string;
  zh: string;
  info?: string;
  /** 人名、地名。 */
  proper?: true;
  /** 和哪個英文字長得像。 */
  alike?: string;
  /** 這個字的補充說明。 */
  note?: string;
  /** 拆開查的字：這一筆說的是哪一段（j'ai 的 j'）。整個字就查到的沒有這個欄位。 */
  part?: string;
}

/** 這個語言查字的規則。由語言包給（LangPack.glossRules）；沒給就是只查整個字。 */
export interface GlossRules {
  /**
   * 整個字對不到詞條時，在撇號和連字號的地方拆開，一段一段查（法文的 j'ai、est-ce、dis-moi）。
   * 撇號留在前面那一段（j'），所以縮寫的字形要在詞條裡：由語言包的 lexicon 加。
   */
  split?: boolean;
}

export type GlossIndex = ReadonlyMap<string, readonly { entry: LexEntry; form: LexForm }[]> & { readonly rules?: GlossRules };

/** 比對用的鍵：不分大小寫，變音符統一成 NFC。 */
export function glossKey(word: string): string {
  return word.normalize('NFC').toLowerCase();
}

export function buildGlossIndex(entries: readonly LexEntry[], rules?: GlossRules): GlossIndex {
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
  return rules ? Object.assign(index, { rules }) : index;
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

const isWordToken = (token: TextToken | undefined): token is TextToken => token !== undefined && token.word;

type Candidate = { entry: LexEntry; form: LexForm };

/** 第一個字母是大寫（有大小寫之分的字母才算）。 */
function startsUpper(text: string): boolean {
  const first = text.charAt(0);
  return first !== first.toLowerCase();
}

/** 第一個字母是小寫。數字這類沒有大小寫的不算。 */
function startsLower(text: string): boolean {
  const first = text.charAt(0);
  return first !== first.toUpperCase();
}

/** 一句話結束的標點。一行裡可以有不只一句，拆開的兩半要在同一句裡。 */
const SENTENCE_END = /[.!?:;…]/;

/** 這個字在句子的開頭：前面沒有字，或前面是句號、問號、驚嘆號、冒號。句首的大寫看不出詞類。 */
function startsSentence(tokens: readonly TextToken[], at: number): boolean {
  for (let i = at - 1; i >= 0; i--) {
    const token = tokens[i] as TextToken;
    if (token.word) return false;
    if (/[.!?:…]/.test(token.text)) return true;
  }
  return true;
}

/** 第 at 個 token 所在的那一句：從哪個 token 到哪個 token（都含）。 */
function sentenceSpan(tokens: readonly TextToken[], at: number): readonly [number, number] {
  let start = at;
  for (let i = at - 1; i >= 0; i--) {
    const token = tokens[i] as TextToken;
    if (!token.word && SENTENCE_END.test(token.text)) break;
    start = i;
  }
  let end = at;
  for (let i = at + 1; i < tokens.length; i++) {
    const token = tokens[i] as TextToken;
    if (!token.word && SENTENCE_END.test(token.text)) break;
    end = i;
  }
  return [start, end];
}

/**
 * 這個字在子句的最後：
 * - 後面沒有東西了，或標點緊跟在它後面（句號、逗號、右引號、右括號）；
 * - 或隔一個空白之後是破折號；
 * - 或下一個字是可以接在子句後面的字（und、oder…）。
 * 隔一個空白才出現的左引號、左括號不算：「ein „Geschenk“」的 ein 後面還有東西。
 */
function closesClause(tokens: readonly TextToken[], at: number, joiners: readonly string[]): boolean {
  const next = tokens[at + 1];
  if (next === undefined) return true;
  if (!next.word) {
    if (/^\S/.test(next.text)) return true;
    if (/^\s+[–—-](\s|$)/.test(next.text)) return true;
  }
  const after = next.word ? next : tokens[at + 2];
  return after === undefined || joiners.includes(glossKey(after.text));
}

/** 這個字形對不對得上這個 token 的大小寫：小寫的字對不到開頭大寫的字形。 */
function caseFits(token: TextToken, form: LexForm): boolean {
  return !(startsLower(token.text) && startsUpper(form.form));
}

/**
 * 把第 at 個字當成拆開的動詞（head）：它配到的前綴在哪。
 * 一個動詞只會有一個前綴，所以取同一句裡、它後面最近的、在子句最後的那一個；
 * 「Ich steige aus und steige dann ein.」的第一個 steige 配的是 aus，不是句尾的 ein。
 */
function partnerOf(index: GlossIndex, tokens: readonly TextToken[], at: number): { at: number; entries: ReadonlySet<LexEntry> } | undefined {
  const token = tokens[at];
  if (!isWordToken(token)) return undefined;
  const end = sentenceSpan(tokens, at)[1];
  let best: number | undefined;
  let entries = new Set<LexEntry>();
  for (const c of index.get(glossKey(token.text)) ?? []) {
    if (c.form.half !== 'head' || c.form.requires === undefined || !caseFits(token, c.form)) continue;
    const other = glossKey(c.form.requires);
    for (let j = at + 1; j <= end; j++) {
      const t = tokens[j];
      if (!isWordToken(t) || glossKey(t.text) !== other || !closesClause(tokens, j, c.form.joiners ?? [])) continue;
      if (best === undefined || j < best) {
        best = j;
        entries = new Set([c.entry]);
      } else if (j === best) entries.add(c.entry);
      break;
    }
  }
  return best === undefined ? undefined : { at: best, entries };
}

/** 這個字形在這個位置算不算。只有拆成兩半的字形要看前後。 */
function fits(index: GlossIndex, tokens: readonly TextToken[], at: number, c: Candidate): boolean {
  const { form } = c;
  if (form.requires === undefined) return true;
  const other = glossKey(form.requires);
  const isOther = (i: number) => isWordToken(tokens[i]) && glossKey((tokens[i] as TextToken).text) === other;
  if (form.half === 'head') {
    const partner = partnerOf(index, tokens, at);
    return partner !== undefined && partner.entries.has(c.entry) && isOther(partner.at);
  }
  if (form.half === 'tail') {
    const start = sentenceSpan(tokens, at)[0];
    for (let i = start; i < at; i++) {
      if (!isOther(i)) continue;
      const partner = partnerOf(index, tokens, i);
      if (partner !== undefined && partner.at === at && partner.entries.has(c.entry)) return true;
    }
    return false;
  }
  for (let i = 0; i < tokens.length; i++) if (i !== at && isOther(i)) return true;
  return false;
}

/**
 * 查一行裡的第 at 個 token（tokenizeLine 的索引）。不是字就什麼都沒有。
 *
 * - 小寫的字對不到開頭大寫的字形：morgen 不是 der Morgen，essen 不是 das Essen。
 * - 拆成兩半的字（可分動詞）要兩半在同一句、先後也對、前綴在子句的最後才算，而且排最前面。
 * - 後面通常還接著別的字的字形（冠詞、所有格），落在子句最後時排到後面。
 * - 不在句首的字，大小寫一樣的字形排前面（句中的 Essen 先列名詞）。
 * - 其他照詞條的順序；同一個項目只回一次。
 * - 整個字對不到、而這個語言開了「拆開查」：照順序回每一段查到的（見 lookupParts）。
 */
export function lookupAt(index: GlossIndex, tokens: readonly TextToken[], at: number): GlossHit[] {
  const parts = lookupParts(index, tokens, at);
  if (parts === undefined) return lookupWhole(index, straightenAt(index, tokens, at), at);
  return parts.flatMap((part) => part.hits.map((hit) => ({ ...hit, part: part.text })));
}

/**
 * 開了「拆開查」的語言：把這個字裡彎的撇號（’）換成直的再查，詞條裡縮寫的字形寫的是直的。
 * 沒開的語言、沒有彎撇號的字，回傳原本那一份。
 */
function straightenAt(index: GlossIndex, tokens: readonly TextToken[], at: number): readonly TextToken[] {
  const token = tokens[at];
  if (index.rules?.split !== true || token === undefined || !token.text.includes('’')) return tokens;
  return [...tokens.slice(0, at), { ...token, text: token.text.replace(/’/g, "'") }, ...tokens.slice(at + 1)];
}

/** 拆開查的字的一段。 */
export interface GlossPart {
  /** 這一段在文章裡的寫法：j'、ai。撇號一律是直的。 */
  text: string;
  /** 帶著撇號的那一段（縮寫：j'、l'、qu'）。 */
  elided: boolean;
  hits: GlossHit[];
}

/**
 * 把一個字在撇號和連字號的地方拆開。撇號留在前面那一段（j' 和 ai）；連字號不留（dis 和 moi）。
 * 連字號連著的那一串先整個試（keep 說它是不是一個字），是的話不拆：l'après-midi 是 l' 和 après-midi。
 */
export function splitWord(word: string, keep: (piece: string) => boolean = () => false): { text: string; elided: boolean }[] {
  const out: { text: string; elided: boolean }[] = [];
  // 先在撇號後面切：j'ai → j'、ai；qu'est-ce → qu'、est-ce。
  // 一個字一個字走，不用 regex 的 lookbehind：舊一點的 iPhone 不認得那種寫法，整個站會載不起來。
  const chunks: string[] = [];
  let current = '';
  for (const ch of word) {
    current += ch;
    if (ch === "'" || ch === '’') {
      chunks.push(current);
      current = '';
    }
  }
  if (current !== '') chunks.push(current);
  for (const chunk of chunks) {
    if (chunk === '') continue;
    if (/['’]$/.test(chunk)) {
      out.push({ text: chunk, elided: true });
      continue;
    }
    if (!chunk.includes('-') || keep(chunk)) {
      out.push({ text: chunk, elided: false });
      continue;
    }
    for (const piece of chunk.split('-')) if (piece !== '') out.push({ text: piece, elided: false });
  }
  return out;
}

/**
 * 整個字對不到詞條時，拆開來一段一段查（GlossRules.split）。
 * 回 undefined 表示不用拆：這個語言沒開、不是字、整個字就查得到、或沒有地方可以拆。
 * 有一段查不到，那一段的 hits 就是空的；算不算對到由呼叫端決定（src/core/coverage.ts 的 wordRefAt）。
 */
export function lookupParts(index: GlossIndex, tokens: readonly TextToken[], at: number): GlossPart[] | undefined {
  if (index.rules?.split !== true || !isWordToken(tokens[at]) || !/['’-]/.test(tokens[at].text)) return undefined;
  // 彎的撇號當成直的查：整個字、每一段都一樣。
  const fixed = straightenAt(index, tokens, at);
  const word = (fixed[at] as TextToken).text;
  if (lookupWhole(index, fixed, at).length > 0) return undefined;
  const pieces = splitWord(word, (piece) => index.has(glossKey(piece)));
  if (pieces.length < 2) return undefined;
  // 把這個字換成它的每一段，再照一般的規則查：大小寫、順序都和整個字一樣算。
  const expanded: TextToken[] = [...fixed.slice(0, at), ...pieces.map((piece) => ({ text: piece.text, word: true })), ...fixed.slice(at + 1)];
  return pieces.map((piece, i) => ({ ...piece, hits: lookupWhole(index, expanded, at + i) }));
}

/** 整個字去查，不拆。 */
function lookupWhole(index: GlossIndex, tokens: readonly TextToken[], at: number): GlossHit[] {
  const token = tokens[at];
  if (!isWordToken(token)) return [];
  const candidates = index.get(glossKey(token.text));
  if (!candidates) return [];
  const upper = startsUpper(token.text);
  const initial = startsSentence(tokens, at);
  const usable = candidates.filter((c) => caseFits(token, c.form) && fits(index, tokens, at, c));
  const rank = (c: Candidate): number => {
    const split = c.form.requires !== undefined ? 0 : 4;
    const trailing = c.form.leads === true && closesClause(tokens, at, c.form.joiners ?? []) ? 2 : 0;
    const sameCase = initial || startsUpper(c.form.form) === upper ? 0 : 1;
    return split + trailing + sameCase;
  };
  // sort 是穩定的：同分的照詞條原本的順序。
  const ordered = [...usable].sort((a, b) => rank(a) - rank(b));
  const seen = new Set<string>();
  const hits: GlossHit[] = [];
  for (const { entry, form } of ordered) {
    if (seen.has(entry.itemId)) continue;
    seen.add(entry.itemId);
    const hit: GlossHit = { itemId: entry.itemId, type: entry.type, lemma: entry.lemma, zh: entry.zh };
    if (form.info !== undefined) hit.info = form.info;
    if (entry.proper) hit.proper = true;
    if (entry.alike !== undefined) hit.alike = entry.alike;
    if (entry.note !== undefined) hit.note = entry.note;
    hits.push(hit);
  }
  return hits;
}

/**
 * 查一個字。line 是它所在的那一行；查的是它在這一行第一次出現的地方
 * （先找寫法完全一樣的，沒有才不分大小寫）。知道是第幾個 token 的話用 lookupAt。
 */
export function lookupWord(index: GlossIndex, word: string, line: string): GlossHit[] {
  const tokens = tokenizeLine(line);
  const key = glossKey(word);
  let at = tokens.findIndex((t) => t.word && t.text === word);
  if (at < 0) at = tokens.findIndex((t) => t.word && glossKey(t.text) === key);
  return at < 0 ? [] : lookupAt(index, tokens, at);
}
