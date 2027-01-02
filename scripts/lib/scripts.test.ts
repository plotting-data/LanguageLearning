import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { countIssues, formatIssue, readPackDir, validateContentDir } from './content-fs';
import { formatInline, formatItems, formatObject } from './json-format';
import { findPrivate, gitCandidateFiles, privateMaterialIn, readPrivateList, scanMaterial, scanPrivate } from './private';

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

describe('不公開的教材與鑰匙進不了這個 repo', () => {
  const inJson = (value: unknown) => privateMaterialIn('x/notes.json', JSON.stringify(value));

  it('整包、單獨一篇對話、單獨一句，不管欄位的順序、放在哪個資料夾', () => {
    expect(inJson({ format: 'langapp.private', version: 1, items: {} })).toHaveLength(1);
    // 每週的對話，沒有外面那一層。
    expect(inJson([{ id: 'ptx003', type: 'text', title: '測試', lines: [{ text: 'Test.', zh: '測試。' }] }])).toHaveLength(1);
    expect(inJson({ draft: { sentences: [{ id: 'ps001', text: 'Test.', zh: '測試。' }] } })).toHaveLength(1);
    expect(inJson([{ id: 'pwd001', type: 'word', text: 'Test', zh: '測試' }])).toHaveLength(1);
    // source 寫在 type 前面也算。
    expect(inJson([{ source: 'textbook', id: 'x1', text: 'Test.', type: 'sentence' }])).toHaveLength(1);
    expect(inJson([{ id: 'tb001', source: 'textbook', text: 'Test.' }])).toHaveLength(2);
  });

  it('公開的內容、轉換的排除規則、進度檔的形狀不會誤中', () => {
    expect(inJson([{ id: 's001', type: 'sentence', source: 'own', text: 'Test.' }, { id: 'tx016', type: 'text' }, { id: 'wd001' }])).toEqual([]);
    expect(inJson({ sentences: { source: 'textbook' } })).toEqual([]);
    expect(privateMaterialIn('x/notes.md', '不公開的 id 用 `ptx001`、`"source": "textbook"`；鑰匙是 github_pat_ 開頭')).toEqual([]);
  });

  it('像鑰匙的字串：不管在程式、文件還是設定檔', () => {
    const fake = `github_pat_${'A1b2'.repeat(10)}`;
    for (const path of ['docs/x.md', 'scripts/x.ts', 'src/x.tsx', 'x.json', '.github/workflows/x.yml']) {
      expect(privateMaterialIn(path, `token: ${fake}`), path).toEqual(['有像 GitHub 鑰匙的字串']);
    }
  });

  it('把那個不公開的 repo 放進這個資料夾：認得出來', () => {
    const root = tempDir();
    const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, stdio: 'ignore' });
    git(root, 'init', '-q');
    const inner = join(root, 'Site-private');
    mkdirSync(join(inner, 'de'), { recursive: true });
    git(inner, 'init', '-q');
    writeFileSync(join(inner, 'de', 'pack.json'), '{"format": "langapp.private"}');
    // git 只列得出那個資料夾，看不到裡面的檔；所以認的是「有另一個 repo 在裡面」。
    git(inner, '-c', 'user.name=t', '-c', 'user.email=t@example.org', 'commit', '-q', '--allow-empty', '-m', 'x');
    expect(scanMaterial(gitCandidateFiles(root)).map((p) => p.problem)).toEqual([expect.stringContaining('另一個 git repo')]);
  });
});

