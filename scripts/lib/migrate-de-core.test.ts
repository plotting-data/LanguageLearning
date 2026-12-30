import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { validateDe } from '../../src/packs/de/schema';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DE_ITEM_FILES, DE_OBJECT_FILES } from '../../src/packs/de/schema';
import { PLAN_OVERRIDE_KEY, describeOverwrite, formatReport, keepPackSettings, migrateDe, serializeDe, type ExcludeRules, type MigrateInput, type Overrides } from './migrate-de-core';

// 轉換腳本的測試。用的是照舊資料形狀編的小份假資料，不依賴 import/（它不進 git）。

const DB = { _version: 2, _updatedAt: '2026-09-25T00:00:00.000000Z' };
const COMMON = { addedOn: '2026-09-24', rev: 1, checkedOn: '2026-09-25', ...DB };

function fixture(): MigrateInput {
  return {
    items: [
      // 故意不照順序放，轉出來要照 order 排。
      { id: 'n002', type: 'noun', de: 'Milch', gender: 'f', ipa: 'mɪlç', plural: '', zh: '牛奶', theme: 'food', themeLabel: '食物', order: 2, ...COMMON },
      { id: 'n001', type: 'noun', de: 'Tisch', gender: 'm', ipa: 'tɪʃ', plural: 'Tische', zh: '桌子', theme: 'furniture', themeLabel: '家具', tips: '複數加 -e', sentenceIds: ['s001'], order: 1, ...COMMON },
      { id: 'n003', type: 'noun', de: 'Lehrer', gender: 'm', ipa: 'ˈleːʁɐ', plural: 'Lehrer', fem: 'Lehrerin', zh: '老師', theme: 'jobs', themeLabel: '職業', order: 3, addedOn: '2026-09-24', rev: 1, ...DB },
      { id: 'v001', type: 'verb', inf: 'sein', forms: { du: 'bist', er: 'ist', ich: 'bin', ihr: 'seid', sie: 'sind', wir: 'sind' }, kind: 'irregular', aux: 'ist', pp: 'gewesen', ipa: 'zaɪn', zh: '是', notes: '最不規則', sentenceIds: ['s001'], order: 1, ...COMMON },
      { id: 'v002', type: 'verb', inf: 'einsteigen', forms: { ich: 'steige … ein', du: 'steigst … ein', er: 'steigt … ein', wir: 'steigen … ein', ihr: 'steigt … ein', sie: 'steigen … ein' }, kind: 'separable', aux: 'ist', pp: 'eingestiegen', ipa: 'x', zh: '上車', order: 2, ...COMMON },
      { id: 'c001', type: 'case', template: 'Ich kaufe ___ Tisch.', answer: 'den', artType: 'def', caseType: 'akk', gender: 'm', noun: 'der Tisch', trigger: '受詞', zh: '我買這張桌子。', note: 'der → den', order: 1, ...COMMON },
      { id: 'c002', type: 'case', template: 'Ich gehe ___ Kino.', answer: 'ins', artType: 'contr', caseType: 'akk', gender: 'n', noun: 'das Kino', trigger: '去', zh: '我去電影院。', options: ['ins', 'in das', 'im'], order: 2, ...COMMON },
      { id: 'o001', type: 'order', tokens: ['Ich', 'lerne', 'heute', 'Deutsch.'], answer: 'Ich lerne heute Deutsch.', alt: ['Heute lerne ich Deutsch.'], hint: '動詞第二位', points: ['g01'], zh: '我今天學德文。', order: 1, ...COMMON },
      { id: 'tm001', type: 'time', display: '3:00', answer: 'drei Uhr', alt: ['drei'], say: 'drei Uhr', note: '整點', order: 1, ...COMMON },
      { id: 'tm002', type: 'time', display: '5:30', answer: 'halb sechs', alt: [], say: 'halb sechs Uhr', hint: '口語', order: 2, ...COMMON },
      { id: 'nm001', type: 'number', display: '1', answer: 'eins', alt: [], say: 'eins', order: 1, ...COMMON },
      { id: 's001', type: 'sentence', de: 'Ich habe einen Tisch.', zh: '我有一張桌子。', source: 'own', points: ['haben', 'akk-m'], written: '2026-09-02', original: 'Ich habe ein Tisch.', fix: '陽性受格', errorIds: ['e01'], order: 1, ...COMMON },
      { id: 'tb001', type: 'sentence', de: 'Wie heißen Sie?', zh: '您貴姓？', source: 'textbook', points: [], lesson: 'L1', note: '敬稱', order: 101, ...COMMON },
      { id: 'e01', type: 'error', label: '陽性受格漏變', family: '冠詞變格', rule: 'der → den', tip: '多看一眼', examples: [{ date: '2026-09-18', right: 'einen Tisch', wrong: 'ein Tisch' }, { date: '2026-09-16', right: 'den Stuhl', wrong: 'der Stuhl' }], grammarIds: ['g01'], count: 5, lastSeen: '2026-09-18', order: 1, ...COMMON },
      { id: 'g01', type: 'grammar', title: '動詞第二位', rule: '動詞在第二位', body: '說明括弧的用法', examples: [{ de: 'Ich lerne Deutsch.', zh: '我學德文。' }], family: '語序', lesson: 'L1', level: 'A1', practice: 'order', errorIds: ['e01'], order: 1, ...COMMON },
      { id: 'g02', type: 'grammar', title: '陽性受格', rule: 'der → den', examples: [], family: '冠詞與格', level: 'A1', practice: 'cases:akk:def', order: 2, ...COMMON },
    ],
    meta: {
      schema: { themes: { furniture: '家具', food: '食物', jobs: '職業' } },
      changelog: { entries: [] },
      plan: {
        startDate: '2026-09-16',
        current: { week: 2, day: 1 },
        manual: true,
        advance: '照打勾往下走',
        notes: '不要連兩天沒碰',
        daily: [{ label: '介詞+冠詞 10 題', match: '介詞+冠詞', practice: 'cases:all:contr' }],
        weeks: [
          {
            n: 1,
            label: '第一週',
            from: '9/16',
            to: '9/22',
            themes: ['furniture', 'food'],
            verbs: 'sein',
            nouns: '家具',
            check: '驗收',
            tasks: [
              { id: 'w1.v1', kind: 'verbs', label: '核心動詞', practice: 'verbs:core' },
              { id: 'w1.v2', kind: 'verbs', label: '可分動詞', practice: 'verbs:separable' },
              { id: 'w1.n1', kind: 'nouns', label: '名詞', practice: 'nouns:furniture,food' },
              { id: 'w1.check', kind: 'check', label: '驗收', practice: 'nouns:jobs' },
            ],
          },
          {
            n: 2,
            label: '第二週',
            themes: [],
            grammar: '不教新的',
            output: '每天 3 句',
            tasks: [
              { id: 'w2.g1', kind: 'grammar', label: '括弧', practice: 'grammar:括弧' },
              { id: 'w2.g2', kind: 'grammar', label: '語序', practice: 'grammar::語序' },
              { id: 'w2.n1', kind: 'nouns', label: '全部名詞', practice: 'nouns' },
              { id: 'w2.check', kind: 'check', label: '驗收：在 chat' },
            ],
          },
        ],
      },
    },
  };
}

