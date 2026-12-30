import type { TextSeed, TextSeedLine } from '../lib/texts-de-core';

// 德文文章的組稿表：哪幾句、什麼順序、標題、關鍵字。
// 句子本身不寫在這裡，由 scripts/build-de-texts.ts 從 content/de/sentences.json 帶入。
//
// 只有我寫的兩篇。content/ 是公開的，課本與老師講義的句子不放進去
// （docs/ARCHITECTURE.md 第 14 節），所以原本由課本句組的 tx001–tx015 從這張表拿掉了。
// id 和 order 沿用原本的 16、17，那十五篇之後從別處回來時不會撞號。
//
// 這張表只是起點。跑完之後 content/de/texts.json 才是正本，之後直接改 JSON。
// 對話怎麼寫（speaker、一問一答的 split）見 scripts/lib/texts-de-core.ts 的 TextSeedLine。

const plain = (from: string): TextSeedLine => ({ from });
const range = (prefix: string, from: number, to: number): TextSeedLine[] =>
  Array.from({ length: to - from + 1 }, (_, i) => plain(`${prefix}${String(from + i).padStart(3, '0')}`));

/** 這兩篇是 2026-12-30 組的。寫在表裡，之後重跑日期也不會變。 */
const ADDED_ON = '2026-12-30';

export const DE_TEXT_SEEDS: TextSeed[] = [
  {
    id: 'tx016',
    title: '自我介紹',
    kind: 'prose',
    level: 1,
    keywords: ['Ich bin …', 'Jahre alt', 'kommen aus', 'arbeiten bei', 'können … sprechen', 'Oft lerne ich'],
    // 第三步說一句：挑一句換幾個字就能講自己的事的。這一句練的是時間副詞開頭、動詞還是第 2 位。
    say: { line: 7, hint: '換成你常做的另一件事：Oft … ich …' },
    order: 16,
    addedOn: ADDED_ON,
    lines: range('s', 1, 7),
  },
  {
    id: 'tx017',
    title: '我的房間',
    kind: 'prose',
    level: 1,
    keywords: ['Ich habe einen / eine / ein …', 'zwei Tische', 'klein / groß', 'Wo ist …?', 'Hast du …?', 'keinen / kein / keine'],
    say: { line: 4, hint: '換成你房間裡的另一樣東西，再說它是大是小' },
    order: 17,
    addedOn: ADDED_ON,
    lines: [...range('s', 10, 18), ...range('s', 27, 32)],
  },
];
