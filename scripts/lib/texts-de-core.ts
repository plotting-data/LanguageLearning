import type { TextItem, TextLine } from '../../src/content/schema/shared';
import { formatObject } from './json-format';

// 文章（text）第一批：照手寫的組稿表，從句子庫帶入句子。純函式：不讀檔、不寫檔。
// 組稿表在 scripts/seeds/de-texts.ts。這只是起點：寫出去之後 content/de/texts.json 才是正本。

/** 組稿表的一行：用哪一句、誰講。 */
export interface TextSeedLine {
  /** 來源句的 id。 */
  from: string;
  /** 誰講的。短文或旁白就不寫。 */
  speaker?: string;
  /**
   * 一問一答的句子（中間有「 — 」）拆成兩行，這是前後兩行各自的說話者。
   * 寫了 split 就不寫 speaker。
   */
  split?: readonly [string, string];
  /** 拆成兩行時，來源句的備註放在第幾行（0 是問、1 是答）。來源句有備註就一定要寫。 */
  noteOn?: 0 | 1;
}

export interface TextSeed {
  id: string;
  title: string;
  kind: TextItem['kind'];
  level: TextItem['level'];
  /** 重述時給的關鍵字。 */
  keywords?: readonly string[];
  /** 今天的路第三步「說一句」用哪一行（從 1 算），和一句中文提示。 */
  say?: { line: number; hint?: string };
  /** 排序。沒寫就照在表裡的位置（從 1 起）。表裡的篇不是從頭連號時要寫。 */
  order?: number;
  /** 加入的日期。沒寫就用執行時給的那一天。 */
  addedOn?: string;
  lines: readonly TextSeedLine[];
}

/** 組稿只需要句子的這幾個欄位。 */
export interface SourceSentence {
  id: string;
  text: string;
  zh: string;
  note?: string | undefined;
}

export interface BuildTextsInput {
  seeds: readonly TextSeed[];
  sentences: readonly SourceSentence[];
  /** 組稿表沒寫 addedOn 的篇用這一天。 */
  addedOn: string;
}

export interface BuildTextsReport {
  /** 每篇幾行。 */
  lines: Record<string, number>;
  /** 用到幾個不同的句子。 */
  used: number;
  /** 被用了不只一次的句子。 */
  repeated: string[];
}

export interface BuildTextsOutput {
  texts: TextItem[];
  report: BuildTextsReport;
}

/** 德文那一側的分隔：前後各一個空白的長破折號。 */
const DE_DASH = ' — ';
/** 中文那一側的破折號前後不一定有空白。 */
const ZH_DASH = /\s*—\s*/;

/** 把一問一答的句子拆成兩半。不是恰好兩半就丟錯。 */
export function splitPair(sentence: SourceSentence): [{ text: string; zh: string }, { text: string; zh: string }] {
  const de = sentence.text.split(DE_DASH);
  const zh = sentence.zh.split(ZH_DASH);
  if (de.length !== 2 || zh.length !== 2 || [...de, ...zh].some((part) => part.trim() === '')) {
    throw new Error(`${sentence.id} 不是一問一答的句子：德文和中文都要恰好有一個「—」`);
  }
  return [
    { text: (de[0] as string).trim(), zh: (zh[0] as string).trim() },
    { text: (de[1] as string).trim(), zh: (zh[1] as string).trim() },
  ];
}

/** 一行。欄位照好讀的順序：誰講的在最前面，備註在最後。 */
function makeLine(sentence: SourceSentence, part: { text: string; zh: string }, speaker: string | undefined, withNote: boolean): TextLine {
  return {
    ...(speaker !== undefined ? { speaker } : {}),
    text: part.text,
    zh: part.zh,
    from: sentence.id,
    ...(withNote && sentence.note !== undefined ? { note: sentence.note } : {}),
  };
}

