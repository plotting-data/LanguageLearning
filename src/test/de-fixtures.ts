import type { ErrorPattern, Grammar, PackMeta, Plan, Sentence, TextItem, Word } from '../content/schema/shared';
import type { CaseItem, Noun, NumberItem, OrderItem, TimeItem, Verb } from '../packs/de/schema';

// 測試用的德文內容：每種型態幾筆，涵蓋判題規則裡的各種情況。
// 都是照內容的形狀編的課本式例句，不含任何真實的個人內容。
// 這個檔只有資料；把它們組成語言包的在 de-pack.ts。

const COMMON = { addedOn: '2026-01-01', rev: 1 } as const;

export const DE_META: PackMeta = {
  schemaVersion: 1,
  lang: 'de',
  name: '德文',
  themes: [
    { id: 'furniture', label: '家具' },
    { id: 'food', label: '食物' },
  ],
  tags: { sein: 'sein', 'akk-m': '陽性受格', inversion: '倒裝' },
  labels: {
    gender: { m: 'der', f: 'die', n: 'das', pl: '複數' },
    kind: { regular: '規則', irregular: '不規則', modal: '情態', vowel: '母音變化', separable: '可分' },
    sets: { core: '五核心' },
    person: { ich: 'ich', du: 'du', er: 'er / sie / es', wir: 'wir', ihr: 'ihr', sie: 'sie / Sie' },
    caseType: { nom: '主格', akk: '受格', dat: '第三格' },
    artType: { def: 'der/die/das', indef: 'ein', neg: 'kein', contr: '介詞+冠詞' },
    source: { own: '我寫的', textbook: '課本', claude: '對話裡的' },
    planKind: { verbs: '動詞', nouns: '名詞', grammar: '文法', output: '輸出', check: '驗收' },
  },
  options: {
    def: ['der', 'die', 'das', 'den', 'dem'],
    indef: ['ein', 'eine', 'einen', 'einem', 'einer'],
    neg: ['kein', 'keine', 'keinen', 'keinem', 'keiner'],
  },
};

// ───────── 名詞 ─────────

export const NOUNS: Noun[] = [
  { id: 'n001', type: 'noun', de: 'Tisch', gender: 'm', plural: 'Tische', zh: '桌子', theme: 'furniture', order: 1, ...COMMON },
  { id: 'n002', type: 'noun', de: 'Lampe', gender: 'f', plural: 'Lampen', zh: '燈', theme: 'furniture', order: 2, ...COMMON },
  { id: 'n003', type: 'noun', de: 'Bett', gender: 'n', plural: 'Betten', zh: '床', theme: 'furniture', order: 3, ...COMMON },
  { id: 'n004', type: 'noun', de: 'Essen', gender: 'n', zh: '食物、一餐', theme: 'food', order: 4, ...COMMON },
  { id: 'n005', type: 'noun', de: 'Lehrer', gender: 'm', plural: 'Lehrer', fem: 'Lehrerin', zh: '老師', theme: 'food', order: 5, ...COMMON },
  { id: 'n006', type: 'noun', de: 'U-Bahn', gender: 'f', plural: 'U-Bahnen', zh: '地鐵', theme: 'furniture', order: 6, ...COMMON },
];

// ───────── 動詞 ─────────

function forms(ich: string, du: string, er: string, wir: string, ihr: string, sie: string): Verb['forms'] {
  return { ich, du, er, wir, ihr, sie };
}