type Row = Record<string, unknown>;

function run(input = fixture()) {
  const out = migrateDe(input);
  const files = out.files as Record<string, Row[] & Row>;
  const byId = (file: string, id: string) => (files[file] as Row[]).find((x) => x.id === id) as Row;
  return { ...out, files, byId };
}

/** 轉換不產生 texts.json 和 words.json（文章和基礎字表是另外寫的）；驗證整包時各補一個空的。 */
function validate(files: Record<string, unknown>) {
  return validateDe({ ...files, texts: [], words: [] });
}

describe('migrateDe', () => {
  it('轉出來的內容通過德文語言包的驗證', () => {
    const { files } = run();
    expect(validate(files).issues).toEqual([]);
  });

  it('不產生 texts.json：文章是另外組的，重跑轉換不會蓋掉它', () => {
    const { files } = run();
    expect(files).not.toHaveProperty('texts');
    expect(Object.keys(serializeDe(files))).not.toContain('texts.json');
  });

  it('也不產生 words.json：基礎字表直接寫在 JSON，重跑轉換不會蓋掉它', () => {
    const { files } = run();
    expect(files).not.toHaveProperty('words');
    expect(Object.keys(serializeDe(files))).not.toContain('words.json');
  });

  it('重跑轉換時，pack.json 裡手寫的設定（核心集、可理解度的級距）從現有的檔帶過來', () => {
    const { files } = run();
    const migrated = files.pack as unknown as Record<string, unknown>;
    expect(migrated).not.toHaveProperty('core');
    const existing = { ...migrated, name: '舊的名字', core: { limit: 60, ids: ['n001'] }, coverage: { easy: 95, some: 85 } };
    const kept = keepPackSettings(migrated, existing);
    expect(kept.core).toEqual({ limit: 60, ids: ['n001'] });
    expect(kept.coverage).toEqual({ easy: 95, some: 85 });
    // 轉換自己會產生的鍵以新轉出來的為準。
    expect(kept.name).toBe(migrated.name);
    // 轉換哪天自己會產生 coverage 的話，也是以新轉出來的為準，不被舊檔蓋回去。
    expect(keepPackSettings({ ...migrated, coverage: { easy: 90, some: 80 } }, existing).coverage).toEqual({ easy: 90, some: 80 });
    expect(validate({ ...files, pack: kept }).issues).toEqual([]);
    // 沒有現有的檔、或它不是物件：原樣回傳。
    expect(keepPackSettings(migrated, undefined)).toBe(migrated);
    expect(keepPackSettings(migrated, [])).toBe(migrated);
  });

  it('id 原樣保留，照 order 排', () => {
    const { files } = run();
    expect((files.nouns as Row[]).map((n) => n.id)).toEqual(['n001', 'n002', 'n003']);
    expect((files.sentences as Row[]).map((s) => s.id)).toEqual(['s001', 'tb001']);
    expect((files.errors as Row[]).map((e) => e.id)).toEqual(['e01']);
  });

  it('資料庫的欄位不帶過去', () => {
    const { files } = run();
    expect(JSON.stringify(files)).not.toMatch(/_version|_updatedAt/);
  });

  it('名詞：tips → note；themeLabel 搬到 pack；空的複數不寫', () => {
    const { files, byId } = run();
    expect(byId('nouns', 'n001')).toEqual({
      id: 'n001',
      type: 'noun',
      de: 'Tisch',
      gender: 'm',
      plural: 'Tische',
      ipa: 'tɪʃ',
      zh: '桌子',
      theme: 'furniture',
      sentenceIds: ['s001'],
      note: '複數加 -e',
      order: 1,
      addedOn: '2026-09-24',
      rev: 1,
      checkedOn: '2026-09-25',
    });
    expect(byId('nouns', 'n002')).not.toHaveProperty('plural');
    expect(byId('nouns', 'n003')).toMatchObject({ fem: 'Lehrerin' });
    expect(byId('nouns', 'n003')).not.toHaveProperty('checkedOn');
    expect((files.pack as Row).themes).toEqual([
      { id: 'furniture', label: '家具' },
      { id: 'food', label: '食物' },
      { id: 'jobs', label: '職業' },
    ]);
  });

  it('動詞：notes → note；人稱照固定順序；五個核心動詞標成 sets', () => {
    const { byId } = run();
    const sein = byId('verbs', 'v001');
    expect(Object.keys(sein.forms as object)).toEqual(['ich', 'du', 'er', 'wir', 'ihr', 'sie']);
    expect(sein).toMatchObject({ note: '最不規則', sets: ['core'] });
    expect(byId('verbs', 'v002')).not.toHaveProperty('sets');
    expect((byId('verbs', 'v002').forms as Row).ich).toBe('steige … ein');
  });

  it('語序：points → grammarIds', () => {
    const { byId } = run();
    expect(byId('orders', 'o001')).toMatchObject({ grammarIds: ['g01'], alt: ['Heute lerne ich Deutsch.'], hint: '動詞第二位' });
    expect(byId('orders', 'o001')).not.toHaveProperty('points');
  });

  it('時間、數字：say 和 answer 一樣就不帶，不一樣才留；空的 alt 不寫', () => {
    const { byId } = run();
    expect(byId('times', 'tm001')).not.toHaveProperty('say');
    expect(byId('times', 'tm001')).toMatchObject({ alt: ['drei'] });
    expect(byId('times', 'tm002')).toMatchObject({ say: 'halb sechs Uhr' });
    expect(byId('times', 'tm002')).not.toHaveProperty('alt');
    expect(byId('numbers', 'nm001')).not.toHaveProperty('say');
  });

  it('句子：de → text、fix → why、points → tags', () => {
    const { byId } = run();
    expect(byId('sentences', 's001')).toMatchObject({
      text: 'Ich habe einen Tisch.',
      why: '陽性受格',
      tags: ['haben', 'akk-m'],
      original: 'Ich habe ein Tisch.',
      errorIds: ['e01'],
      written: '2026-09-02',
    });
    expect(byId('sentences', 's001')).not.toHaveProperty('de');
    expect(byId('sentences', 'tb001')).toMatchObject({ tags: [], lesson: 'L1', note: '敬稱' });
  });

  it('錯誤模式：count 和 lastSeen 不帶；存的 count 和例子數不同會提醒', () => {
    const { byId, report } = run();
    const e = byId('errors', 'e01');
    expect(e).not.toHaveProperty('count');
    expect(e).not.toHaveProperty('lastSeen');
    expect(e.examples).toEqual([
      { wrong: 'ein Tisch', right: 'einen Tisch', date: '2026-09-18' },
      { wrong: 'der Stuhl', right: 'den Stuhl', date: '2026-09-16' },
    ]);
    expect(report.warnings.some((w) => w.includes('e01') && w.includes('count'))).toBe(true);
  });

  it('文法卡：例句的 de → text；去練碼 → 結構化連結', () => {
    const { byId } = run();
    expect(byId('grammar', 'g01')).toMatchObject({ examples: [{ text: 'Ich lerne Deutsch.', zh: '我學德文。' }], link: { drill: 'de.order' } });
    expect(byId('grammar', 'g02')).toMatchObject({ link: { drill: 'de.case', where: { caseType: 'akk', artType: 'def' } } });
    expect(byId('grammar', 'g01')).not.toHaveProperty('practice');
  });

  it('週計畫：週 → 段；去練碼都轉成連結；日期和「目前第幾週」不帶', () => {
    const { files, report } = run();
    const plan = files.plan as unknown as { notes: string; daily: Row[]; segments: { id: string; title: string; note?: string; themes?: string[]; tasks: Row[] }[] };
    expect(plan.notes).toBe('不要連兩天沒碰');
    expect(plan.daily).toEqual([{ label: '介詞+冠詞 10 題', match: '介詞+冠詞', link: { drill: 'de.case', where: { artType: 'contr' } } }]);
    expect(plan.segments.map((s) => s.id)).toEqual(['w1', 'w2']);
    expect(plan.segments[0]).toMatchObject({ title: '第一週', themes: ['furniture', 'food'] });
    expect(plan.segments[0]?.tasks.map((t) => t.link)).toEqual([
      { drill: 'de.verb', where: { sets: 'core' } },
      { drill: 'de.verb', where: { kind: 'separable' } },
      { drill: 'de.noun', where: { theme: ['furniture', 'food'] } },
      { drill: 'de.noun', where: { theme: 'jobs' } },
    ]);
    expect(plan.segments[1]?.tasks.map((t) => t.link)).toEqual([
      { view: 'grammar', ids: ['g01'] },
      { view: 'grammar', family: '語序' },
      { drill: 'de.noun' },
      undefined,
    ]);
    expect(JSON.stringify(plan)).not.toMatch(/startDate|manual|advance|"from"|"to"|9\/16/);
    expect(report.resolved).toEqual([{ where: 'w2.g1', code: 'grammar:括弧', ids: ['g01'] }]);
  });

  it('每週的摘要字串和 tasks 重複就不帶；該類沒有 task 的才留進 note', () => {
    const { files } = run();
    const plan = files.plan as unknown as { segments: { note?: string }[] };
    expect(plan.segments[0]).not.toHaveProperty('note');
    // 第二週有 grammar 的 task，所以「不教新的」不留；沒有 output 的 task，所以留。
    expect(plan.segments[1]?.note).toBe('輸出：每天 3 句');
  });

  it('pack：頁面裡寫死的顯示名和預設選項搬進來', () => {
    const { files } = run();
    const pack = files.pack as unknown as { schemaVersion: number; lang: string; tags: Row; labels: Record<string, Row>; options: Row };
    expect(pack).toMatchObject({ schemaVersion: 1, lang: 'de', name: '德文' });
    expect(pack.tags['akk-m']).toBe('陽性受格');
    expect(pack.labels.kind?.separable).toBe('可分');
    expect(pack.labels.sets?.core).toBe('五核心');
    expect(pack.options.def).toEqual(['der', 'die', 'das', 'den', 'dem']);
  });

  it('沒有轉換規則的欄位會提醒，不會默默不見', () => {
    const input = fixture();
    (input.items[0] as Row).examples = [{ de: 'x', zh: 'y' }];
    const { report } = run(input);
    expect(report.warnings.some((w) => w.includes('n002') && w.includes('examples'))).toBe(true);
  });

  it('不認得的型態和去練碼會提醒', () => {
    const input = fixture();
    input.items.push({ id: 'x001', type: 'mystery', order: 1 });
    (input.items.find((i) => i.id === 'g02') as Row).practice = 'karaoke:all';
    const { report, byId } = run(input);
    expect(report.warnings.some((w) => w.includes('x001'))).toBe(true);
    expect(report.warnings.some((w) => w.includes('karaoke:all'))).toBe(true);
    expect(byId('grammar', 'g02')).not.toHaveProperty('link');
  });

  it('搜尋字的去練碼搜不到卡：提醒，連結不帶', () => {
    const input = fixture();
    const week = ((input.meta.plan as Row).weeks as Row[])[1] as Row;
    ((week.tasks as Row[])[0] as Row).practice = 'grammar:完全沒有的字';
    const { report, files } = run(input);
    expect(report.warnings.some((w) => w.includes('搜不到'))).toBe(true);
    const plan = files.plan as unknown as { segments: { tasks: Row[] }[] };
    expect(plan.segments[1]?.tasks[0]).not.toHaveProperty('link');
  });

  it('報告：筆數、改名、沒帶過去的欄位', () => {
    const { report } = run();
    expect(report.counts).toMatchObject({ nouns: 3, verbs: 2, cases: 2, orders: 1, times: 2, numbers: 1, sentences: 2, grammar: 2, errors: 1 });
    expect(report.renamed['noun.tips → note']).toBe(1);
    expect(report.renamed['sentence.de → text']).toBe(2);
    expect(report.dropped['noun.themeLabel']).toBe(3);
    expect(report.dropped['error.count']).toBe(1);
    expect(formatReport(report)).toContain('轉出 16 筆');
  });
});

