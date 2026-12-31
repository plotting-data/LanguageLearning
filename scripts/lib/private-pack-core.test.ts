import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRIVATE_ORDER_START } from '../../src/content/private';
import { parsePrivatePack } from '../../src/content/schema/private';
import { PRIVATE_VALIDATORS } from '../../src/packs/schema';
import { publicContentIssues, readPackDir } from './content-fs';
import { comparePacks, describePack, formatPrivateIssue, namedSpeakers, packFromRemoved, serializePrivatePack, summarizeWarnings } from './private-pack-core';

// 不公開的那一包：轉換、排版、放上雲端之前的檢查。
// 句子都是測試用自己編的；公開的那一邊用 repo 裡真正的 content/de。

const PUBLIC = readPackDir(resolve('content/de')).files;
const validate = PRIVATE_VALIDATORS.de as NonNullable<typeof PRIVATE_VALIDATORS.de>;

const base = { addedOn: '2026-12-31', rev: 1 };
const sentence = (id: string, n: number, over: Record<string, unknown> = {}) => ({
  id,
  type: 'sentence',
  text: `Der Test Nummer ${n} ist grün.`,
  zh: `第 ${n} 個測試是綠的。`,
  source: 'textbook',
  tags: [],
  order: PRIVATE_ORDER_START + n,
  ...base,
  ...over,
});
const text = (id: string, n: number, over: Record<string, unknown> = {}) => ({
  id,
  type: 'text',
  title: `測試用的對話 ${n}`,
  kind: 'dialogue',
  level: 2,
  lines: [
    { text: 'Ist der Test grün?', zh: '測試是綠的嗎？', speaker: 'A' },
    { text: 'Ja, er ist grün.', zh: '是，是綠的。', speaker: 'B' },
  ],
  listOnly: true,
  order: PRIVATE_ORDER_START + n,
  ...base,
  ...over,
});
const pack = (over: Record<string, unknown> = {}) => ({
  format: 'langapp.private',
  version: 1,
  lang: 'de',
  updated: '2026-12-31',
  week: ['ptx001'],
  core: ['ps001'],
  items: { sentence: [sentence('ps001', 1), sentence('tb001', 2)], text: [text('ptx001', 1), text('tx001', 2)] },
  ...over,
});
const messages = (raw: unknown) => validate(PUBLIC, raw).issues.map((i) => `${i.id ?? ''}|${i.path ?? ''}|${i.message}`);