export const VERBS: Verb[] = [
  { id: 'v001', type: 'verb', inf: 'sein', forms: forms('bin', 'bist', 'ist', 'sind', 'seid', 'sind'), kind: 'irregular', aux: 'ist', pp: 'gewesen', zh: '是', note: '最不規則', sets: ['core'], order: 1, ...COMMON },
  { id: 'v003', type: 'verb', inf: 'können', forms: forms('kann', 'kannst', 'kann', 'können', 'könnt', 'können'), kind: 'modal', aux: 'hat', pp: 'gekonnt', zh: '能／會', sets: ['core'], order: 3, ...COMMON },
  { id: 'v012', type: 'verb', inf: 'heißen', forms: forms('heiße', 'heißt', 'heißt', 'heißen', 'heißt', 'heißen'), kind: 'regular', aux: 'hat', pp: 'geheißen', zh: '叫做', order: 12, ...COMMON },
  { id: 'v015', type: 'verb', inf: 'essen', forms: forms('esse', 'isst', 'isst', 'essen', 'esst', 'essen'), kind: 'vowel', aux: 'hat', pp: 'gegessen', zh: '吃', order: 15, ...COMMON },
  {
    id: 'v020',
    type: 'verb',
    inf: 'einsteigen',
    forms: forms('steige … ein', 'steigst … ein', 'steigt … ein', 'steigen … ein', 'steigt … ein', 'steigen … ein'),
    kind: 'separable',
    aux: 'ist',
    pp: 'eingestiegen',
    zh: '上車',
    order: 20,
    ...COMMON,
  },
  {
    id: 'v100',
    type: 'verb',
    inf: 'sich entspannen',
    forms: forms('entspanne mich', 'entspannst dich', 'entspannt sich', 'entspannen uns', 'entspannt euch', 'entspannen sich'),
    kind: 'regular',
    aux: 'hat',
    pp: 'entspannt',
    zh: '放鬆',
    order: 100,
    ...COMMON,
  },
  {
    id: 'v103',
    type: 'verb',
    inf: 'sich vorstellen',
    forms: forms('stelle mich … vor', 'stellst dich … vor', 'stellt sich … vor', 'stellen uns … vor', 'stellt euch … vor', 'stellen sich … vor'),
    kind: 'separable',
    aux: 'hat',
    pp: 'vorgestellt',
    zh: '自我介紹',
    order: 103,
    ...COMMON,
  },
];

export function verb(id: string): Verb {
  const found = VERBS.find((v) => v.id === id);
  if (!found) throw new Error(`測試資料裡沒有 ${id}`);
  return found;
}

// ───────── 格填空 ─────────

export const CASES: CaseItem[] = [
  { id: 'c001', type: 'case', template: 'Ich kaufe ___ Tisch.', answer: 'den', artType: 'def', caseType: 'akk', gender: 'm', noun: 'der Tisch', trigger: 'kaufen 的受詞 → 受格', zh: '我買這張桌子。', note: '陽性受格 der → den', order: 1, ...COMMON },
  { id: 'c009', type: 'case', template: '___ Tisch ist schön.', answer: 'Der', artType: 'def', caseType: 'nom', gender: 'm', noun: 'der Tisch', trigger: '主詞 → 主格', zh: '這張桌子很漂亮。', order: 9, ...COMMON },
  { id: 'c013', type: 'case', template: 'Ich habe ___ Bruder.', answer: 'einen', artType: 'indef', caseType: 'akk', gender: 'm', noun: 'der Bruder', trigger: 'haben 的受詞 → 受格', zh: '我有一個哥哥。', order: 13, ...COMMON },
  { id: 'c023', type: 'case', template: 'Ich habe ___ Zeit.', answer: 'keine', artType: 'neg', caseType: 'akk', gender: 'f', noun: 'die Zeit', trigger: 'haben + 否定名詞', zh: '我沒有時間。', order: 23, ...COMMON },
  { id: 'c031', type: 'case', template: 'Ich fahre mit ___ Bus.', answer: 'dem', artType: 'def', caseType: 'dat', gender: 'm', noun: 'der Bus', trigger: 'mit 永遠接第三格', zh: '我搭公車。', order: 31, ...COMMON },
  {
    id: 'c038',
    type: 'case',
    template: 'Er ist ___ Büro.',
    answer: 'im',
    artType: 'contr',
    caseType: 'dat',
    gender: 'n',
    noun: 'das Büro',
    trigger: 'in + 靜態 → 第三格：in dem → im',
    zh: '他在辦公室。',
    options: ['im', 'ins', 'in der', 'in die', 'in den'],
    note: 'im 是標準寫法',
    order: 38,
    ...COMMON,
  },
  {
    id: 'c050',
    type: 'case',
    template: 'Ich bin ___ Küche.',
    answer: 'in der',
    artType: 'contr',
    caseType: 'dat',
    gender: 'f',
    noun: 'die Küche',
    trigger: 'in + 靜態 → 第三格，陰性 die → der',
    zh: '我在廚房。',
    options: ['im', 'ins', 'in der', 'in die', 'in den'],
    order: 50,
    ...COMMON,
  },
];

