import type { z } from 'zod';
import { parseItems, parseObject, type Issue } from '../../content/schema/base';
import { sayProblems } from '../../content/schema/say';
import { ChunkSchema, PackSchema, PhraseSchema, TextItemSchema, type Chunk, type PackMeta, type Phrase, type TextItem } from '../../content/schema/shared';
import { countWords } from '../../core/coverage';
import { lineWords } from '../../core/gloss';
import { markProblems, markedSpans, unmarked } from '../../core/mark';

// 整個英文語言包的檢查：每個檔先過 zod，再做跨檔檢查。
// 英文的內容型態都是共用的（說法、小句子、文章），schema 在 src/content/schema/shared.ts；
// 這裡是英文自己的規格（docs/CONTENT.md「英文」、docs/ARCHITECTURE.md 第 23 節）。
//
// 這個檔在執行期不載入。

export interface EnContent {
  pack: PackMeta;
  chunks: Chunk[];
  phrases: Phrase[];
  texts: TextItem[];
}

/** content/en/ 裡的檔名（不含 .json）。 */
export const EN_ITEM_FILES = ['chunks', 'phrases', 'texts'] as const;
export type EnItemFile = (typeof EN_ITEM_FILES)[number];
export const EN_OBJECT_FILES = ['pack'] as const;

const ID_PREFIX: Record<EnItemFile, string> = { chunks: 'k', phrases: 'ph', texts: 'tx' };

/** 一段對話最多幾個字。規格是 100 到 130，留一點餘裕；再長就拆成兩個單元。 */
export const EN_TEXT_MAX_WORDS = 140;
/** 一個說法至少配幾個場合：同一個說法要在不同的情境裡說，才不是背句子。 */
export const EN_CHUNK_MIN_USES = 2;
/** 聽得懂就好的一句最多幾個字。英文這一批的句子比較長，所以比共用的上限（8）寬。 */
export const EN_PHRASE_MAX_WORDS = 16;
/** 重述的關鍵字至少幾個。 */
export const EN_MIN_KEYWORDS = 3;

const CJK = /[\u3400-\u9fff]/u;

/**
 * 英文的寫法。回傳問題的說明；沒有問題就是空的。
 * - 撇號和引號用直的：彎的在不同的字型和語音上表現不一樣，比對也會對不起來。
 * - 不要有不換行的空白（那是法文標點用的）、連著兩個空白、開頭或結尾的空白。
 */
export function enTypography(text: string): string[] {
  const problems: string[] = [];
  if (/[‘’]/.test(text)) problems.push("撇號用直的（'），不要用彎的（’）");
  if (/[“”]/.test(text)) problems.push('引號用直的（"），不要用彎的（“ ”）');
  if (/[\u00a0\u202f]/.test(text)) problems.push('有不換行的空白；英文用一般的空白');
  if (/ {2}/.test(text)) problems.push('連著兩個空白');
  if (text !== text.trim()) problems.push('開頭或結尾有空白');
  return problems;
}

/**
 * 英文的人聲會念錯的寫法（2027-01-01 在開發的 Mac 上用六個英文人聲查的，docs/ARCHITECTURE.md 23.7）。
 * 規則寫得寬一點，寧可多擋；真的念對的那幾種寫法列在 except。
 */
const EN_PITFALLS: readonly { pattern: RegExp; except?: RegExp; respelled: string; what: string }[] = [
  {
    // go live、The site is live now 會被念成動詞的 live。a live show 這種放在名詞前面的念得對。
    pattern: /\b(go|goes|going|went|gone) live\b|\b(is|are|was|were|be|been|it's|we're|they're|that's) (now |already |still |finally )?live\b/i,
    respelled: 'lyve',
    what: '上線、現場的 live',
  },
  {
    // I read the report yesterday 會被念成現在式。Have you read…、Please read… 念得對。
    pattern: /\b(I|we|you|they|he|she) (already |just |also |never )?read\b.*\b(yesterday|last|ago|earlier|this morning|before)\b/i,
    respelled: 'red',
    what: '過去式的 read',
  },
  {
    // That was close、a close look 有的聲音念成動詞的 close。close to… 念得對。
    pattern: /\b(a|the|very|so|really|too|that was|it was|is|are) close\b/i,
    except: /\bclose to\b/i,
    respelled: 'cloce',
    what: '形容詞的 close',
  },
  {
    // lead time、She will lead the meeting 英式的聲音念成金屬的 lead。take the lead 念得對。
    pattern: /\blead (time|the|a|this|that|our|your|my)\b|\b(will|to|can|could|should|would|I|we|you|they) lead\b/i,
    respelled: 'leed',
    what: '帶頭的 lead',
  },
];

