import type { TextSeed, TextSeedLine } from '../lib/texts-de-core';

// 德文文章第一批的組稿表：哪幾句、什麼順序、誰講、標題、關鍵字。
// 句子本身不寫在這裡，由 scripts/build-de-texts.ts 從 content/de/sentences.json 帶入。
//
// 規則：
// - 課本句依課分組，L1–L12 是第一級，新一期講義是第二級；我寫的兩篇是第一級。
// - 句子庫裡一問一答的 14 句（中間有「 — 」）用 split 拆成兩行、兩個說話者。這個是確定的。
// - 其他行的說話者（A、B、C）是組稿時依內容判斷的：一來一往的才標，獨白和廣播不標。
// - 有標說話者的篇是 dialogue（可以「你來說」），完全沒有的是 prose。
//
// 這張表只用一次。跑完之後 content/de/texts.json 才是正本，之後直接改 JSON。

const say = (speaker: string, from: string): TextSeedLine => ({ from, speaker });
const plain = (from: string): TextSeedLine => ({ from });
const pair = (from: string, first: string, second: string, noteOn?: 0 | 1): TextSeedLine =>
  noteOn === undefined ? { from, split: [first, second] } : { from, split: [first, second], noteOn };
const range = (prefix: string, from: number, to: number): TextSeedLine[] =>
  Array.from({ length: to - from + 1 }, (_, i) => plain(`${prefix}${String(from + i).padStart(3, '0')}`));