describe('改寫表（含個資的項目）', () => {
  it('換掉指定的欄位，用的是新欄位名；null 是拿掉', () => {
    const input = fixture();
    input.overrides = {
      s001: { text: 'Ich habe einen Stuhl.', zh: '我有一張椅子。', original: null },
      o001: { tokens: ['Ich', 'lerne', 'Deutsch.'], answer: 'Ich lerne Deutsch.', alt: null },
    };
    const { byId, report, files } = run(input);
    expect(byId('sentences', 's001')).toMatchObject({ text: 'Ich habe einen Stuhl.', zh: '我有一張椅子。' });
    expect(byId('sentences', 's001')).not.toHaveProperty('original');
    expect(byId('orders', 'o001')).toMatchObject({ answer: 'Ich lerne Deutsch.' });
    expect(report.overridden).toEqual(['s001', 'o001']);
    expect(validate(files).issues).toEqual([]);
    // 原文不能留在任何地方。
    expect(JSON.stringify(files)).not.toContain('Ich habe einen Tisch.');
  });

  it('改寫後的內容照樣要過驗證：語序題的字塊拼不回答案會被擋', () => {
    const input = fixture();
    input.overrides = { o001: { answer: 'Ich lerne morgen Deutsch.', alt: null } };
    const { files } = run(input);
    expect(validate(files).issues.some((i) => i.id === 'o001' && i.path === 'tokens')).toBe(true);
  });

  it('改寫表指到不存在的 id：直接失敗', () => {
    const input = fixture();
    input.overrides = { s999: { text: 'x' } };
    expect(() => migrateDe(input)).toThrow(/s999/);
  });

  it('不能用改寫表改 id 或 type', () => {
    const input = fixture();
    input.overrides = { s001: { id: 's002' } };
    expect(() => migrateDe(input)).toThrow();
  });

  it('改寫表新加的欄位排在共通欄位前面（和手寫的順序一樣），所以重轉不會只因為順序不同就改到檔案', () => {
    const input = fixture();
    input.overrides = { e01: { match: { drill: 'de.case', where: { caseType: 'akk' } }, rev: 2 } };
    const { byId, files } = run(input);
    const keys = Object.keys(byId('errors', 'e01'));
    expect(keys.slice(keys.indexOf('match'))).toEqual(['match', 'order', 'addedOn', 'rev', 'checkedOn']);
    expect(byId('errors', 'e01').rev).toBe(2);
    expect(validate(files).issues).toEqual([]);
  });

  it('改寫表的 plan：改週計畫最外層的說明；別的欄位不給改', () => {
    const input = fixture();
    input.overrides = { [PLAN_OVERRIDE_KEY]: { notes: '照進度走，不看日期。' } };
    const { files, report } = run(input);
    expect((files.plan as unknown as { notes: string }).notes).toBe('照進度走，不看日期。');
    expect(Object.keys(files.plan as object)[0]).toBe('notes');
    expect(report.overridden).toEqual([PLAN_OVERRIDE_KEY]);
    expect(validate(files).issues).toEqual([]);

    input.overrides = { [PLAN_OVERRIDE_KEY]: { segments: [] } };
    expect(() => migrateDe(input)).toThrow(/只能改 notes/);
  });
});