/**
 * 會被念出來的一句裡，有沒有合成語音會念錯、卻沒有另外寫念法的字。
 * 有的話要寫 say，裡面把那個字換成念得對的拼法（lyve、red、cloce、leed）。
 * 回傳問題的說明；沒有問題就是空的。
 */
export function enSpeechPitfalls(text: string, say: string | undefined): string[] {
  const problems: string[] = [];
  for (const rule of EN_PITFALLS) {
    if (!rule.pattern.test(text) || rule.except?.test(text) === true) continue;
    if (!(say ?? '').includes(rule.respelled)) {
      problems.push(`這一句有${rule.what}，合成語音會念錯；另外寫念法（say），把那個字寫成 ${rule.respelled}`);
    }
  }
  // e.g. 有的聲音念成 for example，有的念字母。
  if (/\be\.g\./i.test(text)) problems.push('e.g. 有的聲音會念成字母；直接寫 for example');
  return problems;
}

/**
 * 這個說法有沒有出現在這一行裡。說法中間可以用「…」留位置（run … past …）：
 * 每一段都要照順序、各自連著出現在同一行。
 */
export function lineHasChunk(line: string, chunk: string): boolean {
  const words = lineWords(line);
  let from = 0;
  for (const segment of chunk.split('…')) {
    const needle = lineWords(segment);
    if (needle.length === 0) continue;
    let found = -1;
    for (let i = from; i + needle.length <= words.length; i += 1) {
      if (needle.every((word, k) => words[i + k] === word)) {
        found = i;
        break;
      }
    }
    if (found === -1) return false;
    from = found + needle.length;
  }
  return true;
}