describe('content/ 的驗證', () => {
  /** content/de/ 的每一個檔。測試把它們複製到暫存資料夾再動手腳。 */
  const DE_FILES = ['pack', 'plan', 'nouns', 'verbs', 'cases', 'orders', 'times', 'numbers', 'sentences', 'grammar', 'errors', 'texts', 'words'];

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
    // 文章不在舊資料裡：tx016、tx017 是 1B 從我寫的句子組的，id 沿用原本的；tx018 起是原創短文。
    // 檔案照 order 排：tx028 到 tx035（補 A1 後半的八篇）後來才寫，但排在最前面先開（scripts/lib/content-de.test.ts）。
    expect(ids('texts')).toEqual([
      ...['tx028', 'tx029', 'tx030', 'tx031', 'tx032', 'tx033', 'tx034', 'tx035'],
      ...['tx016', 'tx017', 'tx018', 'tx019', 'tx020', 'tx021', 'tx022', 'tx023', 'tx024', 'tx025', 'tx026', 'tx027'],
    ]);
    // 基礎字表也不在舊資料裡，是 1C 加的。
    expect(ids('words')[0]).toBe('wd001');
    expect(count('words')).toBeGreaterThan(150);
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
    for (const name of DE_FILES) {
      writeFileSync(join(de, `${name}.json`), readFileSync(resolve('content/de', `${name}.json`)));
    }
    const clean = validateContentDir(root).flatMap((r) => r.issues);
    expect(clean).toEqual([]);

    const sentences = JSON.parse(readFileSync(join(de, 'sentences.json'), 'utf8')) as Record<string, unknown>[];
    sentences.push({ id: 'tb001', type: 'sentence', text: 'Ein Satz aus dem Kursbuch.', zh: '課本裡的一句。', source: 'textbook', tags: [], lesson: 'L1', order: 101, addedOn: '2026-12-30', rev: 1 });
    writeFileSync(join(de, 'sentences.json'), JSON.stringify(sentences));
    const lines = validateContentDir(root).flatMap((r) => r.issues.map((issue) => formatIssue(r.lang, issue)));
    // 兩條都擋：來源是課本，而且 tb 開頭的 id 是留給不公開內容的。
    expect(lines).toEqual([
      'content/de/sentences.json › tb001 › source：課本與講義的句子不放進公開的 content/（見 docs/CONTENT.md）',
      'content/de/sentences.json › tb001 › id：這個 id 留給不公開的內容，公開的 content/ 不能用（見 docs/CONTENT.md）',
    ]);

    // 換一個公開樣子的 id、來源改成自己寫的，也不能借用拿掉的那一批文章的 id 或不公開的範圍。
    sentences.pop();
    writeFileSync(join(de, 'sentences.json'), JSON.stringify(sentences));
    const texts = JSON.parse(readFileSync(join(de, 'texts.json'), 'utf8')) as Record<string, unknown>[];
    const first = texts[0] as Record<string, unknown>;
    writeFileSync(join(de, 'texts.json'), JSON.stringify([...texts, { ...first, id: 'tx005', order: 905 }, { ...first, id: 'tx900', order: 10000 }]));
    const reserved = validateContentDir(root).flatMap((r) => r.issues.map((issue) => formatIssue(r.lang, issue)));
    expect(reserved).toEqual([
      'content/de/texts.json › tx005 › id：這個 id 留給不公開的內容，公開的 content/ 不能用（見 docs/CONTENT.md）',
      'content/de/texts.json › tx900 › order：公開內容的 order 要小於 10000；10000 以上留給不公開的內容',
    ]);
  });

  it('壞掉的內容會指出是哪個檔、哪一筆、哪個欄位', () => {
    const root = tempDir();
    const de = join(root, 'de');
    mkdirSync(de);
    for (const name of DE_FILES) {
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
    for (const name of DE_FILES) data[name] = load(name);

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
    const names = DE_FILES;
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
    const names = DE_FILES;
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

  it('基礎字表：同一個字只收一次、題庫有的不重複收、forms 不重複', () => {
    const root = tempDir();
    const de = join(root, 'de');
    mkdirSync(de);
    for (const name of DE_FILES) writeFileSync(join(de, `${name}.json`), readFileSync(resolve('content/de', `${name}.json`)));
    const words = JSON.parse(readFileSync(join(de, 'words.json'), 'utf8')) as Record<string, unknown>[];
    const lines = () => validateContentDir(root).flatMap((r) => r.issues.map((issue) => formatIssue(r.lang, issue)));
    const base = { type: 'word', addedOn: '2026-12-31', rev: 1 };
    const write = (extra: Record<string, unknown>[]) => writeFileSync(join(de, 'words.json'), JSON.stringify([...words, ...extra]));

    const und = String(words.find((w) => w.text === 'und')?.id);
    write([{ ...base, id: 'wd900', text: 'und', zh: '和', pos: 'conj', order: 900 }]);
    expect(lines()).toEqual([`content/de/words.json › wd900 › text：「und」和 ${und} 重複`]);

    // 大小寫不同是不同的字（sie 她、Sie 您）。
    write([{ ...base, id: 'wd900', text: 'Und', zh: '和', pos: 'conj', order: 900 }]);
    expect(lines()).toEqual([]);

    write([{ ...base, id: 'wd900', text: 'Tisch', zh: '桌子', pos: 'noun', order: 900 }]);
    expect(lines()).toEqual(['content/de/words.json › wd900 › text：題庫已經有「Tisch」（n001）；基礎字表只收題庫沒有的字']);

    write([{ ...base, id: 'wd900', text: 'einsteigen', zh: '上車', pos: 'verb', order: 900 }]);
    expect(lines()[0]).toContain('題庫已經有「einsteigen」');
    // 和題庫的動詞同形、但不是動詞的字可以收：字表裡所有格的 sein（他的）就是這樣。
    expect(words.find((w) => w.text === 'sein')).toMatchObject({ pos: 'art' });
    write([{ ...base, id: 'wd900', text: 'essen', zh: '（測試）', pos: 'adv', order: 900 }]);
    expect(lines()).toEqual([]);
    // 名詞一定大寫，寫法一樣就是同一個字，不管詞類填什麼都擋。
    write([{ ...base, id: 'wd900', text: 'Tisch', zh: '桌子', pos: 'adv', order: 900 }]);
    expect(lines()[0]).toContain('題庫已經有「Tisch」');

    write([{ ...base, id: 'wd900', text: 'neulich', zh: '最近', pos: 'adv', forms: ['neulich'], order: 900 }]);
    expect(lines()).toEqual(['content/de/words.json › wd900 › forms：forms 不要重複，也不用再寫一次 text']);

    // 欄位：只能是一個字、詞類要在清單裡、id 前綴是 wd。
    write([{ ...base, id: 'wd900', text: 'zu Hause', zh: '在家', pos: 'adv', order: 900 }]);
    expect(lines().some((l) => l.includes('words.json › wd900 › text') && l.includes('只能是一個字'))).toBe(true);
    // 文章切不出來的寫法（有句點）也擋：寫了也永遠對不到。連字號和撇號可以。
    write([{ ...base, id: 'wd900', text: 'z.B.', zh: '例如', pos: 'adv', order: 900 }]);
    expect(lines().some((l) => l.includes('words.json › wd900 › text') && l.includes('只能是一個字'))).toBe(true);
    write([{ ...base, id: 'wd900', text: 'T-Shirt-artig', zh: '（測試）', pos: 'adv', forms: ["geht's"], order: 900 }]);
    expect(lines()).toEqual([]);
    write([{ ...base, id: 'wd900', text: 'neulich', zh: '最近', pos: 'adverb', order: 900 }]);
    expect(lines().some((l) => l.includes('words.json › wd900 › pos'))).toBe(true);
    write([{ ...base, id: 'w900', text: 'neulich', zh: '最近', pos: 'adv', order: 900 }]);
    expect(lines()).toEqual(['content/de/words.json › w900：這個檔的 id 前綴要是 wd']);
  });

  it('文章的長度與新字：超過 120 個字、新字超過 5 個、新字那一行沒有備註都會被擋；少了基礎字表也是', () => {
    const root = tempDir();
    const de = join(root, 'de');
    mkdirSync(de);
    for (const name of DE_FILES) writeFileSync(join(de, `${name}.json`), readFileSync(resolve('content/de', `${name}.json`)));
    const texts = JSON.parse(readFileSync(join(de, 'texts.json'), 'utf8')) as { id: string; lines: { text: string; zh: string; note?: string }[] }[];
    const lines = () => validateContentDir(root).flatMap((r) => r.issues.map((issue) => formatIssue(r.lang, issue)));
    // 拿一篇沒有新字的短文來動手腳（下面會整篇換成沒有說話者的行，對話不行）。不看它在檔案裡排第幾。
    const first = texts.find((t) => t.id === 'tx016')!;
    const original = first.lines;
    const save = () => writeFileSync(join(de, 'texts.json'), JSON.stringify(texts));

    // 5 個新字還可以（人名和數字不算）；第 6 個就擋，訊息裡列出是哪幾個。
    first.lines = [...original, { text: 'Lena mag Xylophon, Zither, Fagott, Cembalo und Tuba, 7 Stück.', zh: '測試' }];
    save();
    expect(lines()).toEqual([`content/de/texts.json › ${first.id} › lines：新字有 6 個（Xylophon、Zither、Fagott、Cembalo、Tuba、Stück），上限是 5。常用字加進 words.json，不然換一個題庫有的字`]);
    first.lines = [...original, { text: 'Lena mag Xylophon, Zither, Fagott, Cembalo und Tuba.', zh: '測試', note: '五種樂器。' }];
    save();
    expect(lines()).toEqual([]);

    // 新字點了沒有個別的註解，所以它出現的每一行都要有備註；沒有的話指出是第幾行、哪個字。
    first.lines = [...original, { text: 'Lena mag Xylophon.', zh: '測試', note: 'das Xylophon＝木琴。' }, { text: 'Das Xylophon ist neu und die Tuba auch.', zh: '測試' }];
    save();
    expect(lines()).toEqual([`content/de/texts.json › ${first.id} › lines.${original.length + 1}.note：這一行有新字（Xylophon、Tuba）卻沒有備註；把它的意思寫在這一行的 note`]);

    // 字數：每出現一次算一次。
    first.lines = Array.from({ length: 31 }, () => ({ text: 'Ich habe einen Tisch.', zh: '我有一張桌子。' }));
    save();
    expect(lines()).toEqual([`content/de/texts.json › ${first.id} › lines：這一篇有 124 個字，上限是 120；拆成兩篇`]);
    first.lines = Array.from({ length: 30 }, () => ({ text: 'Ich habe einen Tisch.', zh: '我有一張桌子。' }));
    save();
    expect(lines()).toEqual([]);

    // 字表整個不見：每一篇的常用字都變成新字，一定過不了。
    first.lines = original;
    save();
    writeFileSync(join(de, 'words.json'), '[]');
    const without = lines();
    expect(without.length).toBe(texts.length);
    expect(without.every((l) => l.includes('新字有'))).toBe(true);
  });

  it('可理解度的級距：好讀的門檻要比有一點新的高', () => {
    const root = tempDir();
    const de = join(root, 'de');
    mkdirSync(de);
    for (const name of DE_FILES) writeFileSync(join(de, `${name}.json`), readFileSync(resolve('content/de', `${name}.json`)));
    const pack = JSON.parse(readFileSync(join(de, 'pack.json'), 'utf8')) as Record<string, unknown>;
    const lines = () => validateContentDir(root).flatMap((r) => r.issues.map((issue) => formatIssue(r.lang, issue)));
    expect(pack.coverage).toEqual({ easy: 95, some: 85 });

    writeFileSync(join(de, 'pack.json'), JSON.stringify({ ...pack, coverage: { easy: 85, some: 85 } }));
    expect(lines()).toEqual(['content/de/pack.json › coverage：easy 要比 some 大（例如 95 和 85）']);
    writeFileSync(join(de, 'pack.json'), JSON.stringify({ ...pack, coverage: { easy: 120, some: 85 } }));
    expect(lines().some((l) => l.includes('pack.json') && l.includes('coverage'))).toBe(true);
    // 沒寫也可以：用程式裡的預設。
    writeFileSync(join(de, 'pack.json'), JSON.stringify({ ...pack, coverage: undefined }));
    expect(lines()).toEqual([]);
  });

  it('repo 裡的原創短文（tx018 起）：對話和短文各半，每篇都有關鍵字和說哪一句', () => {
    const { files } = readPackDir(resolve('content/de'));
    const texts = (files.texts as { id: string; kind: string; keywords?: string[]; say?: { line: number }; lines: { from?: string }[] }[]).filter((t) => t.id >= 'tx018');
    // 1C 的十篇，加上補 A1 後半的八篇。
    expect(texts).toHaveLength(18);
    expect(texts.filter((t) => t.kind === 'dialogue')).toHaveLength(9);
    expect(texts.filter((t) => t.kind === 'prose')).toHaveLength(9);
    for (const t of texts) {
      expect(t.keywords?.length ?? 0, t.id).toBeGreaterThanOrEqual(5);
      expect(t.keywords?.length ?? 0, t.id).toBeLessThanOrEqual(8);
      expect(t.say, t.id).toBeDefined();
      // 自己寫的，不是從句子庫組的。
      expect(t.lines.every((line) => line.from === undefined), t.id).toBe(true);
    }
  });

  it('還沒登記驗證器的語言資料夾會被擋', () => {
    const root = tempDir();
    mkdirSync(join(root, 'ja'));
    mkdirSync(join(root, 'es'));
    const results = validateContentDir(root);
    expect(results.map((r) => r.lang).sort()).toEqual(['es', 'ja']);
    expect(countIssues(results)).toBe(2);
  });

  it('沒有 content 資料夾、或是空的，都算失敗', () => {
    expect(countIssues(validateContentDir(join(tempDir(), 'nope')))).toBe(1);
    expect(countIssues(validateContentDir(tempDir()))).toBe(1);
  });
});
