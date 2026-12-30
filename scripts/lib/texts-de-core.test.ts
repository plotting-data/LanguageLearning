import { describe, expect, it } from 'vitest';
import type { TextItem } from '../../src/content/schema/shared';
import { DE_TEXT_SEEDS } from '../seeds/de-texts';
import { buildTexts, listTexts, serializeTexts, splitPair, type SourceSentence, type TextSeed } from './texts-de-core';

// 組稿的測試。句子是照句子庫的形狀編的假資料。

const SENTENCES: SourceSentence[] = [
  { id: 'tb001', text: 'Hallo! Wer bist du?', zh: '哈囉！你是誰？' },
  { id: 'tb002', text: 'Ich bin Tom.', zh: '我是 Tom。', note: '介紹自己' },
  { id: 'tb003', text: 'Wie alt bist du? — Ich bin 25.', zh: '你幾歲?— 我 25 歲。', note: '年齡用 sein' },
  { id: 'tb004', text: 'Und wo wohnst du? — In Berlin.', zh: '那你住哪? — 柏林。' },
  { id: 's001', text: 'Ich habe einen Tisch.', zh: '我有一張桌子。' },
];

const SEEDS: TextSeed[] = [
  {
    id: 'tx001',
    title: '認識',
    kind: 'dialogue',
    level: 1,
    keywords: ['Wer?', 'Wie alt?'],
    lines: [
      { from: 'tb001', speaker: 'A' },
      { from: 'tb002', speaker: 'B' },
      { from: 'tb003', split: ['A', 'B'], noteOn: 1 },
      { from: 'tb004', split: ['A', 'B'] },
    ],
  },
  { id: 'tx002', title: '我的房間', kind: 'prose', level: 2, lines: [{ from: 's001' }] },
];

function build(seeds = SEEDS, sentences = SENTENCES) {
  return buildTexts({ seeds, sentences, addedOn: '2026-12-30' });
}

describe('splitPair', () => {
  it('德文用「 — 」分，中文的破折號前後有沒有空白都可以', () => {
    expect(splitPair(SENTENCES[2] as SourceSentence)).toEqual([
      { text: 'Wie alt bist du?', zh: '你幾歲?' },
      { text: 'Ich bin 25.', zh: '我 25 歲。' },
    ]);
    expect(splitPair(SENTENCES[3] as SourceSentence)[1]).toEqual({ text: 'In Berlin.', zh: '柏林。' });
  });

  it('不是恰好兩半就丟錯', () => {
    expect(() => splitPair({ id: 'x1', text: 'Ohne Strich.', zh: '沒有。' })).toThrow(/x1/);
    expect(() => splitPair({ id: 'x2', text: 'A — B — C', zh: '甲 — 乙 — 丙' })).toThrow(/x2/);
    expect(() => splitPair({ id: 'x3', text: 'A — B', zh: '只有一邊' })).toThrow(/x3/);
  });
});

