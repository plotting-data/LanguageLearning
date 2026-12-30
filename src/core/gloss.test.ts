import { describe, expect, it } from 'vitest';
import { buildGlossIndex, glossKey, lineWords, lookupAt, lookupWord, tokenizeLine, type LexEntry } from './gloss';

const ENTRIES: LexEntry[] = [
  { itemId: 'n001', type: 'noun', lemma: 'der Tisch', zh: '桌子', forms: [{ form: 'Tisch' }, { form: 'Tische', info: '複數' }] },
  { itemId: 'n004', type: 'noun', lemma: 'das Essen', zh: '食物', forms: [{ form: 'Essen' }] },
  { itemId: 'n006', type: 'noun', lemma: 'die U-Bahn', zh: '地鐵', forms: [{ form: 'U-Bahn' }] },
  { itemId: 'v015', type: 'verb', lemma: 'essen', zh: '吃', forms: [{ form: 'essen', info: '原形' }, { form: 'isst', info: 'du、er' }] },
  {
    itemId: 'v020',
    type: 'verb',
    lemma: 'einsteigen',
    zh: '上車',
    forms: [
      { form: 'einsteigen', info: '原形' },
      { form: 'steige', requires: 'ein', info: 'ich' },
      { form: 'ein', requires: 'steige', info: 'ich' },
      { form: 'einsteige', info: 'ich' },
    ],
  },
  { itemId: 'v030', type: 'verb', lemma: 'steigen', zh: '爬、上升', forms: [{ form: 'steige', info: 'ich' }] },
];

const index = buildGlossIndex(ENTRIES);
const ids = (word: string, line: string) => lookupWord(index, word, line).map((h) => h.itemId);

describe('tokenizeLine：把一行切成可以點的字', () => {
  it('字和標點、空白分開；接起來等於原本那一行', () => {
    const line = 'Hallo! Ich heiße Paco, und du?';
    const tokens = tokenizeLine(line);
    expect(tokens.filter((t) => t.word).map((t) => t.text)).toEqual(['Hallo', 'Ich', 'heiße', 'Paco', 'und', 'du']);
    expect(tokens.map((t) => t.text).join('')).toBe(line);
  });

  it('連字號和撇號留在字裡面：U-Bahn、geht\'s', () => {
    expect(lineWords("Wie geht's? Ich nehme die U-Bahn.")).toEqual(['wie', "geht's", 'ich', 'nehme', 'die', 'u-bahn']);
  });

  it('字尾的連字號不算字的一部分：zwei- bis dreimal', () => {
    expect(tokenizeLine('zwei- bis dreimal').filter((t) => t.word).map((t) => t.text)).toEqual(['zwei', 'bis', 'dreimal']);
  });

  it('數字也算一個字；變音符和 ß 不會把字切開', () => {
    expect(lineWords('Der Tisch kostet 1478 Euro. Schön, groß, Äpfel.')).toEqual(['der', 'tisch', 'kostet', '1478', 'euro', 'schön', 'groß', 'äpfel']);
  });

  it('空的一行', () => {
    expect(tokenizeLine('')).toEqual([]);
    expect(tokenizeLine('…')).toEqual([{ text: '…', word: false }]);
  });
});