describe('不公開的那一包：放上雲端之前的檢查', () => {
  it('合格的一包：和公開的內容合起來沒有問題', () => {
    const report = validate(PUBLIC, pack());
    expect(report.issues).toEqual([]);
    expect(report.pack?.items.sentence?.map((s) => s.id)).toEqual(['ps001', 'tb001']);
  });

  it('形狀不對（多寫欄位、少了必要的欄位）會指出是哪裡', () => {
    const bad = pack({ items: { sentence: [{ ...sentence('ps001', 1), zh: undefined, extra: 1 }] }, week: [], core: [] });
    const lines = messages(bad);
    expect(lines.some((l) => l.includes('items.sentence.0'))).toBe(true);
    expect(validate(PUBLIC, bad).pack).toBeUndefined();
    expect(messages({ ...pack(), surprise: true }).length).toBeGreaterThan(0);
  });

  it('編號要用不公開的範圍：公開樣子的 id 會被擋，舊的那一批維持原本的 id', () => {
    const lines = messages(pack({ items: { sentence: [sentence('s901', 1)], text: [text('tx901', 1)] }, week: [], core: [] }));
    expect(lines.some((l) => l.startsWith('s901|') && l.includes('ps'))).toBe(true);
    expect(lines.some((l) => l.startsWith('tx901|') && l.includes('ptx'))).toBe(true);
    // tb 開頭的句子、tx001–tx015 是 2026-12-30 拿掉的那一批，可以用。
    expect(messages(pack({ items: { sentence: [sentence('tb110', 1)], text: [text('tx015', 1)] }, week: [], core: [] }))).toEqual([]);
    expect(messages(pack({ items: { text: [text('tx016', 1)] }, week: [], core: [] })).length).toBeGreaterThan(0);
  });

  it('order 要在 10000 以上', () => {
    const lines = messages(pack({ items: { sentence: [sentence('ps001', 1, { order: 9999 })] }, week: [], core: ['ps001'] }));
    expect(lines.some((l) => l.includes('items.sentence.0.order'))).toBe(true);
  });

  it('不公開的文章都要標只放清單', () => {
    const lines = messages(pack({ items: { text: [text('ptx001', 1, { listOnly: undefined })] }, core: [] }));
    expect(lines.some((l) => l.startsWith('ptx001|listOnly'))).toBe(true);
  });

  it('和公開的 id 撞在一起、參照對不上，由同一套跨檔檢查擋', () => {
    // 文章的行指到不存在的句子。
    const dangling = text('ptx001', 1, { lines: [{ text: 'Ist der Test grün?', zh: '測試是綠的嗎？', speaker: 'A', from: 'ps999' }, { text: 'Ja.', zh: '是。', speaker: 'B' }] });
    expect(messages(pack({ items: { text: [dangling] }, core: [] })).some((l) => l.includes('ps999'))).toBe(true);
    // 兩筆同一個 id。
    expect(messages(pack({ items: { sentence: [sentence('ps001', 1), sentence('ps001', 2)] }, week: [] })).some((l) => l.includes('id 重複'))).toBe(true);
    // 兩筆同一個 order。
    expect(messages(pack({ items: { sentence: [sentence('ps001', 1), sentence('ps002', 1)] }, week: [] })).some((l) => l.includes('order'))).toBe(true);
    // 對話只有一個說話者。
    const mono = text('ptx001', 1, { lines: [{ text: 'Ist der Test grün?', zh: '測試是綠的嗎？', speaker: 'A' }] });
    expect(messages(pack({ items: { text: [mono] }, core: [] })).some((l) => l.includes('兩個說話者'))).toBe(true);
  });

  it('核心名單：要出得了題、不和公開的重複、合起來不超過上限', () => {
    const publicCore = (PUBLIC.pack as { core: { limit: number; ids: string[] } }).core;
    // 文章不是出得了題的項目。
    expect(messages(pack({ core: ['ptx001'] })).some((l) => l.includes('沒有練習會出它'))).toBe(true);
    // 內容裡沒有的 id。
    expect(messages(pack({ core: ['ps404'] })).some((l) => l.includes('ps404 不在內容裡'))).toBe(true);
    // 公開的名單已經有的題。
    expect(messages(pack({ core: [publicCore.ids[0]] })).some((l) => l.includes('重複'))).toBe(true);
    // 超過上限。
    const room = publicCore.limit - publicCore.ids.length;
    const many = Array.from({ length: room + 1 }, (_, i) => sentence(`ps${String(i + 1).padStart(3, '0')}`, i + 1));
    const over = messages(pack({ items: { sentence: many }, core: many.map((s) => s.id), week: [] }));
    expect(over.some((l) => l.includes('超過上限'))).toBe(true);
    // 剛好放滿可以。
    const full = many.slice(0, room);
    expect(messages(pack({ items: { sentence: full }, core: full.map((s) => s.id), week: [] }))).toEqual([]);
  });

  it('這週的對話：要是內容裡的文章，不能重複；可以指到公開的文章', () => {
    expect(messages(pack({ week: ['ptx404'] })).some((l) => l.includes('ptx404 不是內容裡的文章'))).toBe(true);
    expect(messages(pack({ week: ['ptx001', 'ptx001'] })).some((l) => l.includes('重複'))).toBe(true);
    expect(messages(pack({ week: ['ps001'] })).some((l) => l.includes('不是內容裡的文章'))).toBe(true);
    expect(messages(pack({ week: ['tx016'] }))).toEqual([]);
  });

  it('不公開的文章不擋新字的數量，沒有備註的新字只列成提醒；字數的上限照樣擋', () => {
    const odd = ['Quarkfix', 'Zimtwolke', 'Blaubrot', 'Windknopf', 'Mondseil', 'Teeflug', 'Laubtopf'];
    const lines = odd.map((w, i) => ({ text: `Das ist ${w}.`, zh: `這是第 ${i + 1} 個編出來的字。`, speaker: i % 2 === 0 ? 'A' : 'B' }));
    const report = validate(PUBLIC, pack({ items: { text: [text('ptx001', 1, { lines })] }, core: [] }));
    expect(report.issues).toEqual([]);
    expect(report.warnings).toHaveLength(odd.length);
    expect(summarizeWarnings(report.warnings)).toEqual([`ptx001 ${odd.length} 行`]);
    // 同樣的文章放在公開的那一邊會被擋（新字超過 5 個）。
    const asPublic = { ...PUBLIC, texts: [...(PUBLIC.texts as unknown[]), text('tx901', 1, { lines, listOnly: undefined, order: 901 })] };
    expect(validate(asPublic, pack({ items: {}, week: [], core: [] })).issues.some((i) => i.message.includes('新字有'))).toBe(true);

    const long = Array.from({ length: 31 }, (_, i) => ({ text: 'Ich bin hier und du bist da.', zh: '我在這裡，你在那裡。', speaker: i % 2 === 0 ? 'A' : 'B' }));
    const tooLong = validate(PUBLIC, pack({ items: { text: [text('ptx001', 1, { lines: long })] }, core: [] }));
    expect(tooLong.issues.some((i) => i.message.includes('上限是 120'))).toBe(true);
  });

  it('說話者寫成名字：不擋，但說得出是哪幾篇（畫面只放得下一個字母）', () => {
    const lines = [
      { text: 'Ist der Test grün?', zh: '測試是綠的嗎？', speaker: 'Tester' },
      { text: 'Ja, er ist grün.', zh: '是，是綠的。', speaker: 'B' },
    ];
    const raw = pack({ items: { sentence: [sentence('ps001', 1)], text: [text('ptx001', 1), text('ptx002', 2, { lines })] } });
    expect(messages(raw)).toEqual([]);
    expect(namedSpeakers(raw)).toEqual(['ptx002']);
    expect(namedSpeakers(pack())).toEqual([]);
    for (const odd of [undefined, null, [], {}, { items: { text: 'x' } }, { items: { text: [null, { id: 'ptx001' }] } }]) expect(namedSpeakers(odd)).toEqual([]);
  });

  it('不是德文的一包不給過', () => {
    expect(messages(pack({ lang: 'es', items: {}, week: [], core: [] })).some((l) => l.includes('lang'))).toBe(true);
  });
});