describe('describeOverwrite：重轉之前先說清楚會改到現有的哪些內容', () => {
  const existing = {
    pack: { name: '德文', labels: { source: { own: '我寫的' } }, core: { limit: 60, ids: ['n001'] } },
    plan: { notes: '新的說明', segments: [] },
    errors: [
      { id: 'e01', label: '甲', match: { drill: 'de.case' }, rev: 2 },
      { id: 'e02', label: '乙', rev: 1 },
      { id: 'e03', label: '丙', rev: 1 },
    ],
    nouns: [{ id: 'n001', de: 'Tisch' }],
    texts: [{ id: 'tx018' }],
  };

  it('內容一樣就什麼都不說；排版和鍵的順序不同不算', () => {
    const same = JSON.parse(JSON.stringify(existing)) as typeof existing;
    expect(describeOverwrite(existing, same)).toEqual([]);
    const reordered = { ...same, errors: [{ rev: 2, match: { drill: 'de.case' }, label: '甲', id: 'e01' }, ...same.errors.slice(1)] };
    expect(describeOverwrite(existing, reordered)).toEqual([]);
  });

  it('項目檔：說幾筆會變、是哪幾筆、哪些欄位；會不見的和新的另外說', () => {
    const next = {
      errors: [
        { id: 'e01', label: '甲', rev: 1 },
        { id: 'e02', label: '乙', rev: 1 },
        { id: 'e04', label: '丁', rev: 1 },
      ],
      nouns: [{ id: 'n001', de: 'Tisch' }],
    };
    expect(describeOverwrite(existing, next)).toEqual(['errors.json：1 筆會變（e01；欄位：match、rev）；1 筆會不見（e03）；1 筆是新的（e04）']);
  });

  it('pack、plan：說最外層哪幾個鍵會變', () => {
    const next = { pack: { name: '德文', labels: {} }, plan: { notes: '舊的說明', segments: [] } };
    expect(describeOverwrite(existing, next)).toEqual(['pack.json：labels、core 會變', 'plan.json：notes 會變']);
  });

  it('轉換不產生的檔（文章、基礎字表）和還不存在的檔不管', () => {
    expect(describeOverwrite(existing, { verbs: [{ id: 'v001' }] })).toEqual([]);
    expect(describeOverwrite({}, { nouns: [] })).toEqual([]);
  });
});

