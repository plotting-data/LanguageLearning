import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { countIssues, formatIssue, readPackDir, validateContentDir } from './content-fs';
import { formatInline, formatItems, formatObject } from './json-format';
import { findPrivate, readPrivateList, scanPrivate } from './private';

const temps: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'langapp-test-'));
  temps.push(dir);
  return dir;
}
afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('content/ 的 JSON 排版', () => {
  it('一筆寫成一行，冒號和逗號後面有空格', () => {
    expect(formatInline({ id: 'n001', tags: ['a', 'b'], forms: { ich: 'bin' }, n: 1, ok: true })).toBe(
      '{"id": "n001", "tags": ["a", "b"], "forms": {"ich": "bin"}, "n": 1, "ok": true}',
    );
  });

  it('undefined 的欄位不寫出來', () => {
    expect(formatInline({ a: 1, b: undefined })).toBe('{"a": 1}');
  });

  it('項目陣列一筆一行', () => {
    expect(formatItems([{ id: 'a' }, { id: 'b' }])).toBe('[\n{"id": "a"},\n{"id": "b"}\n]\n');
    expect(formatItems([])).toBe('[]\n');
  });

  it('物件檔展開到指定的層數；只有基本值的陣列寫成一行', () => {
    const text = formatObject({ name: '德文', themes: [{ id: 'a', label: '甲' }], list: ['x', 'y'], empty: {} }, 2);
    expect(text).toBe('{\n  "name": "德文",\n  "themes": [\n    {"id": "a", "label": "甲"}\n  ],\n  "list": ["x", "y"],\n  "empty": {}\n}\n');
    expect(JSON.parse(text)).toEqual({ name: '德文', themes: [{ id: 'a', label: '甲' }], list: ['x', 'y'], empty: {} });
  });

  it('德文和中文原樣寫出，不轉成 \\u 碼', () => {
    expect(formatInline({ de: 'Stühle', zh: '椅子' })).toBe('{"de": "Stühle", "zh": "椅子"}');
  });
});

describe('個資檢查', () => {
  it('不分大小寫', () => {
    expect(findPrivate('ich arbeite bei EXAMPLECORP.', ['ExampleCorp'])).toEqual(['ExampleCorp']);
  });

  it('四個字以下的要整個字才算，不然雜湊檔名很容易誤中', () => {
    expect(findPrivate('index-a3xyzc91.js', ['XYZ'])).toEqual([]);
    expect(findPrivate('bei XYZ.', ['XYZ'])).toEqual(['XYZ']);
    expect(findPrivate('我在XYZ工作', ['XYZ'])).toEqual(['XYZ']);
    expect(findPrivate('"bei XYZ"', ['xyz'])).toEqual(['xyz']);
  });

  it('五個字以上的出現在任何地方都算', () => {
    expect(findPrivate('Beispielnames Buch', ['Beispielname'])).toEqual(['Beispielname']);
  });

  it('清單：一行一個，# 是註解，空行不算', () => {
    const dir = tempDir();
    const path = join(dir, 'private.txt');
    writeFileSync(path, '# 說明\n\nBeispielname\n  XYZ  \n');
    expect(readPrivateList(path)).toEqual(['Beispielname', 'XYZ']);
    expect(readPrivateList(join(dir, 'nope.txt'))).toBeUndefined();
  });

  it('掃資料夾：回報哪個檔中了清單的第幾項，不印出字串本身', () => {
    const dir = tempDir();
    mkdirSync(join(dir, 'de'));
    writeFileSync(join(dir, 'de', 'sentences.json'), '[{"text": "Ich bin Beispielname."}]');
    writeFileSync(join(dir, 'de', 'nouns.json'), '[{"de": "Tisch"}]');
    writeFileSync(join(dir, 'image.png'), 'Beispielname');
    const hits = scanPrivate(dir, ['XYZ', 'Beispielname']);
    expect(hits).toEqual([{ file: join(dir, 'de', 'sentences.json'), entries: [2] }]);
    expect(JSON.stringify(hits.map((h) => h.entries))).not.toContain('Beispielname');
  });
});

