import { buildLoadedPack, type ContentService, type LoadedPack } from '../app/services/content';
import type { PackMeta, Phrase, TextItem, Word } from '../content/schema/shared';
import type { ItemBase } from '../core/types';
import { frPack } from '../packs/fr/index';
import { deContent } from './de-pack';

// 測試用的法文語言包：語言包定義是真的那一份（src/packs/fr），內容是編的小份假資料。
// 16 個小句子（比一輪的上限 12 多）、兩篇對話（都有大意；第一篇配了站外的連結）、一小份字表。

export const FR_PHRASES: Phrase[] = [
  ['Ça va ?', '你好嗎？'],
  ['Je sais pas.', '我不知道。'],
  ['On y va !', '走吧！'],
  ["C'est pas grave.", '沒關係。'],
  ['Ça marche.', '沒問題。'],
  ['Du coup, à demain !', '那就明天見！'],
  ['Il y a un café.', '有一家咖啡館。'],
  ['Pas de souci.', '不要緊。'],
  ["J'ai faim.", '我餓了。'],
  ['À bientôt !', '下次見！'],
  ['Bonne journée !', '祝你有愉快的一天！'],
  ["D'accord.", '好。'],
  ['Merci beaucoup.', '非常謝謝。'],
  ['Je vous en prie.', '不客氣。'],
  ["C'est tout ?", '就這些嗎？'],
  ['Voilà.', '給你。'],
].map(([text, zh], i) => ({
  id: `ph${String(i + 1).padStart(3, '0')}`,
  type: 'phrase' as const,
  text: text as string,
  zh: zh as string,
  order: i + 1,
  addedOn: '2027-01-01',
  rev: 1,
}));

// 第二個小句子帶著口語的說明和備註，看答案時要顯示出來。
(FR_PHRASES[1] as Phrase).spoken = '完整的寫法是 Je ne sais pas。';
(FR_PHRASES[1] as Phrase).note = '口語裡 ne 常常不說。';

export const FR_TEXTS: TextItem[] = [
  {
    id: 'tx001',
    type: 'text',
    title: '在咖啡館',
    kind: 'dialogue',
    level: 1,
    intro: [
      { text: 'Une cliente est dans un café.', zh: '一位客人在咖啡館裡。' },
      { text: 'Elle veut un café.', zh: '她想要一杯咖啡。' },
      { text: "Mais il n'y a plus de café.", zh: '可是咖啡沒有了。' },
    ],
    lines: [
      { text: 'Bonjour ! Un café ?', zh: '您好！一杯咖啡嗎？', speaker: 'A' },
      { text: "Oui, j'ai faim aussi.", zh: '好，我也餓了。', speaker: 'B', spoken: "j'ai 講快時黏在一起。" },
      { text: "Désolé, y a plus l'addition.", zh: '抱歉，沒有帳單了。', speaker: 'A', note: "l'addition＝帳單。" },
      { text: "C'est pas grave.", zh: '沒關係。', speaker: 'B' },
    ],
    keywords: ['un café', "j'ai faim"],
    out: { title: '一支給初學者的短片（測試）', url: 'https://www.youtube.com/watch?v=test0000001', how: '看三到五分鐘。' },
    order: 1,
    addedOn: '2027-01-01',
    rev: 1,
  },
  {
    id: 'tx002',
    type: 'text',
    title: '問路',
    kind: 'dialogue',
    level: 1,
    intro: [
      { text: 'Une cliente est dans la rue.', zh: '一位客人在路上。' },
      { text: 'Elle veut un café.', zh: '她想要一杯咖啡。' },
      { text: 'Le café est ici.', zh: '咖啡館在這裡。' },
    ],
    lines: [
      { text: 'Le café est ici ?', zh: '咖啡館在這裡嗎？', speaker: 'A' },
      { text: 'Oui, il est ici.', zh: '對，在這裡。', speaker: 'B' },
    ],
    order: 2,
    addedOn: '2027-01-01',
    rev: 1,
  },
];