// 本機才跑：import/ 不進 git，CI 上沒有。它擋的是「改了 content/ 卻沒記進轉換的規則」，
// 那樣下次重轉就會把改的東西蓋掉（1B 加的錯誤模式比對規則、句子來源的顯示名就差點這樣不見）。
describe.skipIf(!existsSync(resolve('import/de/items.json')))('本機：重轉的結果和 content/de 一模一樣', () => {
  it('每個檔的內容都一樣，連排版也一樣', () => {
    const read = (path: string) => JSON.parse(readFileSync(resolve(path), 'utf8')) as unknown;
    const migrated = migrateDe({
      items: read('import/de/items.json') as Record<string, unknown>[],
      meta: read('import/de/meta.json') as Record<string, unknown>,
      overrides: read('scripts/seeds/de-overrides.json') as Overrides,
      exclude: read('scripts/seeds/de-exclude.json') as ExcludeRules,
    });
    const files = { ...migrated.files, pack: keepPackSettings(migrated.files.pack as unknown as Record<string, unknown>, read('content/de/pack.json')) };
    const existing: Record<string, unknown> = {};
    for (const name of [...DE_OBJECT_FILES, ...DE_ITEM_FILES]) existing[name] = read(`content/de/${name}.json`);
    expect(describeOverwrite(existing, files)).toEqual([]);
    for (const [name, body] of Object.entries(serializeDe(files))) {
      expect(body === readFileSync(resolve('content/de', name), 'utf8'), `${name} 的排版和重轉的不一樣`).toBe(true);
    }
  });
});