describe('不公開的那一包：和已經放上去的那一版比', () => {
  it('只加不減：沒有提醒。新的一篇放在 week 最前面、舊的留著', () => {
    const next = pack({ week: ['ptx002', 'ptx001'], items: { ...pack().items, text: [...pack().items.text, text('ptx002', 3)] } });
    expect(comparePacks(pack(), next)).toEqual([]);
    expect(messages(next)).toEqual([]);
    expect(comparePacks(pack(), pack())).toEqual([]);
  });

  it('文章或句子不見了、week 把還在的那一篇拿掉：提醒是哪幾個', () => {
    const gone = comparePacks(pack(), pack({ week: [], items: { sentence: [sentence('ps001', 1)], text: [text('tx001', 2)] } }));
    expect(gone).toEqual(['比上一版少了句子：tb001', '比上一版少了文章：ptx001']);
    const weekOnly = comparePacks(pack(), pack({ week: [] }));
    expect(weekOnly).toHaveLength(1);
    expect(weekOnly[0]).toContain('week 拿掉了 ptx001');
  });

  it('上一版的形狀不對（或還沒有）：不提醒，也不會壞', () => {
    for (const before of [undefined, null, [], {}, { items: 1, week: 'x' }]) expect(comparePacks(before, pack())).toEqual([]);
  });
});

describe('不公開的那一包：裝置抓下來之後驗形狀', () => {
  it('合格的一包', () => {
    const parsed = parsePrivatePack(pack());
    expect(parsed.ok).toBe(true);
  });

  it('格式版本比程式新：分得出來，不當成壞掉', () => {
    const parsed = parsePrivatePack({ ...pack(), version: 2 });
    expect(parsed).toMatchObject({ ok: false, newer: true });
  });

  it('不是這種檔、少了欄位、多了欄位：都不給過', () => {
    for (const raw of [null, [], 'text', {}, { ...pack(), format: 'langapp.export' }, { ...pack(), items: undefined }, { ...pack(), token: 'x' }]) {
      expect(parsePrivatePack(raw)).toMatchObject({ ok: false, newer: false });
    }
  });
});

