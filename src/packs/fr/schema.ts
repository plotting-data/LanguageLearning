import type { z } from 'zod';
import { parseItems, parseObject, type Issue } from '../../content/schema/base';
import {
  PHRASE_MAX_WORDS,
  PackSchema,
  PhraseSchema,
  TEXT_MAX_NEW_WORDS,
  TextItemSchema,
  WordSchema,
  hostOf,
  type PackMeta,
  type Phrase,
  type TextItem,
  type Word,
} from '../../content/schema/shared';
import { countWords, unmatchedWords } from '../../core/coverage';
import { buildGlossIndex, lineWords } from '../../core/gloss';
import type { ItemBase } from '../../core/types';
import { FR_GLOSS_RULES, frLexicon } from './lexicon.logic';

// 整個法文語言包的檢查：每個檔先過 zod，再做跨檔檢查。
// 法文的內容型態都是共用的（小句子、文章、字表），schema 在 src/content/schema/shared.ts；
// 這裡是法文自己的規格（docs/CONTENT.md「法文」）。
//
// 這個檔在執行期不載入。

export interface FrContent {
  pack: PackMeta;
  phrases: Phrase[];
  texts: TextItem[];
  words: Word[];
}

/** content/fr/ 裡的檔名（不含 .json）。 */
export const FR_ITEM_FILES = ['phrases', 'texts', 'words'] as const;
export type FrItemFile = (typeof FR_ITEM_FILES)[number];
export const FR_OBJECT_FILES = ['pack'] as const;

const ID_PREFIX: Record<FrItemFile, string> = { phrases: 'ph', texts: 'tx', words: 'wd' };

/** 一段對話最多幾個字。規格是 60 到 80，留一點餘裕；再長就拆成兩個單元。 */
export const FR_TEXT_MAX_WORDS = 90;
/** 大意至少幾行（最多幾行是 schema 的 TEXT_MAX_INTRO）。 */
export const FR_INTRO_MIN = 3;
/** 幾個字以上的句子，另外寫的念法（say）可以換掉原文的兩個字；比它短的只能換一個。 */
export const FR_SAY_LONG = 8;

const NBSP = '\u00a0';
const NARROW_NBSP = '\u202f';

/**
 * 法文的標點：? ! ; : 前面要有一個不換行的空白（U+00A0 或 U+202F）。
 * 寫成一般的空白，手機上問號會自己掉到下一行；不空格則不是法文的寫法。
 * 撇號一律用直的（'）：字表和縮寫的字形都是照直的寫的。
 * 回傳問題的說明；沒有問題就是空的。
 */
export function frTypography(text: string): string[] {
  const problems: string[] = [];
  if (text.includes('’')) problems.push("撇號用直的（'），不要用彎的（’）");
  const chars = [...text];
  chars.forEach((ch, i) => {
    const before = chars[i - 1];
    if (ch === '?' || ch === '!' || ch === ';') {
      // 連著的 ?! 只看第一個。
      if (before === '?' || before === '!') return;
      if (before !== NBSP && before !== NARROW_NBSP) problems.push(`「${ch}」前面要有一個不換行的空白`);
      return;
    }
    if (ch === ':') {
      // 時間（10:30）不算。
      if (before !== undefined && /\d/.test(before) && /\d/.test(chars[i + 1] ?? '')) return;
      if (before !== NBSP && before !== NARROW_NBSP) problems.push('「:」前面要有一個不換行的空白');
    }
  });
  return [...new Set(problems)];
}