describe('排除規則（不放進公開 content/ 的項目）', () => {
  const TEXTBOOK: ExcludeRules = { sentences: { source: 'textbook' } };

  /** 假資料裡讓兩個名詞、一個動詞指到課本句 tb001。 */
  function linked(): MigrateInput {
    const input = fixture();
    const item = (id: string) => input.items.find((i) => i.id === id) as Row;
    item('n001').sentenceIds = ['s001', 'tb001'];
    item('n002').sentenceIds = ['tb001'];
    item('v002').sentenceIds = ['tb001'];
    return input;
  }

  it('沒有規則就全部照轉', () => {
    const { files, report } = run({ ...linked(), exclude: {} });
    expect((files.sentences as Row[]).map((s) => s.id)).toEqual(['s001', 'tb001']);
    expect(report.excluded).toEqual({});
    expect(report.unlinked).toEqual({});
  });

  it('符合條件的項目不寫出去，連原文都不留', () => {
    const { files, report } = run({ ...linked(), exclude: TEXTBOOK });
    expect((files.sentences as Row[]).map((s) => s.id)).toEqual(['s001']);
    expect(report.excluded).toEqual({ sentences: ['tb001'] });
    expect(report.counts.sentences).toBe(1);
    const written = Object.values(serializeDe(files)).join('\n');
    expect(written).not.toContain('tb001');
    expect(written).not.toContain('Wie heißen Sie?');
    // 沒有任何一筆的來源是課本。pack.json 的顯示名表裡有 textbook 這個鍵（「課本」），那是標籤，不是內容。
    expect(written).not.toContain('"source": "textbook"');
    expect((files.pack as unknown as { labels: Record<string, Record<string, string>> }).labels.source).toEqual({ own: '我寫的', textbook: '課本', claude: '對話裡的' });
  });

  it('其他項目指到它們的 sentenceIds 一併拿掉；整個陣列空了就不寫這個欄位', () => {
    const { files, byId, report } = run({ ...linked(), exclude: TEXTBOOK });
    expect(byId('nouns', 'n001').sentenceIds).toEqual(['s001']);
    expect(byId('nouns', 'n002')).not.toHaveProperty('sentenceIds');
    expect(byId('verbs', 'v002')).not.toHaveProperty('sentenceIds');
    // 沒指到被排除項目的，原樣留著。
    expect(byId('verbs', 'v001').sentenceIds).toEqual(['s001']);
    expect(report.unlinked).toEqual({ 'nouns.sentenceIds': 2, 'verbs.sentenceIds': 1 });
    expect(validate(files).issues).toEqual([]);
  });

  it('條件和「去練」連結的 where 同一種寫法：可以列好幾個值，寫好幾個條件就是都要符合', () => {
    const input = linked();
    input.items.push({ id: 'tb002', type: 'sentence', de: 'Guten Tag!', zh: '你好！', source: 'textbook', points: [], lesson: 'L2', order: 102, ...COMMON });
    const ids = (exclude: ExcludeRules) => (run({ ...input, exclude }).files.sentences as Row[]).map((s) => s.id);
    expect(ids({ sentences: { lesson: ['L1', 'L2'] } })).toEqual(['s001']);
    expect(ids({ sentences: { source: 'textbook', lesson: 'L2' } })).toEqual(['s001', 'tb001']);
  });

  it('其他參照欄位也一樣處理（grammarIds）；連結裡的 ids 不自動改，交給驗證擋', () => {
    const { files, byId, report } = run({ ...fixture(), exclude: { grammar: { family: '語序' } } });
    expect(report.excluded).toEqual({ grammar: ['g01'] });
    expect(byId('orders', 'o001')).not.toHaveProperty('grammarIds');
    expect(byId('errors', 'e01')).not.toHaveProperty('grammarIds');
    expect(report.unlinked).toEqual({ 'orders.grammarIds': 1, 'errors.grammarIds': 1 });
    // 週計畫的兩個連結還指著 g01 和它的家族：轉換不會默默改掉連結，驗證會指出來。
    expect(validate(files).issues.map((i) => `${i.file} ${i.id} ${i.path}`)).toEqual([
      'plan.json w2.g1 link.ids',
      'plan.json w2.g2 link.family',
    ]);
  });

  it('改寫表還指到被排除的 id：直接失敗，不會默默沒作用', () => {
    const input = linked();
    input.overrides = { tb001: { zh: '請問貴姓？' } };
    expect(() => migrateDe({ ...input, exclude: TEXTBOOK })).toThrow(/tb001/);
  });

  it('規則寫錯會直接失敗：不是這支轉換產生的檔、沒寫條件', () => {
    expect(() => migrateDe({ ...fixture(), exclude: { texts: { level: '1' } } })).toThrow(/texts/);
    expect(() => migrateDe({ ...fixture(), exclude: { pack: { lang: 'de' } } as unknown as ExcludeRules })).toThrow(/pack/);
    expect(() => migrateDe({ ...fixture(), exclude: { sentences: {} } })).toThrow(/sentences.*條件/);
  });

  it('報告：排除了哪些、哪些欄位拿掉了指到它們的 id', () => {
    const text = formatReport(run({ ...linked(), exclude: TEXTBOOK }).report);
    expect(text).toContain('照排除規則沒帶過去');
    expect(text).toContain('sentences.json  1 筆（tb001）');
    expect(text).toContain('nouns.sentenceIds  2 筆拿掉了指到它們的 id');
    expect(text).toContain('轉出 15 筆');
    expect(formatReport(run().report)).not.toContain('照排除規則沒帶過去');
  });

  it('repo 裡的規則（scripts/seeds/de-exclude.json）：課本與講義來源的句子不進 content/', () => {
    const rules = JSON.parse(readFileSync(resolve('scripts/seeds/de-exclude.json'), 'utf8')) as ExcludeRules;
    expect(rules).toEqual({ sentences: { source: 'textbook' } });
    const { files } = run({ ...linked(), exclude: rules });
    expect((files.sentences as Row[]).some((s) => s.source === 'textbook')).toBe(false);
    expect(validate(files).issues).toEqual([]);
  });
});