export const DE_TEXT_SEEDS: TextSeed[] = [
  {
    id: 'tx001',
    title: 'L1 · 打招呼、從哪裡來',
    kind: 'dialogue',
    level: 1,
    keywords: ['heißen', 'Woher …?', 'kommen aus', "Wie geht's?", 'Das ist …', 'Auf Wiedersehen'],
    lines: [
      say('A', 'tb001'),
      say('B', 'tb002'),
      say('A', 'tb003'),
      // 句子庫裡 tb004 在 tb005 前面；這裡對調，問句在前、回答在後。
      say('A', 'tb005'),
      say('B', 'tb004'),
      say('A', 'tb006'),
      say('B', 'tb007'),
      say('A', 'tb008'),
      say('B', 'tb009'),
      say('A', 'tb010'),
    ],
  },
  {
    id: 'tx002',
    title: 'L2 · 介紹自己：年齡、住哪、家庭',
    kind: 'dialogue',
    level: 1,
    keywords: ['Ich bin …', 'leben / wohnen in', 'verheiratet', 'Kinder', 'arbeiten als', 'Wie alt?', 'Wo wohnst du?'],
    lines: [...range('tb', 11, 16), pair('tb017', 'A', 'B', 1), pair('tb018', 'A', 'B')],
  },
  {
    id: 'tx003',
    title: 'L3 · 家人',
    kind: 'dialogue',
    level: 1,
    keywords: ['Wer ist das?', 'meine Mutter', 'nicht', 'Doch', 'verheiratet', 'meine Eltern', 'studieren'],
    lines: [say('A', 'tb019'), say('B', 'tb020'), pair('tb021', 'A', 'B', 1), pair('tb022', 'A', 'B'), pair('tb023', 'A', 'B', 1), ...range('tb', 24, 26)],
  },
  {
    id: 'tx004',
    title: 'L4 · 買家具',
    kind: 'dialogue',
    level: 1,
    keywords: ['Guck mal!', 'zu groß', 'finden', 'Brauchen Sie Hilfe?', 'Wie viel kostet …?', 'teuer / günstig', 'Das macht …'],
    // A、B 是一起逛的兩個人，C 是店員。
    lines: [
      say('A', 'tb027'),
      say('B', 'tb028'),
      say('A', 'tb029'),
      pair('tb030', 'C', 'A', 0),
      say('A', 'tb031'),
      pair('tb032', 'C', 'B', 1),
      say('C', 'tb033'),
      say('A', 'tb034'),
      say('C', 'tb035'),
    ],
  },
  {
    id: 'tx005',
    title: 'L5 · 這個德文怎麼說',
    kind: 'dialogue',
    level: 1,
    keywords: ['Wie heißt das auf Deutsch?', 'eine Uhr', 'Wie bitte?', 'Wie schreibt man …?', 'kein / ein'],
    lines: [say('A', 'tb036'), pair('tb037', 'B', 'A', 0), pair('tb038', 'A', 'B', 0), say('B', 'tb039')],
  },
  {
    id: 'tx006',
    title: 'L6 · 辦公室、講電話',
    kind: 'dialogue',
    level: 1,
    keywords: ['Laptop', 'Hier ist …', 'der Schlüssel', 'Fragen Sie …', 'keine Zeit', 'die Rechnungen', 'Auf Wiederhören'],
    // 第一句是這一課的標題句，不屬於對話。A 接電話，B 打來。
    lines: [plain('tb040'), say('A', 'tb041'), say('B', 'tb042'), say('A', 'tb043'), say('B', 'tb044'), say('A', 'tb045'), say('B', 'tb046'), say('A', 'tb047')],
  },
  {
    id: 'tx007',
    title: 'L7 · 稱讚與嗜好',
    kind: 'dialogue',
    level: 1,
    keywords: ['Du kannst ja …!', 'Ich versteh dich nicht', 'noch einmal', 'Mein Hobby', 'Fußball spielen', 'gern Musik', 'Ausflüge'],
    // 前四句是一來一往；後面六句是三個人各自講自己的嗜好。
    lines: [say('A', 'tb048'), say('B', 'tb049'), say('B', 'tb050'), say('A', 'tb051'), ...range('tb', 52, 57)],
  },
  {
    id: 'tx008',
    title: 'L8 · 約時間、現在幾點',
    kind: 'dialogue',
    level: 1,
    keywords: ['Ins Schwimmbad?', 'Um vier?', 'Ich habe Zeit', 'Wie spät ist es?', 'halb', 'Viertel vor', 'nach'],
    // 前三句是電話裡單邊的話。問一次時間，後面四句都是回答。
    lines: [...range('tb', 58, 60), pair('tb061', 'A', 'B', 1), say('B', 'tb062'), say('B', 'tb063'), say('B', 'tb064')],
  },
  {
    id: 'tx009',
    title: 'L9 · 想吃什麼',
    kind: 'dialogue',
    level: 1,
    keywords: ['Wann kommt …?', 'Ich möchte was essen', 'Hunger', 'Schinkenbrot', 'mag ich nicht', 'Tut mir leid', 'Kuchen'],
    // A 是小孩，B 是照顧他的大人。
    lines: [
      pair('tb065', 'A', 'B'),
      say('B', 'tb066'),
      say('A', 'tb067'),
      say('A', 'tb068'),
      pair('tb069', 'B', 'A', 1),
      say('B', 'tb070'),
      say('B', 'tb071'),
      say('B', 'tb072'),
      pair('tb073', 'A', 'B'),
    ],
  },
  {
    id: 'tx010',
    title: 'L10 · 搭車、打電話回家',
    kind: 'prose',
    level: 1,
    keywords: ['einsteigen', 'zu Hause', 'der Koffer', 'ankommen', 'anrufen', 'Nächster Halt', 'einkaufen', 'fernsehen'],
    // 車站廣播加上電話裡單邊的話，沒有一來一往，所以不標說話者。
    lines: range('tb', 74, 84),
  },
  {
    id: 'tx011',
    title: 'L12 · 說過去的事',
    kind: 'dialogue',
    level: 1,
    keywords: ['vor drei Monaten', 'bin … gekommen', 'Warst du …?', 'geflogen', 'getroffen', 'getrunken, gesungen, getanzt', 'Wie hat es euch gefallen?', 'mit dem Zug'],
    // tb090 移到最後：問「覺得怎麼樣」接在講完那段經歷之後比較順。
    lines: [say('A', 'tb085'), say('B', 'tb086'), say('A', 'tb087'), say('A', 'tb088'), say('A', 'tb089'), pair('tb091', 'B', 'A', 0), say('A', 'tb090')],
  },
  {
    id: 'tx012',
    title: '新一期 ①② · 情態動詞、動詞加介詞',
    kind: 'prose',
    level: 2,
    keywords: ['müssen … aufstehen', 'seit einem Jahr', 'vor der Präsentation', 'sprechen mit / über', 'warten auf', 'sich interessieren für'],
    lines: range('tb', 92, 97),
  },
  {
    id: 'tx013',
    title: '新一期 ④ · 我的工作',
    kind: 'prose',
    level: 2,
    keywords: ['Sekretärin', 'helfen', 'stressig', 'macht mir Spaß', 'nach der Arbeit', 'weil … ist'],
    lines: range('tb', 98, 101),
  },
  {
    id: 'tx014',
    title: '新一期 ⑤ · machen 和 weil',
    kind: 'prose',
    level: 2,
    keywords: ['Pause machen', 'aufmachen', 'keinen Sport', 'Überstunden', 'ausmachen', 'zumachen', 'weil'],
    lines: range('tb', 102, 107),
  },
  {
    id: 'tx015',
    title: '新一期 ⑥ · 興趣與期待',
    kind: 'prose',
    level: 2,
    keywords: ['Außerdem', 'sich interessieren für', 'wichtig', 'denn', 'sich freuen auf'],
    lines: range('tb', 108, 110),
  },
  {
    id: 'tx016',
    title: '自我介紹',
    kind: 'prose',
    level: 1,
    keywords: ['Ich bin …', 'Jahre alt', 'kommen aus', 'arbeiten bei', 'können … sprechen', 'Oft lerne ich'],
    lines: range('s', 1, 7),
  },
  {
    id: 'tx017',
    title: '我的房間',
    kind: 'prose',
    level: 1,
    keywords: ['Ich habe einen / eine / ein …', 'zwei Tische', 'klein / groß', 'Wo ist …?', 'Hast du …?', 'keinen / kein / keine'],
    lines: [...range('s', 10, 18), ...range('s', 27, 32)],
  },
];