export function caseItem(id: string): CaseItem {
  const found = CASES.find((c) => c.id === id);
  if (!found) throw new Error(`測試資料裡沒有 ${id}`);
  return found;
}

// ───────── 語序 ─────────

export const ORDERS: OrderItem[] = [
  { id: 'o001', type: 'order', tokens: ['Ich', 'lerne', 'Deutsch.'], answer: 'Ich lerne Deutsch.', zh: '我學德文。', grammarIds: ['g01'], order: 1, ...COMMON },
  { id: 'o008', type: 'order', tokens: ['Heute', 'bin', 'ich', 'müde.'], answer: 'Heute bin ich müde.', alt: ['Ich bin heute müde.'], zh: '今天我很累。', grammarIds: ['g01'], note: '兩種都對', order: 8, ...COMMON },
  { id: 'o022', type: 'order', tokens: ['Ich', 'fahre', 'jeden Tag', 'mit dem Bus', 'zur Arbeit.'], answer: 'Ich fahre jeden Tag mit dem Bus zur Arbeit.', hint: '時間 → 方式 → 地點', zh: '我每天搭公車去上班。', grammarIds: ['g05'], order: 22, ...COMMON },
  { id: 'o026', type: 'order', tokens: ['Hast', 'du', 'ein Bett?'], answer: 'Hast du ein Bett?', zh: '你有床嗎？', grammarIds: ['g03'], order: 26, ...COMMON },
];

export function orderItem(id: string): OrderItem {
  const found = ORDERS.find((o) => o.id === id);
  if (!found) throw new Error(`測試資料裡沒有 ${id}`);
  return found;
}

// ───────── 時間、數字 ─────────

export const TIMES: TimeItem[] = [
  { id: 'tm001', type: 'time', display: '3:00', answer: 'drei Uhr', alt: ['drei'], note: '整點：數字 + Uhr', order: 1, ...COMMON },
  { id: 'tm005', type: 'time', display: '5:30', answer: 'halb sechs', alt: ['fünf Uhr dreißig'], hint: '口語', order: 5, ...COMMON },
  { id: 'tm009', type: 'time', display: '17:30', answer: 'siebzehn Uhr dreißig', hint: '正式', say: '17 Uhr 30', order: 9, ...COMMON },
];

export const NUMBERS: NumberItem[] = [
  { id: 'nm001', type: 'number', display: '1', answer: 'eins', note: '單獨數 eins', order: 1, ...COMMON },
  { id: 'nm008', type: 'number', display: '30', answer: 'dreißig', order: 8, ...COMMON },
  { id: 'nm020', type: 'number', display: '100', answer: 'hundert', alt: ['einhundert'], order: 20, ...COMMON },
];

// ───────── 句子 ─────────

export const SENTENCES: Sentence[] = [
  {
    id: 's001',
    type: 'sentence',
    text: 'Ich habe einen Tisch.',
    zh: '我有一張桌子。',
    source: 'own',
    tags: ['akk-m'],
    written: '2026-09-02',
    original: 'Ich habe ein Tisch.',
    why: '陽性受格 ein → einen',
    errorIds: ['e01'],
    order: 1,
    ...COMMON,
  },
  { id: 's002', type: 'sentence', text: 'Heute bin ich müde.', zh: '今天我很累。', source: 'own', tags: ['sein', 'inversion'], written: '2026-09-03', order: 2, ...COMMON },
  { id: 'tb001', type: 'sentence', text: 'Woher kommst du?', zh: '你從哪裡來？', source: 'textbook', tags: [], lesson: 'L1', note: 'Woher 配 kommen', order: 101, ...COMMON },
  { id: 'tb002', type: 'sentence', text: 'Ich komme aus Österreich.', zh: '我來自奧地利。', source: 'textbook', tags: [], lesson: 'L1', order: 102, ...COMMON },
  { id: 'tb010', type: 'sentence', text: 'Ich steige jetzt in die U-Bahn ein.', zh: '我現在要上地鐵。', source: 'textbook', tags: ['separable'], lesson: 'L2', cue: '你在月台上講電話，車來了', order: 110, ...COMMON },
];