/** 連結的主機（小寫）。不是 https 的網址、帶帳號密碼的，都當成看不懂。 */
function hostOf(url: string): string | undefined {
  const match = /^https:\/\/([^/?#@\s]+)(?:[/?#]|$)/i.exec(url);
  return match?.[1]?.toLowerCase().replace(/:\d+$/, '');
}

/**
 * 驗證整個英文語言包。files 的鍵是檔名（不含 .json），值是 JSON.parse 的結果。
 */
export function validateEn(files: Record<string, unknown>): { issues: Issue[]; content: EnContent | undefined } {
  const issues: Issue[] = [];
  const known = new Set<string>([...EN_ITEM_FILES, ...EN_OBJECT_FILES]);
  for (const name of Object.keys(files)) {
    if (!known.has(name)) issues.push({ file: `${name}.json`, message: '英文語言包沒有這個檔；檔名打錯了？' });
  }
  for (const name of known) {
    if (!(name in files)) issues.push({ file: `${name}.json`, message: '少了這個檔' });
  }

  const take = <T>(name: EnItemFile, schema: z.ZodType<T>): T[] => {
    if (!(name in files)) return [];
    const parsed = parseItems(`${name}.json`, files[name], schema);
    issues.push(...parsed.issues);
    return parsed.items;
  };

  const packParsed = 'pack' in files ? parseObject('pack.json', files.pack, PackSchema) : undefined;
  if (packParsed) issues.push(...packParsed.issues);
  const pack = packParsed?.value;

  const chunks = take('chunks', ChunkSchema);
  const phrases = take('phrases', PhraseSchema);
  const texts = take('texts', TextItemSchema);
  const byFile: Record<EnItemFile, readonly { id: string; order: number; sets?: string[] | undefined }[]> = { chunks, phrases, texts };

  // id 不重複、前綴對、同型態的 order 不重複。
  const idFile = new Map<string, EnItemFile>();
  for (const name of EN_ITEM_FILES) {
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

  // 類型：每一筆都標一種，而且是 pack.json 的 labels.sets 列的（教課、開會…）。
  const kinds = new Set(Object.keys(pack?.labels.sets ?? {}));
  if (pack && kinds.size === 0) {
    issues.push({ file: 'pack.json', path: 'labels.sets', message: '要列出英文有哪幾種類型和它們的名字，例如 {"teach": "教課"}' });
  }
  if (pack && kinds.size > 0) {
    for (const name of EN_ITEM_FILES) {
      for (const item of byFile[name]) {
        const sets = item.sets ?? [];
        if (sets.length !== 1) issues.push({ file: `${name}.json`, id: item.id, path: 'sets', message: '每一筆要標一種類型，而且只標一種，例如 ["teach"]' });
        else if (!kinds.has(sets[0] as string)) {
          issues.push({ file: `${name}.json`, id: item.id, path: 'sets', message: `pack.json 的 labels.sets 沒有「${sets[0]}」這一種` });
        }
      }
    }
  }

  if (pack) {
    if (pack.lang !== 'en') issues.push({ file: 'pack.json', path: 'lang', message: '這是英文語言包，lang 要是 en' });
    if (pack.review !== undefined && pack.review.newPerRound > pack.review.size) {
      issues.push({ file: 'pack.json', path: 'review', message: '一輪的新題數不能比一輪的題數多' });
    }
    // 英文的說法和小句子只從今天的複習進來：新題數是 0 的話，新的永遠不會出現。
    if (pack.review !== undefined && pack.review.newPerRound < 1) {
      issues.push({ file: 'pack.json', path: 'review.newPerRound', message: '一輪至少要帶一題新的；寫 0 的話新的說法永遠不會進來' });
    }
    // 核心集：每個 id 都要是出得了題的項目（說法或小句子），不重複，不超過上限。
    if (pack.core) {
      const seen = new Set<string>();
      pack.core.ids.forEach((id, i) => {
        const path = `core.ids.${i}`;
        const file = idFile.get(id);
        if (!file) issues.push({ file: 'pack.json', path, message: `${id} 不在內容裡` });
        else if (file === 'texts') issues.push({ file: 'pack.json', path, message: `${id} 是 texts.json 的項目，沒有練習會出它` });
        if (seen.has(id)) issues.push({ file: 'pack.json', path, message: `${id} 重複` });
        seen.add(id);
      });
      if (pack.core.ids.length > pack.core.limit) {
        issues.push({ file: 'pack.json', path: 'core', message: `核心集有 ${pack.core.ids.length} 題，超過上限 ${pack.core.limit}` });
      }
    }
  }

  const core = new Set(pack?.core?.ids ?? []);
  const textById = new Map(texts.map((t) => [t.id, t]));
  /** 這一篇的每一行（比對用）。 */
  const linesOf = (id: string): string[] => (textById.get(id)?.lines ?? []).map((line) => line.text);

  /** 一個欄位的寫法，加上它另外寫的念法（如果有）。 */
  const written = (file: string, id: string, path: string, text: string, say: string | undefined) => {
    for (const problem of enTypography(text)) issues.push({ file, id, path, message: problem });
    // 這幾個欄位都是會被念出來的：已知會念錯的字要另外寫念法。
    for (const problem of enSpeechPitfalls(unmarked(text), say)) issues.push({ file, id, path, message: problem });
    if (say === undefined) return;
    if (say.includes('*')) issues.push({ file, id, path: `${path}.say`, message: '念法（say）不要有星號' });
    for (const problem of [...enTypography(say), ...sayProblems(unmarked(text), say)]) issues.push({ file, id, path: `${path}.say`, message: problem });
  };

  // 出自哪一篇：新的題要等那一篇聽讀過才進複習，所以每一筆都要寫，而且那一句真的在那一篇裡。
  const fromText = (file: string, id: string, from: string | undefined): boolean => {
    if (from === undefined) {
      issues.push({ file, id, path: 'from', message: '要寫出自哪一篇（from）：新的題是等那一篇聽讀過才進複習的' });
      return false;
    }
    if (idFile.get(from) !== 'texts') {
      issues.push({ file, id, path: 'from', message: `${from} 不在 texts.json 裡` });
      return false;
    }
    // 只放在清單的文章，今天的路不會自己開它：這一題就一直等不到那一篇被聽讀。
    if (textById.get(from)?.listOnly === true) {
      issues.push({ file, id, path: 'from', message: `${from} 是只放在清單的文章（listOnly），今天的路不會開它；from 要指到會排進今天的路的那一篇` });
      return false;
    }
    return true;
  };

  // 說法。
  const chunkByText = new Map<string, string>();
  for (const c of chunks) {
    const file = 'chunks.json';
    if (pack && !core.has(c.id)) issues.push({ file, id: c.id, message: 'pack.json 的 core.ids 沒有列這一個：今天的複習不會帶它進來' });
    const key = lineWords(c.text).join(' ');
    const same = chunkByText.get(key);
    if (key === '') issues.push({ file, id: c.id, path: 'text', message: '這個說法裡沒有字' });
    else if (same !== undefined) issues.push({ file, id: c.id, path: 'text', message: `這個說法和 ${same} 重複` });
    else chunkByText.set(key, c.id);
    for (const problem of enTypography(c.text)) issues.push({ file, id: c.id, path: 'text', message: problem });
    if (c.text.includes('*')) issues.push({ file, id: c.id, path: 'text', message: '說法本身不用星號；星號標在每個場合示範的那一句裡' });
    if (!CJK.test(c.zh)) issues.push({ file, id: c.id, path: 'zh', message: '說法的意思用中文寫' });

    if (c.uses.length < EN_CHUNK_MIN_USES) {
      issues.push({ file, id: c.id, path: 'uses', message: `一個說法至少配 ${EN_CHUNK_MIN_USES} 個場合：同一個說法要在不同的情境裡說` });
    }
    const chunkWords = new Set(lineWords(c.text));
    const cues = new Set<string>();
    c.uses.forEach((use, i) => {
      const path = `uses.${i}`;
      if (!CJK.test(use.cue)) issues.push({ file, id: c.id, path: `${path}.cue`, message: '情境用中文寫場合和要做的事，不是英文，也不是翻譯' });
      if (cues.has(use.cue)) issues.push({ file, id: c.id, path: `${path}.cue`, message: '這個情境和同一個說法的另一個場合一樣；每個場合要是不同的情境' });
      cues.add(use.cue);
      if (!CJK.test(use.zh)) issues.push({ file, id: c.id, path: `${path}.zh`, message: '示範的中文意思用中文寫' });
      const marks = markProblems(use.text);
      for (const problem of marks) issues.push({ file, id: c.id, path: `${path}.text`, message: problem });
      // 標出來的那一塊要和這個說法對得上：至少有一個字一樣。
      if (marks.length === 0 && !markedSpans(use.text).some((span) => lineWords(span).some((word) => chunkWords.has(word)))) {
        issues.push({ file, id: c.id, path: `${path}.text`, message: `標出來的那一塊和這個說法（${c.text}）對不起來` });
      }
      written(file, c.id, `${path}.text`, use.text, use.say);
      if (use.plain !== undefined) {
        if (use.plain.includes('*')) issues.push({ file, id: c.id, path: `${path}.plain`, message: '直白的說法不用星號' });
        for (const problem of enTypography(use.plain)) issues.push({ file, id: c.id, path: `${path}.plain`, message: problem });
        if (lineWords(use.plain).join(' ') === lineWords(unmarked(use.text)).join(' ')) {
          issues.push({ file, id: c.id, path: `${path}.plain`, message: '直白的說法和示範的那一句一樣，不用寫' });
        }
      }
      if (use.heard !== undefined) {
        if (use.heard.text.includes('*')) issues.push({ file, id: c.id, path: `${path}.heard.text`, message: '對方說的那一句不用星號' });
        written(file, c.id, `${path}.heard.text`, use.heard.text, use.heard.say);
      }
    });

    if (fromText(file, c.id, c.from) && !linesOf(c.from as string).some((line) => lineHasChunk(line, c.text))) {
      issues.push({ file, id: c.id, path: 'from', message: `${c.from} 的對話裡沒有出現這個說法（${c.text}）；它要先在那一篇裡聽到、讀到` });
    }
  }

  // 小句子：聽得懂就好的。
  const phraseByText = new Map<string, string>();
  for (const p of phrases) {
    const file = 'phrases.json';
    if (pack && !core.has(p.id)) issues.push({ file, id: p.id, message: 'pack.json 的 core.ids 沒有列這一個：今天的複習不會帶它進來' });
    const key = lineWords(p.text).join(' ');
    const same = phraseByText.get(key);
    if (key === '') issues.push({ file, id: p.id, path: 'text', message: '這一句裡沒有字' });
    else if (same !== undefined) issues.push({ file, id: p.id, path: 'text', message: `這一句和 ${same} 重複` });
    else phraseByText.set(key, p.id);
    const count = countWords([{ text: p.text }]);
    if (count > EN_PHRASE_MAX_WORDS) {
      issues.push({ file, id: p.id, path: 'text', message: `這一句有 ${count} 個字，上限是 ${EN_PHRASE_MAX_WORDS}` });
    }
    if (!CJK.test(p.zh)) issues.push({ file, id: p.id, path: 'zh', message: '意思用中文寫' });
    written(file, p.id, 'text', p.text, p.say);
    if (fromText(file, p.id, p.from) && !linesOf(p.from as string).some((line) => lineHasChunk(line, p.text))) {
      issues.push({ file, id: p.id, path: 'from', message: `${p.from} 的對話裡沒有出現這一句；它要先在那一篇裡聽到` });
    }
  }

  // 文章：字數、說話者、你來說的角色和情境、重述的關鍵字、第三步說哪一句、站外的連結。
  const hosts = new Set((pack?.out?.hosts ?? []).map((host) => host.toLowerCase()));
  for (const t of texts) {
    const file = 'texts.json';
    const count = countWords(t.lines);
    if (count > EN_TEXT_MAX_WORDS) {
      issues.push({ file, id: t.id, path: 'lines', message: `這一段有 ${count} 個字，上限是 ${EN_TEXT_MAX_WORDS}；拆成兩個單元` });
    }

    t.lines.forEach((line, i) => {
      written(file, t.id, `lines.${i}.text`, line.text, line.say);
      if (line.text.includes('*')) issues.push({ file, id: t.id, path: `lines.${i}.text`, message: '對話的行不用星號' });
      if (!CJK.test(line.zh)) issues.push({ file, id: t.id, path: `lines.${i}.zh`, message: '每一行的中文意思用中文寫' });
      if (line.cue !== undefined && !CJK.test(line.cue)) {
        issues.push({ file, id: t.id, path: `lines.${i}.cue`, message: '情境用中文寫這一句要做什麼，不是英文，也不是翻譯' });
      }
    });

    const speakers = new Set(t.lines.flatMap((line) => (line.speaker !== undefined ? [line.speaker] : [])));
    if (t.kind === 'dialogue' && speakers.size < 2) {
      issues.push({ file, id: t.id, path: 'lines', message: '對話（dialogue）至少要有兩個說話者；沒有說話者的話 kind 寫 prose' });
    }
    if (t.kind === 'prose' && speakers.size > 0) {
      issues.push({ file, id: t.id, path: 'lines', message: '短文（prose）的行不寫 speaker；有人對話的話 kind 寫 dialogue' });
    }

    // 你來說：要說明使用者當哪一個人，那個人的每一行都有情境。
    if (t.kind === 'dialogue') {
      if (t.role === undefined) {
        issues.push({ file, id: t.id, path: 'role', message: '對話要寫 role：「你來說」的時候使用者當哪一個說話者' });
      } else if (!speakers.has(t.role)) {
        issues.push({ file, id: t.id, path: 'role', message: `對話裡沒有「${t.role}」這個說話者` });
      } else {
        t.lines.forEach((line, i) => {
          if (line.speaker === t.role && line.cue === undefined) {
            issues.push({ file, id: t.id, path: `lines.${i}.cue`, message: '使用者要說的每一行都要有情境（cue）：輪到自己時顯示的是它，不是中文翻譯' });
          }
        });
      }
    } else if (t.role !== undefined) {
      issues.push({ file, id: t.id, path: 'role', message: '短文沒有「你來說」，不用寫 role' });
    }

    // 重述：關鍵字給的是整個說法，而且是這一篇裡真的出現的。
    const keywords = t.keywords ?? [];
    if (keywords.length < EN_MIN_KEYWORDS) {
      issues.push({ file, id: t.id, path: 'keywords', message: `重述要有關鍵字，至少 ${EN_MIN_KEYWORDS} 個，寫這一篇裡的整個說法` });
    }
    keywords.forEach((keyword, i) => {
      for (const problem of enTypography(keyword)) issues.push({ file, id: t.id, path: `keywords.${i}`, message: problem });
      if (!t.lines.some((line) => lineHasChunk(line.text, keyword))) {
        issues.push({ file, id: t.id, path: `keywords.${i}`, message: `這一篇裡沒有出現「${keyword}」；關鍵字要是這一篇裡的說法` });
      }
    });

    // 第三步說哪一句。
    if (t.say === undefined) {
      issues.push({ file, id: t.id, path: 'say', message: '要寫 say：第三步「說一句」用哪一行，和一句中文提示' });
    } else {
      if (t.say.line > t.lines.length) {
        issues.push({ file, id: t.id, path: 'say.line', message: `這一篇只有 ${t.lines.length} 行，沒有第 ${t.say.line} 行` });
      }
      if (t.say.hint === undefined) issues.push({ file, id: t.id, path: 'say.hint', message: '第三步要有一句提示：換成自己的什麼事來說' });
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
  return { issues, content: complete ? { pack, chunks, phrases, texts } : undefined };
}