describe('buildTexts', () => {
  it('照組稿表的順序帶入句子，記下來源句', () => {
    const { texts } = build();
    expect(texts.map((t) => [t.id, t.title, t.kind, t.level, t.order])).toEqual([
      ['tx001', '認識', 'dialogue', 1, 1],
      ['tx002', '我的房間', 'prose', 2, 2],
    ]);
    expect(texts[0]?.lines.slice(0, 2)).toEqual([
      { speaker: 'A', text: 'Hallo! Wer bist du?', zh: '哈囉！你是誰？', from: 'tb001' },
      { speaker: 'B', text: 'Ich bin Tom.', zh: '我是 Tom。', from: 'tb002', note: '介紹自己' },
    ]);
    expect(texts[1]?.lines).toEqual([{ text: 'Ich habe einen Tisch.', zh: '我有一張桌子。', from: 's001' }]);
  });

  it('一問一答拆成兩行、兩個說話者；備註放在指定的那一行', () => {
    const lines = build().texts[0]?.lines ?? [];
    expect(lines.slice(2)).toEqual([
      { speaker: 'A', text: 'Wie alt bist du?', zh: '你幾歲?', from: 'tb003' },
      { speaker: 'B', text: 'Ich bin 25.', zh: '我 25 歲。', from: 'tb003', note: '年齡用 sein' },
      { speaker: 'A', text: 'Und wo wohnst du?', zh: '那你住哪?', from: 'tb004' },
      { speaker: 'B', text: 'In Berlin.', zh: '柏林。', from: 'tb004' },
    ]);
  });

  it('共通欄位：加入日期、rev 1，還沒校對所以沒有 checkedOn；有關鍵字才寫', () => {
    const { texts } = build();
    expect(texts[0]).toMatchObject({ type: 'text', addedOn: '2026-12-30', rev: 1, keywords: ['Wer?', 'Wie alt?'] });
    expect(texts[0]).not.toHaveProperty('checkedOn');
    expect(texts[1]).not.toHaveProperty('keywords');
  });

  it('報告：每篇幾行、用到幾個句子、哪些句子用了不只一次', () => {
    const twice: TextSeed[] = [...SEEDS, { id: 'tx003', title: '再一次', kind: 'prose', level: 1, lines: [{ from: 's001' }] }];
    const { report } = build(twice);
    expect(report.lines).toEqual({ tx001: 6, tx002: 1, tx003: 1 });
    expect(report.used).toBe(5);
    expect(report.repeated).toEqual(['s001']);
  });

  it('句子庫裡沒有的 id：直接失敗，並指出是哪一篇', () => {
    const bad: TextSeed[] = [{ id: 'tx009', title: 'x', kind: 'prose', level: 1, lines: [{ from: 'tb999' }] }];
    expect(() => build(bad)).toThrow(/tx009.*tb999/);
  });

  it('一問一答的句子沒寫 split：失敗（不然一行裡會有兩個人的話）', () => {
    const bad: TextSeed[] = [{ id: 'tx009', title: 'x', kind: 'prose', level: 1, lines: [{ from: 'tb003' }] }];
    expect(() => build(bad)).toThrow(/tb003.*split/);
  });

  it('拆開的句子有備註卻沒說放哪一行：失敗', () => {
    const bad: TextSeed[] = [{ id: 'tx009', title: 'x', kind: 'dialogue', level: 1, lines: [{ from: 'tb003', split: ['A', 'B'] }] }];
    expect(() => build(bad)).toThrow(/tb003.*noteOn/);
  });

  it('組稿表裡 id 重複：失敗', () => {
    expect(() => build([SEEDS[1] as TextSeed, SEEDS[1] as TextSeed])).toThrow(/tx002/);
  });

  it('排版：每篇展開、lines 一行一句；讀回來內容不變；跑兩次一模一樣', () => {
    const { texts } = build();
    const body = serializeTexts(texts);
    expect(JSON.parse(body)).toEqual(texts);
    expect(body).toContain('\n      {"speaker": "A", "text": "Hallo! Wer bist du?", "zh": "哈囉！你是誰？", "from": "tb001"},\n');
    expect(serializeTexts(build().texts)).toBe(body);
  });

  it('給人看的清單：標題、種類、每一行的說話者與來源', () => {
    const list = listTexts(build().texts);
    expect(list).toContain('tx001　認識（對話，第 1 級，6 行）');
    expect(list).toContain('  A：Wie alt bist du?　｜你幾歲?　[tb003]');
    expect(list).toContain('  關鍵字：Wer?、Wie alt?');
    expect(list).toContain('tx002　我的房間（短文，第 2 級，1 行）');
  });
});