describe('serializeDe', () => {
  it('項目檔一筆一行；每個檔都是合法的 JSON，讀回來內容不變', () => {
    const { files } = run();
    const texts = serializeDe(files);
    expect(Object.keys(texts).sort()).toEqual(
      ['cases', 'errors', 'grammar', 'nouns', 'numbers', 'orders', 'pack', 'plan', 'sentences', 'times', 'verbs'].map((n) => `${n}.json`).sort(),
    );
    const nounLines = (texts['nouns.json'] as string).trimEnd().split('\n');
    expect(nounLines).toHaveLength(3 + 2);
    expect(nounLines[1]?.startsWith('{"id": "n001", "type": "noun", "de": "Tisch"')).toBe(true);
    for (const [name, text] of Object.entries(texts)) {
      expect(JSON.parse(text)).toEqual(JSON.parse(JSON.stringify(files[name.replace('.json', '')])));
      expect(text.endsWith('\n')).toBe(true);
    }
  });

  it('轉兩次結果一模一樣', () => {
    expect(serializeDe(run().files)).toEqual(serializeDe(run().files));
  });
});

// 整支腳本跑一次（另開一個行程）：上面測的是純函式，這裡看的是它們有沒有真的被接上。
describe('migrate-de.ts：重轉到已經有內容的資料夾', () => {
  const temps: string[] = [];
  afterEach(() => {
    for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
  });
  const temp = () => {
    const dir = mkdtempSync(join(tmpdir(), 'langapp-migrate-'));
    temps.push(dir);
    return dir;
  };
  const cli = (args: string[]) =>
    execFileSync(process.execPath, ['--import', 'tsx', 'scripts/migrate-de.ts', ...args], { cwd: resolve('.'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

  it('核心集和可理解度的級距留著；文章和基礎字表不動，而且連它們一起驗；會改到的地方先說', { timeout: 60_000 }, () => {
    const input = fixture();
    const inDir = temp();
    const outDir = temp();
    writeFileSync(join(inDir, 'items.json'), JSON.stringify(input.items));
    writeFileSync(join(inDir, 'meta.json'), JSON.stringify(input.meta));
    const overrides = join(inDir, 'overrides.json');
    const exclude = join(inDir, 'exclude.json');
    writeFileSync(overrides, '{}');
    writeFileSync(exclude, JSON.stringify({ sentences: { source: 'textbook' } }));
    const args = ['--in', inDir, '--out', outDir, '--overrides', overrides, '--exclude', exclude];
    const read = (name: string) => JSON.parse(readFileSync(join(outDir, name), 'utf8')) as Record<string, unknown>;

    // 第一次：資料夾是空的。
    expect(cli(args)).toContain('寫入');
    expect(existsSync(join(outDir, 'texts.json'))).toBe(false);
    expect(existsSync(join(outDir, 'words.json'))).toBe(false);

    // 之後直接寫在 content/ 的東西：核心集、級距、一篇文章、基礎字表。
    writeFileSync(join(outDir, 'pack.json'), JSON.stringify({ ...read('pack.json'), core: { limit: 60, ids: ['n001'] }, coverage: { easy: 95, some: 85 } }));
    const common = { addedOn: '2026-12-31', rev: 1 };
    // 這一行九個字都只有基礎字表對得到：驗證時沒把字表一起讀進來的話，新字會超過上限。
    const words = ['ich', 'heute', 'hier', 'und', 'nicht', 'dort', 'aber', 'auch', 'gern'].map((text, i) => ({ id: `wd00${i + 1}`, type: 'word', text, zh: '測試', pos: 'adv', order: i + 1, ...common }));
    const texts = [{ id: 'tx018', type: 'text', title: '測試', kind: 'prose', level: 1, lines: [{ text: 'Ich heute hier und nicht dort, aber auch gern.', zh: '測試' }], order: 18, ...common }];
    writeFileSync(join(outDir, 'words.json'), JSON.stringify(words));
    writeFileSync(join(outDir, 'texts.json'), JSON.stringify(texts));
    // 直接在 JSON 改了一筆，沒有記進改寫表。
    const nouns = read('nouns.json') as unknown as Record<string, unknown>[];
    writeFileSync(join(outDir, 'nouns.json'), JSON.stringify(nouns.map((n) => (n.id === 'n001' ? { ...n, zh: '書桌' } : n))));

    // 沒加 --force：不寫。
    expect(() => cli(args)).toThrow();
    expect((read('pack.json').core as { ids: string[] }).ids).toEqual(['n001']);

    const out = cli([...args, '--force']);
    // 會被蓋掉的那一筆先說了。
    expect(out).toContain('nouns.json：1 筆會變（n001；欄位：zh）');
    expect((read('nouns.json') as unknown as { id: string; zh: string }[]).find((n) => n.id === 'n001')?.zh).toBe('桌子');
    // 只存在 content/ 的設定留著。
    expect(read('pack.json').core).toEqual({ limit: 60, ids: ['n001'] });
    expect(read('pack.json').coverage).toEqual({ easy: 95, some: 85 });
    expect(out).not.toContain('pack.json：');
    // 文章和基礎字表原封不動。
    expect(read('texts.json')).toEqual(texts);
    expect(read('words.json')).toEqual(words);

    // 再轉一次：已經一樣了。
    expect(cli([...args, '--force'])).toContain('重轉的結果和');
  });
});