/** 兩個字的拼法差幾個字母（編輯距離）。 */
function spellingDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) {
      cur[j] = Math.min((prev[j] as number) + 1, (cur[j - 1] as number) + 1, (prev[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length] as number;
}

/**
 * 換上的字是不是原本那個字換個拼法：一個是另一個的開頭（plus → plu、h → heures），或只差幾個字母（content → contant）。
 * 換成阿拉伯數字的也算（dix-neuf → 19）：拼出來的數字語音有時念不對，寫成數字它反而念得對。
 */
function respelled(from: string, to: string): boolean {
  if (/^\d+$/.test(to)) return true;
  return to.startsWith(from) || from.startsWith(to) || spellingDistance(from, to) <= Math.max(2, Math.ceil(from.length / 2));
}

/**
 * 另外寫的念法（say）有沒有問題。它只是把語音念不對的那個字換個拼法（plus → plu），
 * 所以應該和原文幾乎一樣；差很多的多半是原文改過、念法忘了跟著改，聽到的就會和看到的不是同一句。
 * - 原文的字最多換掉一個（FR_SAY_LONG 個字以上的句子可以換兩個）；寫成數字的（19）換成字不算在裡面。
 * - 換上的字要是原本那個字換個拼法，或是把拼出來的數字寫成阿拉伯數字；換掉的一個字可以念成兩個字，一個數字可以念成四個字。
 * 只換一個字、拼法又剛好很像的舊念法擋不到（Ça roule 和 Ça coule），所以校對的人還是要讀 say。
 * 回傳問題的說明；沒有問題就是空的。
 */
export function frSayProblems(text: string, say: string): string[] {
  if (say === text) return ['say 和 text 一樣，不用寫'];
  const words = lineWords(text);
  const added = lineWords(say);
  const gone: string[] = [];
  let numbers = 0;
  for (const word of words) {
    const at = added.indexOf(word);
    if (at !== -1) added.splice(at, 1);
    else if (/^\d+$/.test(word)) numbers += 1;
    else gone.push(word);
  }
  const maxGone = words.length >= FR_SAY_LONG ? 2 : 1;
  const fewEnough = gone.length <= maxGone && added.length <= gone.length * 2 + numbers * 4;
  if (fewEnough && gone.every((word) => added.some((other) => respelled(word, other)))) return [];
  const what = [gone.length > 0 ? `text 的「${gone.join('、')}」不在 say 裡` : '', added.length > 0 ? `say 多了「${added.join('、')}」` : ''].filter((part) => part !== '').join('，');
  return [`say 和 text 差太多：${what}。say 只把念不對的那一兩個字換個拼法；text 改過之後 say 沒有跟著改？`];
}

// 測試和別的檔原本從這裡拿 hostOf；它現在是共用的（每個語言的 resources 都要查主機）。
export { hostOf };

/**
 * 驗證整個法文語言包。files 的鍵是檔名（不含 .json），值是 JSON.parse 的結果。
 */
export function validateFr(files: Record<string, unknown>): { issues: Issue[]; content: FrContent | undefined } {
  const issues: Issue[] = [];
  const known = new Set<string>([...FR_ITEM_FILES, ...FR_OBJECT_FILES]);
  for (const name of Object.keys(files)) {
    if (!known.has(name)) issues.push({ file: `${name}.json`, message: '法文語言包沒有這個檔；檔名打錯了？' });
  }
  for (const name of known) {
    if (!(name in files)) issues.push({ file: `${name}.json`, message: '少了這個檔' });
  }

  const take = <T>(name: FrItemFile, schema: z.ZodType<T>): T[] => {
    if (!(name in files)) return [];
    const parsed = parseItems(`${name}.json`, files[name], schema);
    issues.push(...parsed.issues);
    return parsed.items;
  };

  const packParsed = 'pack' in files ? parseObject('pack.json', files.pack, PackSchema) : undefined;
  if (packParsed) issues.push(...packParsed.issues);
  const pack = packParsed?.value;

  const phrases = take('phrases', PhraseSchema);
  const texts = take('texts', TextItemSchema);
  const words = take('words', WordSchema);
  const byFile: Record<FrItemFile, readonly { id: string; order: number }[]> = { phrases, texts, words };

  // id 不重複、前綴對、同型態的 order 不重複。
  const idFile = new Map<string, FrItemFile>();
  for (const name of FR_ITEM_FILES) {
    const file = `${name}.json`;
    const orders = new Map<number, string>();
    for (const item of byFile[name]) {
      const prev = idFile.get(item.id);
      if (prev) issues.push({ file, id: item.id, message: `id 重複（${prev}.json 也有）` });
      else idFile.set(item.id, name);
      if (item.id.replace(/\d+$/, '') !== ID_PREFIX[name]) {
        issues.push({ file, id: item.id, message: `這個檔的 id 前綴要是 ${ID_PREFIX[name]}` });
      }
      const sameOrder = orders.get(item.order);
      if (sameOrder) issues.push({ file, id: item.id, path: 'order', message: `order 和 ${sameOrder} 重複` });
      else orders.set(item.order, item.id);
    }
  }

  if (pack) {
    if (pack.lang !== 'fr') issues.push({ file: 'pack.json', path: 'lang', message: '這是法文語言包，lang 要是 fr' });
    if (pack.coverage !== undefined && pack.coverage.easy <= pack.coverage.some) {
      issues.push({ file: 'pack.json', path: 'coverage', message: 'easy 要比 some 大（例如 95 和 85）' });
    }
    if (pack.review !== undefined && pack.review.newPerRound > pack.review.size) {
      issues.push({ file: 'pack.json', path: 'review', message: '一輪的新題數不能比一輪的題數多' });
    }
    // 法文的小句子只從今天的複習進來：新題數是 0 的話，新的永遠不會出現。
    if (pack.review !== undefined && pack.review.newPerRound < 1) {
      issues.push({ file: 'pack.json', path: 'review.newPerRound', message: '一輪至少要帶一題新的；寫 0 的話新的小句子永遠不會進來' });
    }
    // 核心集：每個 id 都要是小句子，不重複，不超過上限。
    if (pack.core) {
      const seen = new Set<string>();
      pack.core.ids.forEach((id, i) => {
        const path = `core.ids.${i}`;
        const file = idFile.get(id);
        if (!file) issues.push({ file: 'pack.json', path, message: `${id} 不在內容裡` });
        else if (file !== 'phrases') issues.push({ file: 'pack.json', path, message: `${id} 是 ${file}.json 的項目，沒有練習會出它` });
        if (seen.has(id)) issues.push({ file: 'pack.json', path, message: `${id} 重複` });
        seen.add(id);
      });
      if (pack.core.ids.length > pack.core.limit) {
        issues.push({ file: 'pack.json', path: 'core', message: `核心集有 ${pack.core.ids.length} 題，超過上限 ${pack.core.limit}` });
      }
    }
  }

  // 小句子：新的題是照核心名單的順序進來的，所以每一個都要在名單上，不然今天的複習永遠不會帶它進來。
  const core = new Set(pack?.core?.ids ?? []);
  const phraseByText = new Map<string, string>();
  for (const p of phrases) {
    if (pack && !core.has(p.id)) {
      issues.push({ file: 'phrases.json', id: p.id, message: 'pack.json 的 core.ids 沒有列這一個：今天的複習不會帶它進來' });
    }
    // 同一句只收一次（照字比，不管大小寫和標點）；沒有字的不是一句話。
    const key = lineWords(p.text).join(' ');
    const same = phraseByText.get(key);
    if (key === '') issues.push({ file: 'phrases.json', id: p.id, path: 'text', message: '這一句裡沒有字' });
    else if (same !== undefined) issues.push({ file: 'phrases.json', id: p.id, path: 'text', message: `這一句和 ${same} 重複` });
    else phraseByText.set(key, p.id);
    const count = countWords([{ text: p.text }]);
    if (count > PHRASE_MAX_WORDS) {
      issues.push({ file: 'phrases.json', id: p.id, path: 'text', message: `這一句有 ${count} 個字，上限是 ${PHRASE_MAX_WORDS}；小句子要短到一聽就認得` });
    }
    if (p.from !== undefined && idFile.get(p.from) !== 'texts') {
      issues.push({ file: 'phrases.json', id: p.id, path: 'from', message: `${p.from} 不在 texts.json 裡` });
    }
    for (const [path, value] of [['text', p.text], ['say', p.say]] as const) {
      for (const problem of value === undefined ? [] : frTypography(value)) issues.push({ file: 'phrases.json', id: p.id, path, message: problem });
    }
    for (const problem of p.say === undefined ? [] : frSayProblems(p.text, p.say)) issues.push({ file: 'phrases.json', id: p.id, path: 'say', message: problem });
  }

  // 字表：同一個字只收一次；forms 不重複。
  const wordByText = new Map<string, string>();
  for (const w of words) {
    const same = wordByText.get(w.text);
    if (same !== undefined) issues.push({ file: 'words.json', id: w.id, path: 'text', message: `「${w.text}」和 ${same} 重複` });
    else wordByText.set(w.text, w.id);
    const forms = w.forms ?? [];
    if (forms.includes(w.text) || new Set(forms).size !== forms.length) {
      issues.push({ file: 'words.json', id: w.id, path: 'forms', message: 'forms 不要重複，也不用再寫一次 text' });
    }
    for (const form of [w.text, ...forms]) {
      if (form.includes('’')) issues.push({ file: 'words.json', id: w.id, message: "撇號用直的（'），不要用彎的（’）" });
    }
  }

  // 文章：字數、大意、新字、說話者、去看的連結。對照的詞條和點字註解是同一份。
  const lexItems: Record<string, readonly ItemBase[]> = { word: words };
  const glossIndex = buildGlossIndex(
    frLexicon((type) => lexItems[type] ?? []),
    FR_GLOSS_RULES,
  );
  const hosts = new Set((pack?.out?.hosts ?? []).map((host) => host.toLowerCase()));
  for (const t of texts) {
    const file = 'texts.json';
    const count = countWords(t.lines);
    if (count > FR_TEXT_MAX_WORDS) {
      issues.push({ file, id: t.id, path: 'lines', message: `這一段有 ${count} 個字，上限是 ${FR_TEXT_MAX_WORDS}；拆成兩個單元` });
    }
    const intro = t.intro ?? [];
    if (intro.length < FR_INTRO_MIN) {
      issues.push({ file, id: t.id, path: 'intro', message: `大意要有 ${FR_INTRO_MIN} 到 5 句：聽之前先讀，知道接下來在講什麼` });
    }

    const all = [...intro, ...t.lines];
    const fresh = unmatchedWords(glossIndex, all);
    if (fresh.length > TEXT_MAX_NEW_WORDS) {
      issues.push({
        file,
        id: t.id,
        path: 'lines',
        message: `字表對不到的字有 ${fresh.length} 個（${fresh.join('、')}），上限是 ${TEXT_MAX_NEW_WORDS}。加進 words.json，不然換一個字表有的字`,
      });
    } else {
      // 對不到的字點了沒有個別的註解，只會顯示那一行的中文和備註，所以它出現的每一行都要有備註。
      const need = (line: { text: string; note?: string | undefined }, path: string) => {
        if (line.note !== undefined) return;
        const here = unmatchedWords(glossIndex, [line]);
        if (here.length > 0) issues.push({ file, id: t.id, path, message: `這一行有字表對不到的字（${here.join('、')}）卻沒有備註；把它的意思寫在這一行的 note` });
      };
      intro.forEach((line, i) => need(line, `intro.${i}.note`));
      t.lines.forEach((line, i) => need(line, `lines.${i}.note`));
    }

    // 標點，和另外寫的念法（say）。大意和對話的行一樣查。
    const written = (line: { text: string; say?: string | undefined }, path: string) => {
      for (const problem of frTypography(line.text)) issues.push({ file, id: t.id, path: `${path}.text`, message: problem });
      if (line.say === undefined) return;
      for (const problem of [...frTypography(line.say), ...frSayProblems(line.text, line.say)]) issues.push({ file, id: t.id, path: `${path}.say`, message: problem });
    };
    intro.forEach((line, i) => written(line, `intro.${i}`));
    t.lines.forEach((line, i) => written(line, `lines.${i}`));

    if (t.say !== undefined && t.say.line > t.lines.length) {
      issues.push({ file, id: t.id, path: 'say.line', message: `這一篇只有 ${t.lines.length} 行，沒有第 ${t.say.line} 行` });
    }
    const speakers = new Set(t.lines.flatMap((line) => (line.speaker !== undefined ? [line.speaker] : [])));
    if (t.kind === 'dialogue' && speakers.size < 2) {
      issues.push({ file, id: t.id, path: 'lines', message: '對話（dialogue）至少要有兩個說話者；沒有說話者的話 kind 寫 prose' });
    }
    if (t.kind === 'prose' && speakers.size > 0) {
      issues.push({ file, id: t.id, path: 'lines', message: '短文（prose）的行不寫 speaker；有人對話的話 kind 寫 dialogue' });
    }

    // 關掉站自己那一行「這一次怎麼看」的，要自己寫怎麼看：不然畫面上沒有任何提示。
    if (t.out?.hint === false && t.out.how === undefined) {
      issues.push({ file, id: t.id, path: 'out.how', message: '寫了 "hint": false，站的那一行提示不會顯示，所以要自己寫 how（怎麼看）' });
    }
    // 站外的連結：公開的內容只連官方的來源，主機要列在 pack.json 的 out.hosts。
    if (t.out?.url !== undefined) {
      const host = hostOf(t.out.url);
      if (host === undefined) issues.push({ file, id: t.id, path: 'out.url', message: '看不懂這個連結；要是 https:// 開頭的網址' });
      else if (!hosts.has(host)) {
        issues.push({ file, id: t.id, path: 'out.url', message: `${host} 不在 pack.json 的 out.hosts 裡；只連列出來的官方來源` });
      }
    }
  }

  const complete = issues.length === 0 && pack !== undefined;
  return { issues, content: complete ? { pack, phrases, texts, words } : undefined };
}