describe('公開的 content/ 不能用留給不公開內容的編號', () => {
  const files = (items: Record<string, unknown[]>) => items as Record<string, unknown>;

  it('ps、ptx、pwd 開頭的 id，和德文拿掉的那一批舊 id', () => {
    const issues = publicContentIssues(
      files({
        sentences: [sentence('ps001', 1, { source: 'own', order: 1 }), sentence('tb005', 2, { source: 'own', order: 2 }), sentence('s001', 3, { source: 'own', order: 3 })],
        texts: [text('ptx001', 1, { order: 1 }), text('tx015', 2, { order: 2 }), text('tx016', 3, { order: 3 })],
        words: [{ id: 'pwd001', type: 'word', order: 1 }, { id: 'wd001', type: 'word', order: 2 }],
      }),
      'de',
    );
    expect(issues.filter((i) => i.path === 'id').map((i) => i.id)).toEqual(['ps001', 'tb005', 'ptx001', 'tx015', 'pwd001']);
  });

  it('德文的舊 id 只在德文擋：別的語言可以有自己的 tx001', () => {
    const issues = publicContentIssues(files({ texts: [text('tx001', 1, { order: 1 })] }), 'es');
    expect(issues).toEqual([]);
  });

  it('order 在 10000 以上', () => {
    const issues = publicContentIssues(files({ texts: [text('tx016', 1), text('tx017', 2, { order: 9999 })] }), 'de');
    expect(issues.map((i) => `${i.id}|${i.path}`)).toEqual(['tx016|order']);
  });

  it('課本來源的句子照樣擋', () => {
    const issues = publicContentIssues(files({ sentences: [sentence('s001', 1, { order: 1 })] }), 'de');
    expect(issues.map((i) => i.path)).toEqual(['source']);
  });
});

describe('不公開的那一包：從本機的備份轉出第一批', () => {
  const backup = {
    note: '這一段說明不帶過去',
    lang: 'de',
    sentences: [{ ...sentence('tb001', 1), order: 101, lesson: 'L1' }, { ...sentence('tb002', 2), order: 102 }],
    texts: [{ ...text('tx001', 1), listOnly: undefined, order: 1, keywords: ['Test'] }],
    sentenceIdRefs: { nouns: { n001: ['tb001'] } },
  };

  it('id 原樣；order 加 10000；文章都標只放清單；核心名單和這週的對話是空的', () => {
    const { pack: out, skipped } = packFromRemoved(JSON.parse(JSON.stringify(backup)), '2026-12-31');
    const items = out.items as { sentence: { id: string; order: number }[]; text: { id: string; order: number; listOnly?: boolean }[] };
    expect(items.sentence.map((s) => [s.id, s.order])).toEqual([['tb001', 10101], ['tb002', 10102]]);
    expect(items.text.map((t) => [t.id, t.order, t.listOnly])).toEqual([['tx001', 10001, true]]);
    expect(out).toMatchObject({ format: 'langapp.private', version: 1, lang: 'de', updated: '2026-12-31', week: [], core: [] });
    expect(skipped).toEqual(['note', 'sentenceIdRefs']);
    // listOnly 排在 order 前面，和手寫的欄位順序一樣。
    const keys = Object.keys(items.text[0] as object);
    expect(keys.indexOf('listOnly')).toBe(keys.indexOf('order') - 1);
    expect(validate(PUBLIC, out).issues).toEqual([]);
  });

  it('備份的形狀不對就停下來', () => {
    expect(() => packFromRemoved([], '2026-12-31')).toThrow();
    expect(() => packFromRemoved({ lang: 'de', sentences: [] }, '2026-12-31')).toThrow();
  });

  it('寫成檔：句子一筆一行、文章展開；讀回來一模一樣', () => {
    const { pack: out } = packFromRemoved(JSON.parse(JSON.stringify(backup)), '2026-12-31');
    const file = serializePrivatePack(out);
    expect(JSON.parse(file)).toEqual(JSON.parse(JSON.stringify(out)));
    expect(file.endsWith('}\n')).toBe(true);
    const rows = file.split('\n');
    expect(rows.filter((line) => line.startsWith('      {"id": "tb')).length).toBe(2);
    expect(rows.some((line) => line.trim() === '"id": "tx001",')).toBe(true);
    expect(serializePrivatePack({ format: 'langapp.private', version: 1, lang: 'de', items: {} })).toBe(
      '{\n  "format": "langapp.private",\n  "version": 1,\n  "lang": "de",\n  "items": {}\n}\n',
    );
  });

  it('檢查通過時說得出這一包有什麼；問題指得出是哪一筆', () => {
    expect(describePack(pack())).toBe('句子 2、文章 2、字 0；課堂的對話 1 篇；核心名單 1 題');
    expect(formatPrivateIssue('de/pack.json', { file: 'pack.json', id: 'ps001', path: 'items.sentence.0.order', message: '太小' })).toBe(
      'de/pack.json › ps001 › items.sentence.0.order：太小',
    );
    expect(formatPrivateIssue('de/pack.json', { file: 'texts.json', id: 'ptx001', path: 'lines', message: '太長' })).toBe(
      'de/pack.json（合起來的 texts.json） › ptx001 › lines：太長',
    );
  });
});