function word(n: number, text: string, pos: Word['pos'], zh: string, extra: Partial<Word> = {}): Word {
  return { id: `wd${String(n).padStart(3, '0')}`, type: 'word', text, zh, pos, order: n, addedOn: '2027-01-01', rev: 1, ...extra };
}

export const FR_WORDS: Word[] = [
  word(1, 'je', 'pron', '我'),
  word(2, 'le', 'art', '定冠詞', { forms: ['la', 'les'] }),
  word(3, 'un', 'art', '一個', { forms: ['une'] }),
  word(4, 'ne', 'part', '否定的前半', { note: '口語裡常常不說。' }),
  word(5, 'de', 'prep', '的'),
  word(6, 'avoir', 'verb', '有', { forms: ['ai', 'as', 'a'] }),
  word(7, 'être', 'verb', '是；在', { forms: ['suis', 'es', 'est'] }),
  word(8, 'café', 'noun', '咖啡；咖啡館', { lemma: 'le café' }),
  word(9, 'client', 'noun', '客人', { forms: ['cliente'], lemma: 'un client／une cliente', alike: 'client' }),
  word(10, 'faim', 'noun', '餓', { lemma: 'la faim' }),
  word(11, "c'est", 'part', '這是、那是'),
  word(12, 'pas', 'part', '不'),
  word(13, 'grave', 'adj', '嚴重的', { alike: 'grave', note: '意思不一樣：grave 是「嚴重」。' }),
  word(14, 'bonjour', 'part', '您好'),
  word(15, 'oui', 'part', '是、好'),
  word(16, 'aussi', 'adv', '也'),
  word(17, 'désolé', 'adj', '抱歉'),
  word(18, 'y', 'pron', '那裡；il y a＝有'),
  word(19, 'plus', 'adv', '更；ne … plus＝沒有了'),
  word(20, 'elle', 'pron', '她'),
  word(21, 'vouloir', 'verb', '想要', { forms: ['veux', 'veut'] }),
  word(22, 'dans', 'prep', '在…裡面'),
  word(23, 'mais', 'conj', '但是'),
  word(24, 'il', 'pron', '他；它'),
  word(25, 'ici', 'adv', '這裡'),
  word(26, 'rue', 'noun', '街', { lemma: 'la rue' }),
];

export const FR_META: PackMeta = {
  schemaVersion: 1,
  lang: 'fr',
  name: '法文',
  themes: [],
  tags: {},
  labels: {},
  core: { limit: 60, ids: FR_PHRASES.map((p) => p.id) },
  review: { size: 12, newPerRound: 2 },
  out: { title: '重看正在追的那一部，三到五分鐘。', hosts: ['www.youtube.com'] },
  resources: {
    hosts: ['www.youtube.com'],
    items: [{ title: '一個給初學者的頻道（測試）', url: 'https://www.youtube.com/@test-channel', note: '慢速的對話，有字幕。' }],
  },
};

/** 有練習在用的型態只有小句子。meta 可以換掉（例如拿掉 review，看預設）。 */
export function frLoaded(phrases: readonly Phrase[] = FR_PHRASES, meta: PackMeta = FR_META): LoadedPack {
  return buildLoadedPack(frPack, meta, undefined, new Map<string, readonly ItemBase[]>([['phrase', phrases]]));
}

export function frContent(pack: LoadedPack = frLoaded(), extra: Readonly<Record<string, readonly ItemBase[]>> = { text: FR_TEXTS, word: FR_WORDS }): ContentService {
  return { load: async () => pack, loadItems: async (_lang, type) => extra[type] ?? pack.itemsOf(type) };
}

/** 德文和法文都有的內容服務：照語言給對應的那一包。首頁、設定這種跨語言的畫面用。 */
export function bothContent(de: ContentService = deContent(), fr: ContentService = frContent()): ContentService {
  const of = (lang: string) => (lang === 'fr' ? fr : de);
  return { load: (lang) => of(lang).load(lang), loadItems: (lang, type) => of(lang).loadItems(lang, type) };
}