export function sentence(id: string): Sentence {
  const found = SENTENCES.find((s) => s.id === id);
  if (!found) throw new Error(`測試資料裡沒有 ${id}`);
  return found;
}

// ───────── 文法卡、錯誤模式 ─────────

export const GRAMMAR: Grammar[] = [
  {
    id: 'g01',
    type: 'grammar',
    title: '動詞永遠在第 2 位',
    rule: '不管句首放什麼，動詞卡在第 2 位。',
    body: '句首可以是主詞、時間、受詞。\n動詞位置不動。',
    examples: [
      { text: 'Ich lerne oft Deutsch.', zh: '我常學德文。' },
      { text: 'Oft lerne ich Deutsch.', zh: '我常學德文。（倒裝）' },
    ],
    family: '語序',
    lesson: 'L1',
    level: 'A1',
    link: { drill: 'de.order' },
    order: 1,
    ...COMMON,
  },
  {
    id: 'g09',
    type: 'grammar',
    title: '受格只有陽性會變',
    rule: 'der → den、ein → einen、kein → keinen。',
    examples: [{ text: 'Ich kaufe den Tisch.', zh: '我買這張桌子。' }],
    family: '冠詞與格',
    level: 'A1',
    link: { drill: 'de.case', where: { caseType: 'akk' } },
    errorIds: ['e01'],
    order: 9,
    ...COMMON,
  },
  { id: 'g34', type: 'grammar', title: '性別線索', rule: '-ung、-heit、-keit 結尾是陰性。', examples: [], family: '名詞', errorIds: ['e04'], order: 34, ...COMMON },
];

export const ERRORS: ErrorPattern[] = [
  {
    id: 'e01',
    type: 'error',
    label: '陽性受格漏變',
    family: '冠詞變格',
    rule: '陽性名詞當受詞，冠詞加 -en。',
    tip: '造句時多看一眼：這個名詞是陽性嗎？',
    examples: [
      { wrong: 'Ich habe ein Tisch', right: 'Ich habe einen Tisch', date: '2026-09-02' },
      { wrong: 'Sie hat der Spiegel', right: 'Sie hat den Spiegel', date: '2026-09-18' },
    ],
    grammarIds: ['g09'],
    match: { drill: 'de.case', where: { caseType: 'akk', gender: 'm' } },
    order: 1,
    ...COMMON,
  },
  {
    id: 'e04',
    type: 'error',
    label: '性別記錯',
    family: '名詞性別',
    rule: '背名詞連冠詞一起背。',
    examples: [{ wrong: 'das Uhr', right: 'die Uhr', date: '2026-09-22' }],
    grammarIds: ['g34'],
    match: { drill: 'de.noun' },
    order: 4,
    ...COMMON,
  },
  {
    id: 'e17',
    type: 'error',
    label: '拼字',
    family: '拼寫',
    rule: '大多是打字順序，不算文法錯。',
    examples: [
      { wrong: 'Kaffe', right: 'Kaffee', date: '2026-09-21' },
      { wrong: 'twei', right: 'zwei', date: '2026-09-15' },
      { wrong: 'Deutsh', right: 'Deutsch', date: '2026-09-02' },
    ],
    order: 17,
    ...COMMON,
  },
];

// ───────── 文章 ─────────

export const TEXTS: TextItem[] = [
  {
    id: 'tx001',
    type: 'text',
    title: 'L1 · 從哪裡來',
    kind: 'dialogue',
    level: 1,
    lines: [
      { speaker: 'A', text: 'Hallo! Woher kommst du?', zh: '哈囉！你從哪裡來？', from: 'tb001', note: 'Woher 配 kommen' },
      { speaker: 'B', text: 'Ich komme aus Österreich.', zh: '我來自奧地利。', from: 'tb002' },
      { text: 'Der Tisch ist schön.', zh: '這張桌子很漂亮。' },
      { speaker: 'A', text: 'Hast du Lampen?', zh: '你有燈嗎？' },
      { speaker: 'B', text: 'Ja, ich bin Lehrerin.', zh: '有，我是老師。' },
    ],
    keywords: ['Woher?', 'kommen aus', 'der Tisch'],
    order: 1,
    ...COMMON,
  },
  {
    id: 'tx010',
    type: 'text',
    title: 'L2 · 搭車',
    kind: 'prose',
    level: 1,
    lines: [
      { text: 'Ich steige jetzt in die U-Bahn ein.', zh: '我現在要上地鐵。', from: 'tb010', note: '前綴 ein 到句尾' },
      { text: 'Heute bin ich müde.', zh: '今天我很累。' },
    ],
    order: 2,
    ...COMMON,
  },
  {
    id: 'tx012',
    type: 'text',
    title: '新一期 ④ · 我的工作',
    kind: 'prose',
    level: 2,
    lines: [{ text: 'Am Wochenende entspanne ich mich.', zh: '週末我放鬆一下。' }],
    keywords: ['am Wochenende', 'sich entspannen'],
    order: 3,
    ...COMMON,
  },
];

