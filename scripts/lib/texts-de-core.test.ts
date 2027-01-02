import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { TextItem } from '../../src/content/schema/shared';
import { DE_TEXT_SEEDS } from '../seeds/de-texts';
import { buildTexts, keepOtherTexts, listTexts, serializeTexts, splitPair, type SourceSentence, type TextSeed } from './texts-de-core';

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
    say: { line: 2, hint: '換成你自己的名字' },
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

  it('第三步說哪一句（say）：表裡有寫就帶過去，排在關鍵字後面；沒寫就沒有', () => {
    const { texts } = build();
    expect(texts[0]?.say).toEqual({ line: 2, hint: '換成你自己的名字' });
    expect(texts[1]).not.toHaveProperty('say');
    const keys = Object.keys(texts[0] as object);
    expect(keys.indexOf('say')).toBe(keys.indexOf('keywords') + 1);
  });

  it('組稿表可以自己寫 order 和 addedOn（表裡的篇不是從頭連號時）；沒寫的照位置和執行那天', () => {
    const seeds: TextSeed[] = [
      { ...(SEEDS[0] as TextSeed), id: 'tx016', order: 16, addedOn: '2026-11-01' },
      { ...(SEEDS[1] as TextSeed), id: 'tx017' },
    ];
    const { texts } = build(seeds);
    expect(texts.map((t) => [t.id, t.order, t.addedOn])).toEqual([
      ['tx016', 16, '2026-11-01'],
      ['tx017', 2, '2026-12-30'],
    ]);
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

describe('keepOtherTexts：重跑組稿時留下不在組稿表上的篇', () => {
  const item = (id: string, order: number, title = id): TextItem => ({ id, type: 'text', title, kind: 'prose', level: 1, lines: [{ text: 'Hallo.', zh: '哈囉。' }], order, addedOn: '2026-12-31', rev: 1 });

  it('組稿表上的篇用新組的，其他的原樣留著，全部照 order 排', () => {
    const built = [item('tx016', 16, '新組的'), item('tx017', 17)];
    const existing = [item('tx016', 16, '手改過的'), item('tx017', 17), item('tx018', 18, '原創短文'), item('tx020', 20)];
    const merged = keepOtherTexts(built, existing);
    expect(merged.map((t) => t.id)).toEqual(['tx016', 'tx017', 'tx018', 'tx020']);
    expect(merged[0]?.title).toBe('新組的');
    expect(merged[2]).toEqual(existing[2]);
  });

  it('現有的檔不是陣列、或裡面有奇怪的東西：只用新組的', () => {
    const built = [item('tx016', 16)];
    expect(keepOtherTexts(built, undefined)).toEqual(built);
    expect(keepOtherTexts(built, { texts: [] })).toEqual(built);
    expect(keepOtherTexts(built, [null, 'x', item('tx018', 18)]).map((t) => t.id)).toEqual(['tx016', 'tx018']);
  });
});

// 整支腳本跑一次（另開一個行程）：看 keepOtherTexts 有沒有真的被接上。
describe('build-de-texts.ts：重跑組稿', () => {
  const temps: string[] = [];
  afterEach(() => {
    for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
  });
  const cli = (args: string[]) =>
    execFileSync(process.execPath, ['--import', 'tsx', 'scripts/build-de-texts.ts', ...args], { cwd: resolve('.'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

  it('--force 只重組組稿表上的那兩篇；直接寫在 JSON 的原創短文原樣留著，整個檔一個字都沒變', { timeout: 60_000 }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'langapp-texts-'));
    temps.push(dir);
    cpSync(resolve('content/de'), dir, { recursive: true });
    const target = join(dir, 'texts.json');
    const before = readFileSync(target, 'utf8');
    expect((JSON.parse(before) as unknown[]).length).toBe(20);

    // 沒加 --force：不寫。
    expect(() => cli(['--dir', dir])).toThrow();
    expect(readFileSync(target, 'utf8')).toBe(before);

    const out = cli(['--dir', dir, '--force']);
    expect(out).toContain('組出 2 篇');
    expect(out).toContain('另外 18 篇不在組稿表上，原樣留著');
    expect(readFileSync(target, 'utf8')).toBe(before);
  });
});

describe('德文的組稿表', () => {
  // 只看組稿表本身的形狀，所以句子用假的：表裡提到的每個 id 給一句。
  // 真的句子對不對得上，由 content/de/texts.json 的驗證負責（from 要指到存在的句子）。
  const sentences: SourceSentence[] = DE_TEXT_SEEDS.flatMap((seed) =>
    seed.lines.map((line) =>
      line.split
        ? { id: line.from, text: 'Frage? — Antwort.', zh: '問？— 答。', ...(line.noteOn !== undefined ? { note: '備註' } : {}) }
        : { id: line.from, text: 'Satz.', zh: '句子。' },
    ),
  );
  // 執行那天故意給別的日期：表裡寫了 addedOn，重跑不會變。
  const { texts, report } = buildTexts({ seeds: DE_TEXT_SEEDS, sentences, addedOn: '2027-06-01' });

  it('只有我寫的兩篇，都是第一級的短文；id、order、日期沿用原本的', () => {
    expect(texts.map((t) => [t.id, t.title, t.kind, t.level, t.order, t.addedOn])).toEqual([
      ['tx016', '自我介紹', 'prose', 1, 16, '2026-12-30'],
      ['tx017', '我的房間', 'prose', 1, 17, '2026-12-30'],
    ]);
  });

  it('不用課本或講義的句子：content/ 是公開的，那些句子不在裡面', () => {
    const used = texts.flatMap((t) => t.lines.map((l) => l.from as string));
    expect(used.filter((id) => !/^s\d+$/.test(id))).toEqual([]);
    expect(report.repeated).toEqual([]);
    expect(report.used).toBe(22);
  });

  it('自我介紹是 s001–s007，我的房間是 s010–s018 加 s027–s032', () => {
    const ids = (title: string) => texts.find((t) => t.title === title)?.lines.map((l) => l.from);
    const s = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `s${String(from + i).padStart(3, '0')}`);
    expect(ids('自我介紹')).toEqual(s(1, 7));
    expect(ids('我的房間')).toEqual([...s(10, 18), ...s(27, 32)]);
  });

  it('有說話者的篇是 dialogue，沒有的是 prose；每篇都有關鍵字', () => {
    for (const text of texts as TextItem[]) {
      const speakers = new Set(text.lines.flatMap((l) => (l.speaker ? [l.speaker] : [])));
      expect(text.kind, text.id).toBe(speakers.size >= 2 ? 'dialogue' : 'prose');
      expect(text.keywords?.length ?? 0, text.id).toBeGreaterThan(0);
    }
  });

  it('每篇都寫了第三步說哪一句，而且那一行存在', () => {
    for (const text of texts as TextItem[]) {
      expect(text.say, text.id).toBeDefined();
      expect(text.say?.line, text.id).toBeGreaterThanOrEqual(1);
      expect(text.say?.line, text.id).toBeLessThanOrEqual(text.lines.length);
      expect(text.say?.hint, text.id).toBeTruthy();
    }
  });
});