describe('lookupWord：查題庫', () => {
  it('對得到的字帶出原形和中文', () => {
    expect(lookupWord(index, 'Tisch', 'Der Tisch ist schön.')).toEqual([{ itemId: 'n001', type: 'noun', lemma: 'der Tisch', zh: '桌子' }]);
  });

  it('變化過的字形也對得到，並說明是哪一種', () => {
    expect(lookupWord(index, 'Tische', 'Sie hat zwei Tische.')).toEqual([{ itemId: 'n001', type: 'noun', lemma: 'der Tisch', zh: '桌子', info: '複數' }]);
    expect(lookupWord(index, 'isst', 'Er isst Brot.')[0]).toMatchObject({ lemma: 'essen', info: 'du、er' });
  });

  it('句首的大寫不影響（句首的動詞是大寫）；拆開的變音符也對得到', () => {
    expect(ids('Isst', 'Isst du Brot?')).toEqual(['v015']);
    expect(glossKey('Stu\u0308hle')).toBe(glossKey('Stühle'));
  });

  it('小寫的字對不到開頭大寫的字形：德文的名詞一定大寫', () => {
    expect(ids('tisch', 'tisch')).toEqual([]);
    expect(ids('essen', 'Wir essen jetzt.')).toEqual(['v015']);
  });

  it('一個字對到不只一個項目就全部列出（Essen 和 essen）', () => {
    expect(ids('Essen', 'Wir essen. Das Essen ist gut.').sort()).toEqual(['n004', 'v015']);
  });

  it('可分動詞：同一行裡也有前綴才算；另一半也在的排前面', () => {
    expect(ids('steige', 'Ich steige jetzt in die U-Bahn ein.')).toEqual(['v020', 'v030']);
    expect(ids('steige', 'Ich steige auf den Berg.')).toEqual(['v030']);
  });

  it('可分動詞：點句尾的前綴也查得到，但動詞不在就不算', () => {
    expect(ids('ein', 'Ich steige jetzt ein.')).toEqual(['v020']);
    expect(ids('ein', 'Das ist ein Tisch.')).toEqual([]);
  });

  it('可分動詞在子句裡不拆（einsteige）也查得到', () => {
    expect(ids('einsteige', 'weil ich jetzt einsteige')).toEqual(['v020']);
  });

  it('有連字號的字整個查', () => {
    expect(ids('U-Bahn', 'Ich nehme die U-Bahn.')).toEqual(['n006']);
  });

  it('題庫裡沒有的字：什麼都沒有（畫面就只顯示整句中文與備註）', () => {
    expect(lookupWord(index, 'schön', 'Der Tisch ist schön.')).toEqual([]);
    expect(lookupWord(index, '', '')).toEqual([]);
  });

  it('同一個項目只回一次', () => {
    const twice: LexEntry[] = [{ itemId: 'v001', type: 'verb', lemma: 'sein', zh: '是', forms: [{ form: 'sind', info: 'wir' }, { form: 'sind', info: 'sie' }] }];
    expect(lookupWord(buildGlossIndex(twice), 'sind', 'Wir sind müde.')).toHaveLength(1);
  });

  it('含空白的字形不收（一次只查一個字）', () => {
    const odd: LexEntry[] = [{ itemId: 'x1', type: 'noun', lemma: 'x', zh: 'x', forms: [{ form: 'zu Hause' }, { form: '' }] }];
    expect(buildGlossIndex(odd).size).toBe(0);
  });
});