describe('德文第一批的組稿表', () => {
  // 只看組稿表本身的形狀，所以句子用假的：表裡提到的每個 id 給一句，要拆的給一問一答。
  // 真的句子對不對得上，由 content/de/texts.json 的驗證負責（from 要指到存在的句子）。
  const sentences: SourceSentence[] = DE_TEXT_SEEDS.flatMap((seed) =>
    seed.lines.map((line) =>
      line.split
        ? { id: line.from, text: 'Frage? — Antwort.', zh: '問？— 答。', ...(line.noteOn !== undefined ? { note: '備註' } : {}) }
        : { id: line.from, text: 'Satz.', zh: '句子。' },
    ),
  );
  const { texts, report } = buildTexts({ seeds: DE_TEXT_SEEDS, sentences, addedOn: '2026-12-30' });

  it('17 篇：課本 L1–L10、L12 是第一級，新一期四篇是第二級，我寫的兩篇是第一級', () => {
    expect(texts).toHaveLength(17);
    expect(texts.map((t) => t.id)).toEqual(Array.from({ length: 17 }, (_, i) => `tx${String(i + 1).padStart(3, '0')}`));
    expect(texts.filter((t) => t.level === 2).map((t) => t.title)).toEqual([
      '新一期 ①② · 情態動詞、動詞加介詞',
      '新一期 ④ · 我的工作',
      '新一期 ⑤ · machen 和 weil',
      '新一期 ⑥ · 興趣與期待',
    ]);
    expect(texts.filter((t) => t.level === 1)).toHaveLength(13);
    expect(texts.slice(-2).map((t) => t.title)).toEqual(['自我介紹', '我的房間']);
  });

  it('課本的 110 句（tb001–tb110）都用到了，而且每一句只用一次', () => {
    const used = new Set(texts.flatMap((t) => t.lines.map((l) => l.from)));
    const textbook = Array.from({ length: 110 }, (_, i) => `tb${String(i + 1).padStart(3, '0')}`);
    expect(textbook.filter((id) => !used.has(id))).toEqual([]);
    expect(report.repeated).toEqual([]);
    expect(report.used).toBe(132);
  });

  it('我寫的兩篇：自我介紹是 s001–s007，我的房間是 s010–s018 加 s027–s032', () => {
    const ids = (title: string) => texts.find((t) => t.title === title)?.lines.map((l) => l.from);
    const s = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `s${String(from + i).padStart(3, '0')}`);
    expect(ids('自我介紹')).toEqual(s(1, 7));
    expect(ids('我的房間')).toEqual([...s(10, 18), ...s(27, 32)]);
  });

  it('一問一答的 14 句都拆成兩行、兩個不同的說話者，備註只放在其中一行', () => {
    const pairs = ['tb017', 'tb018', 'tb021', 'tb022', 'tb023', 'tb030', 'tb032', 'tb037', 'tb038', 'tb061', 'tb065', 'tb069', 'tb073', 'tb091'];
    expect(DE_TEXT_SEEDS.flatMap((seed) => seed.lines.filter((l) => l.split).map((l) => l.from)).sort()).toEqual(pairs);
    const all = texts.flatMap((t) => t.lines);
    for (const id of pairs) {
      const halves = all.filter((l) => l.from === id);
      expect(halves, id).toHaveLength(2);
      expect(halves[0]?.speaker, id).toBeTruthy();
      expect(halves[1]?.speaker, id).toBeTruthy();
      expect(halves[0]?.speaker, id).not.toBe(halves[1]?.speaker);
      expect(halves.filter((l) => l.note !== undefined).length, id).toBeLessThanOrEqual(1);
    }
  });

  it('有說話者的篇是 dialogue，沒有的是 prose；每篇都有關鍵字', () => {
    for (const text of texts as TextItem[]) {
      const speakers = new Set(text.lines.flatMap((l) => (l.speaker ? [l.speaker] : [])));
      expect(text.kind, text.id).toBe(speakers.size >= 2 ? 'dialogue' : 'prose');
      expect(text.keywords?.length ?? 0, text.id).toBeGreaterThan(0);
    }
    expect(texts.filter((t) => t.kind === 'dialogue').map((t) => t.id)).toEqual(['tx001', 'tx002', 'tx003', 'tx004', 'tx005', 'tx006', 'tx007', 'tx008', 'tx009', 'tx011']);
  });
});