export function buildTexts(input: BuildTextsInput): BuildTextsOutput {
  const byId = new Map(input.sentences.map((s) => [s.id, s]));
  const uses = new Map<string, number>();
  const report: BuildTextsReport = { lines: {}, used: 0, repeated: [] };
  const seenIds = new Set<string>();

  const texts = input.seeds.map((seed, index): TextItem => {
    if (seenIds.has(seed.id)) throw new Error(`組稿表裡 ${seed.id} 重複了`);
    seenIds.add(seed.id);

    const lines: TextLine[] = [];
    for (const entry of seed.lines) {
      const sentence = byId.get(entry.from);
      if (!sentence) throw new Error(`${seed.id}：句子庫裡沒有 ${entry.from}`);
      uses.set(entry.from, (uses.get(entry.from) ?? 0) + 1);

      if (entry.split) {
        if (entry.speaker !== undefined) throw new Error(`${seed.id}：${entry.from} 寫了 split 就不要寫 speaker`);
        if (sentence.note !== undefined && entry.noteOn === undefined) {
          throw new Error(`${seed.id}：${entry.from} 有備註，要用 noteOn 指定放在問（0）還是答（1）`);
        }
        const speakers = entry.split;
        splitPair(sentence).forEach((half, i) => lines.push(makeLine(sentence, half, speakers[i], entry.noteOn === i)));
        continue;
      }

      if (sentence.text.includes(DE_DASH)) {
        throw new Error(`${seed.id}：${entry.from} 是一問一答的句子，要用 split 拆成兩個說話者`);
      }
      lines.push(makeLine(sentence, sentence, entry.speaker, true));
    }

    report.lines[seed.id] = lines.length;
    // 欄位照好讀的順序排：內容在前，管理用的欄位在後。
    return {
      id: seed.id,
      type: 'text',
      title: seed.title,
      kind: seed.kind,
      level: seed.level,
      lines,
      ...(seed.keywords && seed.keywords.length > 0 ? { keywords: [...seed.keywords] } : {}),
      ...(seed.say ? { say: { ...seed.say } } : {}),
      order: seed.order ?? index + 1,
      addedOn: seed.addedOn ?? input.addedOn,
      rev: 1,
    };
  });

  report.used = uses.size;
  report.repeated = [...uses.entries()].filter(([, n]) => n > 1).map(([id]) => id);
  return { texts, report };
}

/**
 * 重跑組稿時，把現有 texts.json 裡不在組稿表上的篇留下來（直接寫在 JSON 的原創短文）。
 * 組稿表上的篇用新組的；全部照 order 排。
 */
export function keepOtherTexts(built: readonly TextItem[], existing: unknown): TextItem[] {
  const seeded = new Set(built.map((text) => text.id));
  const others = Array.isArray(existing)
    ? (existing as (TextItem | null)[]).filter((text): text is TextItem => text !== null && typeof text === 'object' && !seeded.has(text.id))
    : [];
  return [...built, ...others].sort((a, b) => a.order - b.order);
}

/**
 * texts.json 的排版。文章一筆很長，所以不像其他檔一筆一行：
 * 每篇展開，裡面的 lines 一行一句。
 */
export function serializeTexts(texts: readonly TextItem[]): string {
  return formatObject(texts, 3);
}

/** 給人看的清單：每篇的標題和每一行。組好之後拿這個給使用者過目。 */
export function listTexts(texts: readonly TextItem[]): string {
  const out: string[] = [];
  for (const text of texts) {
    out.push(`${text.id}　${text.title}（${text.kind === 'dialogue' ? '對話' : '短文'}，第 ${text.level} 級，${text.lines.length} 行）`);
    for (const line of text.lines) {
      out.push(`  ${line.speaker ? `${line.speaker}：` : '　 '}${line.text}　｜${line.zh}　[${line.from ?? '—'}]`);
    }
    if (text.keywords) out.push(`  關鍵字：${text.keywords.join('、')}`);
    out.push('');
  }
  return out.join('\n');
}