describe('lookupAt：看這個字在句子裡的位置', () => {
  const JOINERS = ['und', 'oder', 'aber', 'als'];
  const split = (itemId: string, lemma: string, head: string, tail: string): LexEntry => ({
    itemId,
    type: 'verb',
    lemma,
    zh: lemma,
    forms: [
      { form: lemma, info: '原形' },
      { form: head, requires: tail, half: 'head', joiners: JOINERS, info: 'ich' },
      { form: tail, requires: head, half: 'tail', joiners: JOINERS, info: 'ich' },
    ],
  });
  const entries: LexEntry[] = [
    // 基礎字表排在題庫前面（語言包決定的順序）。
    { itemId: 'wd01', type: 'word', lemma: 'ein', zh: '一個', forms: [{ form: 'ein' }, { form: 'eine', info: '變化形' }] },
    { itemId: 'wd02', type: 'word', lemma: 'um', zh: '在…點', forms: [{ form: 'um' }] },
    { itemId: 'wd03', type: 'word', lemma: 'auf', zh: '在…上面', forms: [{ form: 'auf' }] },
    { itemId: 'wd04', type: 'word', lemma: 'morgen', zh: '明天', forms: [{ form: 'morgen' }] },
    { itemId: 'wd05', type: 'word', lemma: 'mein', zh: '我的', forms: [{ form: 'mein' }, { form: 'meine', info: '變化形' }] },
    { itemId: 'wd06', type: 'word', lemma: 'sie', zh: '她', forms: [{ form: 'sie' }] },
    { itemId: 'wd07', type: 'word', lemma: 'Sie', zh: '您', forms: [{ form: 'Sie' }] },
    { itemId: 'wd08', type: 'word', lemma: 'Lena', zh: '人名', forms: [{ form: 'Lena' }], proper: true },
    { itemId: 'n010', type: 'noun', lemma: 'der Morgen', zh: '早上', forms: [{ form: 'Morgen' }] },
    { itemId: 'v040', type: 'verb', lemma: 'kaufen', zh: '買', forms: [{ form: 'kaufe', info: 'ich' }] },
    { itemId: 'v041', type: 'verb', lemma: 'meinen', zh: '認為', forms: [{ form: 'meine', info: 'ich' }] },
    split('v050', 'einkaufen', 'kaufe', 'ein'),
    split('v051', 'einsteigen', 'steige', 'ein'),
    split('v052', 'umsteigen', 'steige', 'um'),
    split('v053', 'aufräumen', 'räume', 'auf'),
    split('v054', 'aussteigen', 'steige', 'aus'),
    split('v055', 'mitbringen', 'bringe', 'mit'),
    split('v056', 'aufstehen', 'stehe', 'auf'),
    {
      itemId: 'v057',
      type: 'verb',
      lemma: 'aufstehen（du）',
      zh: '起床',
      forms: [
        { form: 'stehst', requires: 'auf', half: 'head', joiners: JOINERS, info: 'du' },
        { form: 'auf', requires: 'stehst', half: 'tail', joiners: JOINERS, info: 'du' },
      ],
    },
    { itemId: 'v060', type: 'verb', lemma: 'sein', zh: '是', forms: [{ form: 'sein', info: '原形' }] },
    // 所有格：後面通常還接著名詞（leads）。放在動詞 sein 後面，才看得出是 leads 在排順序，不是詞條的先後。
    { itemId: 'wd20', type: 'word', lemma: 'kein', zh: '沒有', forms: [{ form: 'keine', leads: true, joiners: JOINERS }] },
  ];
  // 所有格的 sein 排在最前面（字表在前），所以沒有 leads 的話它永遠先列。
  const withPossessive: LexEntry[] = [{ itemId: 'wd21', type: 'word', lemma: 'sein', zh: '他的', forms: [{ form: 'sein', leads: true, joiners: JOINERS }] }, ...entries];
  const possessiveIdx = buildGlossIndex(withPossessive);
  const idx = buildGlossIndex(entries);
  /** 這一行裡第 n 個（從 0 算）寫成 word 的字查到什麼。 */
  const at = (line: string, word: string, nth = 0): string[] => {
    const tokens = tokenizeLine(line);
    const places = tokens.flatMap((t, i) => (t.word && t.text === word ? [i] : []));
    return lookupAt(idx, tokens, places[nth] as number).map((h) => h.itemId);
  };

  it('不是字的位置（標點、空白、超出範圍）什麼都沒有', () => {
    const tokens = tokenizeLine('Ich kaufe ein.');
    expect(lookupAt(idx, tokens, 1)).toEqual([]);
    expect(lookupAt(idx, tokens, 99)).toEqual([]);
    expect(lookupAt(idx, [], 0)).toEqual([]);
  });

  it('拆開的前綴要在子句的最後：後面是標點、行尾才算', () => {
    expect(at('Am Samstag kaufe ich im Supermarkt ein.', 'ein')).toEqual(['v050', 'wd01']);
    expect(at('Am Samstag kaufe ich im Supermarkt ein.', 'kaufe')).toEqual(['v050', 'v040']);
    expect(at('Ich kaufe ein', 'ein')).toEqual(['v050', 'wd01']);
  });

  it('後面還接著別的字的 ein 是冠詞，不是前綴；動詞也就不是 einkaufen', () => {
    const line = 'Für Lena kaufe ich noch ein Geschenk: eine Flasche Wein.';
    expect(at(line, 'ein')).toEqual(['wd01']);
    expect(at(line, 'kaufe')).toEqual(['v040']);
  });

  it('前綴後面接連接詞也算子句的最後：räume … auf und kaufe … ein', () => {
    const line = 'Dann räume ich auf und kaufe im Supermarkt ein.';
    expect(at(line, 'auf')).toEqual(['v053', 'wd03']);
    expect(at(line, 'räume')).toEqual(['v053']);
    expect(at(line, 'ein')).toEqual(['v050', 'wd01']);
    // 「auf den Tisch」的 auf 後面是別的字，就只是介詞。
    expect(at('Ich räume das Buch auf den Tisch.', 'auf')).toEqual(['wd03']);
  });

  it('另一半要在對的那一邊：句首的 Um 在動詞前面，不是 umsteigen 的前綴', () => {
    const line = 'Um acht kommt der Bus und ich steige ein.';
    expect(at(line, 'Um')).toEqual(['wd02']);
    expect(at(line, 'steige')).toEqual(['v051']);
    expect(at(line, 'ein')).toEqual(['v051', 'wd01']);
    // 真的是 umsteigen 的時候。
    expect(at('Am Bahnhof steige ich in den Bus um.', 'um')).toEqual(['v052', 'wd02']);
    expect(at('Am Bahnhof steige ich in den Bus um.', 'steige')).toEqual(['v052']);
  });

  it('標點緊跟在前綴後面就算子句的最後，不一定要在行尾', () => {
    expect(at('Ich kaufe ein, dann gehe ich.', 'ein')).toEqual(['v050', 'wd01']);
    expect(at('Ich kaufe ein – wie immer.', 'ein')).toEqual(['v050', 'wd01']);
    expect(at('„Ich kaufe ein“, sagt Lena.', 'ein')).toEqual(['v050', 'wd01']);
  });

  it('隔一個空白才出現的左引號、左括號不算子句的最後', () => {
    expect(at('Ich kaufe ein „Geschenk“.', 'ein')).toEqual(['wd01']);
    expect(at('Ich kaufe ein „Geschenk“.', 'kaufe')).toEqual(['v040']);
    expect(at('Ich kaufe ein (kleines) Geschenk.', 'ein')).toEqual(['wd01']);
  });

  it('兩半要在同一句：一行有兩句時，前綴不會配到另一句的動詞', () => {
    const line = 'Ich stehe um sieben auf. Wann stehst du auf?';
    const info = (word: string, nth = 0) => {
      const tokens = tokenizeLine(line);
      const places = tokens.flatMap((t, i) => (t.word && t.text === word ? [i] : []));
      return lookupAt(idx, tokens, places[nth] as number).map((h) => `${h.itemId}:${h.info ?? ''}`);
    };
    expect(info('auf', 0)).toEqual(['v056:ich', 'wd03:']);
    // 第二個 auf 配的是 stehst（du），不是第一句的 stehe（ich）。
    expect(info('auf', 1)).toEqual(['v057:du', 'wd03:']);
    expect(info('stehe')).toEqual(['v056:ich']);
    expect(info('stehst')).toEqual(['v057:du']);
    // 第一句的 ein 是冠詞；第二句才是 einkaufen。
    expect(at('Ich kaufe ein Brot. Kaufe ich auch ein?', 'kaufe')).toEqual(['v040']);
    expect(at('Ich kaufe ein Brot. Kaufe ich auch ein?', 'Kaufe')).toEqual(['v050', 'v040']);
  });

  it('一個動詞只配一個前綴：同一句裡它後面最近的那個', () => {
    const line = 'Ich steige aus und steige dann ein.';
    expect(at(line, 'steige', 0)).toEqual(['v054']);
    expect(at(line, 'steige', 1)).toEqual(['v051']);
    expect(at(line, 'aus')).toEqual(['v054']);
    expect(at(line, 'ein')).toEqual(['v051', 'wd01']);
    // 反過來排也一樣：第二個 steige 後面只有 aus。
    expect(at('Ich steige ein und steige aus.', 'steige', 1)).toEqual(['v054']);
    expect(at('Ich steige ein und steige aus.', 'steige', 0)).toEqual(['v051']);
  });

  it('前綴要在動詞後面：在動詞前面的同一個字不是它的前綴', () => {
    // mit 在子句的最後（後面是 oder），但 bringe 在它後面，所以不是 mitbringen。
    const line = 'Kommst du mit oder bringe ich Brot?';
    expect(at(line, 'mit')).toEqual([]);
    expect(at(line, 'bringe')).toEqual([]);
    expect(at('Ich bringe Brot mit.', 'mit')).toEqual(['v055']);
  });

  it('比較的 als 也可以接在前綴後面（語言包把它列進 joiners）', () => {
    expect(at('Ich stehe früher auf als du.', 'stehe')).toEqual(['v056']);
    expect(at('Ich stehe früher auf als du.', 'auf')).toEqual(['v056', 'wd03']);
    // 沒列進 joiners 的字就不行：動詞查不到，前綴只是介詞。
    expect(at('Ich stehe früher auf wenn du.', 'stehe')).toEqual([]);
  });

  it('後面通常還接著別的字的字形（leads）落在子句最後時，排到其他意思後面；只影響順序', () => {
    const look = (line: string, word: string) => {
      const tokens = tokenizeLine(line);
      return lookupAt(possessiveIdx, tokens, tokens.findIndex((t) => t.word && t.text === word)).map((h) => h.itemId);
    };
    expect(look('Was darf es sein?', 'sein')).toEqual(['v060', 'wd21']);
    expect(look('Das ist sein Bruder.', 'sein')).toEqual(['wd21', 'v060']);
    // 只有它一個意思時照樣查得到（Nein, ich habe keine.）。
    expect(at('Nein, ich habe keine.', 'keine')).toEqual(['wd20']);
  });

  it('同一行裡同一個字出現兩次，各看各的位置', () => {
    const line = 'Ich kaufe ein Brot und kaufe dann ein.';
    expect(at(line, 'ein', 0)).toEqual(['wd01']);
    expect(at(line, 'ein', 1)).toEqual(['v050', 'wd01']);
  });

  it('小寫的 morgen 是副詞，不是 der Morgen；句中大寫的 Morgen 先列名詞', () => {
    expect(at('Sie hat morgen Geburtstag.', 'morgen')).toEqual(['wd04']);
    expect(at('Guten Morgen!', 'Morgen')).toEqual(['n010', 'wd04']);
    expect(at('Am Morgen lese ich.', 'Morgen')).toEqual(['n010', 'wd04']);
  });

  it('句首的大寫看不出詞類：照詞條的順序（字表在前）', () => {
    expect(at('Morgen habe ich frei.', 'Morgen')).toEqual(['wd04', 'n010']);
    // 冒號後面也算句首。
    expect(at('So, bitte: Sie haben recht.', 'Sie')).toEqual(['wd06', 'wd07']);
  });

  it('Sie 和 sie：句中大寫是「您」排前面；小寫只會是 sie', () => {
    expect(at('Was möchten Sie trinken?', 'Sie')).toEqual(['wd07', 'wd06']);
    expect(at('Ich kaufe sie im Internet.', 'sie')).toEqual(['wd06']);
  });

  it('同一個字形字表和題庫都有（meine）：兩個都列，字表的在前', () => {
    expect(at('Ich lese meine E-Mails.', 'meine')).toEqual(['wd05', 'v041']);
  });

  it('人名、地名帶著 proper', () => {
    const tokens = tokenizeLine('Hallo Lena!');
    expect(lookupAt(idx, tokens, 2)).toEqual([{ itemId: 'wd08', type: 'word', lemma: 'Lena', zh: '人名', proper: true }]);
  });

  it('lookupWord 查的是這個字第一次出現的地方，先找寫法完全一樣的', () => {
    expect(lookupWord(idx, 'Morgen', 'Bis morgen! Guten Morgen!').map((h) => h.itemId)).toEqual(['n010', 'wd04']);
    expect(lookupWord(idx, 'morgen', 'Bis morgen! Guten Morgen!').map((h) => h.itemId)).toEqual(['wd04']);
    expect(lookupWord(idx, 'nichtda', 'Bis morgen!')).toEqual([]);
  });
});