describe('content/ 的驗證', () => {
  it('repo 裡的 content/ 全部通過（npm test 也會擋住有問題的內容）', () => {
    const results = validateContentDir(resolve('content'));
    const lines = results.flatMap((r) => r.issues.map((issue) => formatIssue(r.lang, issue)));
    expect(lines).toEqual([]);
    expect(results.map((r) => r.lang)).toContain('de');
  });

  it('德文的內容量：舊資料 802 筆，扣掉不公開的課本與講義句 110 筆；id 都在', () => {
    const { files } = readPackDir(resolve('content/de'));
    const count = (name: string) => (files[name] as unknown[]).length;
    expect({
      nouns: count('nouns'),
      verbs: count('verbs'),
      cases: count('cases'),
      orders: count('orders'),
      times: count('times'),
      numbers: count('numbers'),
      sentences: count('sentences'),
      grammar: count('grammar'),
      errors: count('errors'),
    }).toEqual({ nouns: 308, verbs: 103, cases: 78, orders: 41, times: 24, numbers: 30, sentences: 34, grammar: 55, errors: 19 });
    const ids = (name: string) => (files[name] as { id: string }[]).map((x) => x.id);
    // 文章是 1B 從句子組出來的，不在舊資料裡。公開的只有我寫的兩篇，id 沿用原本的。
    expect(ids('texts')).toEqual(['tx016', 'tx017']);
    expect(ids('nouns')[0]).toBe('n001');
    expect(ids('nouns').at(-1)).toBe('n308');
    expect(ids('sentences')[0]).toBe('s001');
    expect(ids('sentences').at(-1)).toBe('s034');
    expect(ids('times')[0]).toBe('tm001');
    expect(ids('numbers')[0]).toBe('nm001');
    expect(ids('errors')[0]).toBe('e01');
    expect(ids('grammar')[0]).toBe('g01');
  });

  it('課本或講義來源的句子放進 content/ 會被擋：content/ 是公開的', () => {
    // 2026-12-30 的決定（docs/ARCHITECTURE.md 第 14 節）。schema 允許這個來源，擋的是公開的資料夾。
    const root = tempDir();
    const de = join(root, 'de');
    mkdirSync(de);
    for (const name of ['pack', 'plan', 'nouns', 'verbs', 'cases', 'orders', 'times', 'numbers', 'sentences', 'grammar', 'errors', 'texts']) {
      writeFileSync(join(de, `${name}.json`), readFileSync(resolve('content/de', `${name}.json`)));
    }
    const clean = validateContentDir(root).flatMap((r) => r.issues);
    expect(clean).toEqual([]);

    const sentences = JSON.parse(readFileSync(join(de, 'sentences.json'), 'utf8')) as Record<string, unknown>[];
    sentences.push({ id: 'tb001', type: 'sentence', text: 'Ein Satz aus dem Kursbuch.', zh: '課本裡的一句。', source: 'textbook', tags: [], lesson: 'L1', order: 101, addedOn: '2026-12-30', rev: 1 });
    writeFileSync(join(de, 'sentences.json'), JSON.stringify(sentences));
    const lines = validateContentDir(root).flatMap((r) => r.issues.map((issue) => formatIssue(r.lang, issue)));
    expect(lines).toEqual(['content/de/sentences.json › tb001 › source：課本與講義的句子不放進公開的 content/（見 docs/CONTENT.md）']);
  });

  it('壞掉的內容會指出是哪個檔、哪一筆、哪個欄位', () => {
    const root = tempDir();
    const de = join(root, 'de');
    mkdirSync(de);
    for (const name of ['pack', 'plan', 'nouns', 'verbs', 'cases', 'orders', 'times', 'numbers', 'sentences', 'grammar', 'errors', 'texts']) {
      writeFileSync(join(de, `${name}.json`), readFileSync(resolve('content/de', `${name}.json`)));
    }
    const nouns = JSON.parse(readFileSync(join(de, 'nouns.json'), 'utf8')) as Record<string, unknown>[];
    (nouns[0] as Record<string, unknown>).gender = 'x'; // 不存在的性別
    (nouns[1] as Record<string, unknown>).theme = 'nowhere'; // 不存在的主題
    (nouns[2] as Record<string, unknown>).tipps = '打錯的欄位名';
    writeFileSync(join(de, 'nouns.json'), JSON.stringify(nouns));
    writeFileSync(join(de, 'extra.json'), '[]');
    writeFileSync(join(de, 'verbs.json'), '{not json');

    const results = validateContentDir(root);
    const lines = results.flatMap((r) => r.issues.map((issue) => formatIssue(r.lang, issue)));
    expect(countIssues(results)).toBeGreaterThanOrEqual(5);
    expect(lines.some((l) => l.includes('nouns.json › n001 › gender'))).toBe(true);
    expect(lines.some((l) => l.includes('nouns.json › n002 › theme') && l.includes('nowhere'))).toBe(true);
    expect(lines.some((l) => l.includes('nouns.json › n003'))).toBe(true);
    expect(lines.some((l) => l.includes('extra.json'))).toBe(true);
    expect(lines.some((l) => l.includes('verbs.json') && l.includes('JSON'))).toBe(true);
  });

  it('跨檔檢查：指到不存在的句子、語序字塊拼不回答案、格題的答案不在選項裡', () => {
    const root = tempDir();
    const de = join(root, 'de');
    mkdirSync(de);
    const load = (name: string) => JSON.parse(readFileSync(resolve('content/de', `${name}.json`), 'utf8')) as Record<string, unknown>[];
    const data: Record<string, unknown> = {};
    for (const name of ['pack', 'plan', 'nouns', 'verbs', 'cases', 'orders', 'times', 'numbers', 'sentences', 'grammar', 'errors', 'texts']) data[name] = load(name);

    (data.nouns as Record<string, unknown>[])[0]!.sentenceIds = ['s999'];
    (data.orders as Record<string, unknown>[])[0]!.answer = 'Das passt nicht.';
    (data.cases as Record<string, unknown>[])[0]!.answer = 'dessen';
    (data.cases as Record<string, unknown>[])[1]!.template = 'Ohne Lücke.';
    for (const [name, value] of Object.entries(data)) writeFileSync(join(de, `${name}.json`), JSON.stringify(value));

    const lines = validateContentDir(root).flatMap((r) => r.issues.map((issue) => formatIssue(r.lang, issue)));
    expect(lines.some((l) => l.includes('nouns.json › n001 › sentenceIds') && l.includes('s999'))).toBe(true);
    expect(lines.some((l) => l.includes('orders.json › o001 › tokens'))).toBe(true);
    expect(lines.some((l) => l.includes('cases.json › c001 › answer'))).toBe(true);
    expect(lines.some((l) => l.includes('cases.json › c002 › template'))).toBe(true);
    expect(lines).toHaveLength(4);
  });

  it('核心集：名單裡的 id 都要出得了題、不重複、不超過上限', () => {
    const root = tempDir();
    const de = join(root, 'de');
    mkdirSync(de);
    const names = ['pack', 'plan', 'nouns', 'verbs', 'cases', 'orders', 'times', 'numbers', 'sentences', 'grammar', 'errors', 'texts'];
    for (const name of names) writeFileSync(join(de, `${name}.json`), readFileSync(resolve('content/de', `${name}.json`)));
    const pack = JSON.parse(readFileSync(join(de, 'pack.json'), 'utf8')) as { core: { limit: number; ids: string[] } };

    // repo 裡的名單：先放 45 題左右，上限 60；每一題都在內容裡。
    expect(pack.core.limit).toBe(60);
    expect(pack.core.ids.length).toBeGreaterThanOrEqual(40);
    expect(pack.core.ids.length).toBeLessThanOrEqual(50);
    expect(new Set(pack.core.ids).size).toBe(pack.core.ids.length);

    const write = (core: { limit: number; ids: string[] }) => writeFileSync(join(de, 'pack.json'), JSON.stringify({ ...pack, core }));
    const lines = () => validateContentDir(root).flatMap((r) => r.issues.map((issue) => formatIssue(r.lang, issue)));

    write({ limit: 60, ids: ['s002', 'x999', 'g01', 's002'] });
    expect(lines()).toEqual([
      'content/de/pack.json › core.ids.1：x999 不在內容裡',
      'content/de/pack.json › core.ids.2：g01 是 grammar.json 的項目，沒有練習會出它',
      'content/de/pack.json › core.ids.3：s002 重複',
    ]);

    write({ limit: 2, ids: ['s002', 'c038', 'v001'] });
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toContain('核心集有 3 題，超過上限 2');

    // 沒有核心集也可以。
    writeFileSync(join(de, 'pack.json'), JSON.stringify({ ...pack, core: undefined }));
    expect(lines()).toEqual([]);
  });

  it('文章的 say：指到不存在的行會被擋', () => {
    const root = tempDir();
    const de = join(root, 'de');
    mkdirSync(de);
    const names = ['pack', 'plan', 'nouns', 'verbs', 'cases', 'orders', 'times', 'numbers', 'sentences', 'grammar', 'errors', 'texts'];
    for (const name of names) writeFileSync(join(de, `${name}.json`), readFileSync(resolve('content/de', `${name}.json`)));
    const texts = JSON.parse(readFileSync(join(de, 'texts.json'), 'utf8')) as { id: string; lines: unknown[]; say?: unknown }[];
    const first = texts[0]!;
    const lines = () => validateContentDir(root).flatMap((r) => r.issues.map((issue) => formatIssue(r.lang, issue)));

    first.say = { line: first.lines.length, hint: '換成你自己的事' };
    writeFileSync(join(de, 'texts.json'), JSON.stringify(texts));
    expect(lines()).toEqual([]);

    first.say = { line: first.lines.length + 1 };
    writeFileSync(join(de, 'texts.json'), JSON.stringify(texts));
    expect(lines()).toEqual([`content/de/texts.json › ${first.id} › say.line：這一篇只有 ${first.lines.length} 行，沒有第 ${first.lines.length + 1} 行`]);

    first.say = { line: 0 };
    writeFileSync(join(de, 'texts.json'), JSON.stringify(texts));
    expect(lines().some((l) => l.includes(`texts.json › ${first.id} › say.line`))).toBe(true);
  });

  it('還沒登記驗證器的語言資料夾會被擋', () => {
    const root = tempDir();
    mkdirSync(join(root, 'fr'));
    mkdirSync(join(root, 'es'));
    const results = validateContentDir(root);
    expect(results.map((r) => r.lang).sort()).toEqual(['es', 'fr']);
    expect(countIssues(results)).toBe(2);
  });

  it('沒有 content 資料夾、或是空的，都算失敗', () => {
    expect(countIssues(validateContentDir(join(tempDir(), 'nope')))).toBe(1);
    expect(countIssues(validateContentDir(tempDir()))).toBe(1);
  });
});