// ───────── 基礎字表 ─────────
//
// 只放上面三篇文章用得到的幾個字。對不到的（kommst、komme、Hast、Wochenende）留著當「新字」：
//   tx001：算進去 18 個字，3 個對不到 → 偏難
//   tx010：11 個字都對得到 → 好讀
//   tx012：5 個字，1 個對不到 → 偏難

const word = (n: number, text: string, pos: Word['pos'], zh: string, forms?: string[]): Word => ({
  id: `wd${String(n).padStart(3, '0')}`,
  type: 'word',
  text,
  zh,
  pos,
  ...(forms ? { forms } : {}),
  order: n,
  ...COMMON,
});

export const WORDS: Word[] = [
  word(1, 'der', 'art', '定冠詞', ['die', 'das', 'den', 'dem']),
  word(2, 'ich', 'pron', '我'),
  word(3, 'du', 'pron', '你'),
  word(4, 'mich', 'pron', '我（受格）'),
  word(5, 'in', 'prep', '在…裡面'),
  word(6, 'aus', 'prep', '來自'),
  word(7, 'am', 'prep', 'an＋dem'),
  word(8, 'woher', 'q', '從哪裡'),
  word(9, 'ja', 'part', '是'),
  word(10, 'hallo', 'part', '哈囉'),
  word(11, 'jetzt', 'adv', '現在'),
  word(12, 'heute', 'adv', '今天'),
  word(13, 'schön', 'adj', '漂亮'),
  word(14, 'müde', 'adj', '累'),
  word(15, 'Österreich', 'name', '奧地利'),
];

export function textItem(id: string): TextItem {
  const found = TEXTS.find((t) => t.id === id);
  if (!found) throw new Error(`測試資料裡沒有 ${id}`);
  return found;
}

// ───────── 週計畫 ─────────

export const DE_PLAN: Plan = {
  notes: '週計畫是打勾清單，照進度走，不看日期。',
  daily: [{ label: '介詞+冠詞 10 題', match: '介詞+冠詞', note: '該縮和不該縮', link: { drill: 'de.case', where: { artType: 'contr' } } }],
  segments: [
    {
      id: 'w1',
      title: '動詞衝刺',
      themes: ['furniture'],
      tasks: [
        { id: 'w1.v1', kind: 'verbs', label: '五個核心動詞', link: { drill: 'de.verb', where: { sets: 'core' } } },
        { id: 'w1.n1', kind: 'nouns', label: '名詞：家具', link: { drill: 'de.noun', where: { theme: 'furniture' } } },
        { id: 'w1.out1', kind: 'output', label: '每天 3 句（在 chat 交）' },
        { id: 'w1.check', kind: 'check', label: '驗收：五個核心動詞隨機人稱 2 秒內答', link: { drill: 'de.verb', where: { sets: 'core' } } },
      ],
    },
    {
      id: 'w2',
      title: '語序',
      note: '文法：不教新的',
      tasks: [
        { id: 'w2.g1', kind: 'grammar', label: '文法：動詞第 2 位', link: { view: 'grammar', family: '語序' } },
        { id: 'w2.g2', kind: 'grammar', label: '文法：受格', link: { view: 'grammar', ids: ['g09'] }, note: '只看這一張' },
        { id: 'w2.check', kind: 'check', label: '驗收：排序 10 題', link: { drill: 'de.order' } },
      ],
    },
    {
      id: 'w3',
      title: '整合',
      tasks: [{ id: 'w3.check', kind: 'check', label: '驗收：隨機抽一個情境（在 chat）' }],
    },
  ],
};
