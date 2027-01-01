import { describe, expect, it } from 'vitest';
import { VALIDATORS } from '../schema';
import { FR_TEXT_MAX_WORDS, frSayProblems, frTypography, hostOf, validateFr } from './schema';

// 法文語言包的內容檢查。內容是編的小份假資料；repo 裡真正的 content/fr 由 scripts/lib/scripts.test.ts 驗。

const N = '\u00a0';

function word(n: number, text: string, zh: string, extra: Record<string, unknown> = {}) {
  return { id: `wd${String(n).padStart(3, '0')}`, type: 'word', text, zh, pos: 'part', order: n, addedOn: '2027-01-01', rev: 1, ...extra };
}

function files(): Record<string, unknown> {
  return {
    pack: {
      schemaVersion: 1,
      lang: 'fr',
      name: '法文',
      themes: [],
      tags: {},
      labels: {},
      core: { limit: 60, ids: ['ph001', 'ph002'] },
      review: { size: 12, newPerRound: 2 },
      out: { title: '重看正在追的那一部。', hosts: ['www.youtube.com'] },
    },
    phrases: [
      { id: 'ph001', type: 'phrase', text: `Ça va${N}?`, zh: '你好嗎？', from: 'tx001', order: 1, addedOn: '2027-01-01', rev: 1 },
      { id: 'ph002', type: 'phrase', text: 'Je sais pas.', zh: '我不知道。', spoken: '完整的寫法是 Je ne sais pas。', order: 2, addedOn: '2027-01-01', rev: 1 },
    ],
    texts: [
      {
        id: 'tx001',
        type: 'text',
        title: '打招呼',
        kind: 'dialogue',
        level: 1,
        intro: [
          { text: 'Léa dit bonjour.', zh: 'Léa 打招呼。' },
          { text: 'Hugo dit bonjour.', zh: 'Hugo 打招呼。' },
          { text: "C'est tout.", zh: '就這樣。' },
        ],
        lines: [
          { text: `Bonjour${N}! Ça va${N}?`, zh: '你好！你好嗎？', speaker: 'A' },
          { text: "Ça va. J'ai un café.", zh: '還好。我有一杯咖啡。', speaker: 'B', spoken: "j'ai 講快時黏在一起。" },
        ],
        out: { title: '一支短片', url: 'https://www.youtube.com/watch?v=abc' },
        order: 1,
        addedOn: '2027-01-01',
        rev: 1,
      },
    ],
    words: [
      word(1, 'bonjour', '你好'),
      word(2, 'ça', '這個'),
      word(3, 'aller', '去', { pos: 'verb', forms: ['va'] }),
      word(4, 'je', '我', { pos: 'pron' }),
      word(5, 'avoir', '有', { pos: 'verb', forms: ['ai'] }),
      word(6, 'un', '一個', { pos: 'art' }),
      word(7, 'café', '咖啡', { pos: 'noun', lemma: 'le café' }),
      word(8, 'dire', '說', { pos: 'verb', forms: ['dit'] }),
      word(9, "c'est", '這是'),
      word(10, 'tout', '全部', { pos: 'art' }),
      word(11, 'Léa', '人名', { pos: 'name' }),
      word(12, 'Hugo', '人名', { pos: 'name' }),
    ],
  };
}

type Files = ReturnType<typeof files>;
const first = <T,>(list: unknown): T => (list as T[])[0] as T;
const messages = (f: Files) => validateFr(f).issues.map((i) => `${i.file}${i.id ? ` ${i.id}` : ''}${i.path ? ` ${i.path}` : ''}：${i.message}`);
/** 改一下再驗。 */
function broken(change: (f: Files) => void): string[] {
  const f = files();
  change(f);
  return messages(f);
}

describe('法文內容的檢查', () => {
  it('好的內容沒有問題；登記在驗證器的表上', () => {
    expect(messages(files())).toEqual([]);
    expect(validateFr(files()).content?.phrases).toHaveLength(2);
    expect(VALIDATORS.fr?.(files())).toEqual([]);
  });

  it('少了檔、多了不認得的檔', () => {
    expect(broken((f) => delete f.words)).toContain('words.json：少了這個檔');
    expect(broken((f) => void (f.nouns = []))).toContain('nouns.json：法文語言包沒有這個檔；檔名打錯了？');
  });

  it('id 的前綴、重複的 id 和 order', () => {
    expect(broken((f) => void (first<{ id: string }>(f.phrases).id = 's001')).join('\n')).toMatch(/phrases\.json s001：這個檔的 id 前綴要是 ph/);
    expect(broken((f) => void ((f.words as { order: number }[])[1]!.order = 1)).join('\n')).toMatch(/words\.json wd002 order：order 和 wd001 重複/);
  });

  it('pack.json：語言要是 fr；核心名單只能列小句子，不重複，不超過上限', () => {
    expect(broken((f) => void ((f.pack as { lang: string }).lang = 'de'))).toContain('pack.json lang：這是法文語言包，lang 要是 fr');
    expect(broken((f) => void ((f.pack as { core: { ids: string[] } }).core.ids = ['ph001', 'ph002', 'tx001'])).join('\n')).toMatch(/tx001 是 texts\.json 的項目，沒有練習會出它/);
    expect(broken((f) => void ((f.pack as { core: { ids: string[] } }).core.ids = ['ph001', 'ph002', 'ph001'])).join('\n')).toMatch(/ph001 重複/);
    expect(broken((f) => void ((f.pack as { core: { limit: number } }).core.limit = 1)).join('\n')).toMatch(/核心集有 2 題，超過上限 1/);
    expect(broken((f) => void ((f.pack as { review: { newPerRound: number } }).review.newPerRound = 13)).join('\n')).toMatch(/一輪的新題數不能比一輪的題數多/);
  });

  it('複習的題數：一輪至少帶一題新的，不然新的小句子永遠不會進來', () => {
    const setNew = (n: number) => (f: Files) => void ((f.pack as { review: { newPerRound: number } }).review.newPerRound = n);
    expect(broken(setNew(0)).join('\n')).toMatch(/pack\.json review\.newPerRound：一輪至少要帶一題新的/);
    expect(broken(setNew(1))).toEqual([]);
    expect(broken(setNew(13)).join('\n')).toMatch(/一輪的新題數不能比一輪的題數多/);
  });

  it('小句子：沒有字的、和別的句子重複的都擋', () => {
    expect(broken((f) => void (first<{ text: string }>(f.phrases).text = '…')).join('\n')).toMatch(/phrases\.json ph001 text：這一句裡沒有字/);
    // 只差大小寫和標點也算重複。
    expect(broken((f) => void ((f.phrases as { text: string }[])[1]!.text = `ça va${N}!`)).join('\n')).toMatch(/phrases\.json ph002 text：這一句和 ph001 重複/);
  });

  it('小句子：每一個都要在核心名單上，不然今天的複習不會帶它進來', () => {
    expect(broken((f) => void ((f.pack as { core: { ids: string[] } }).core.ids = ['ph001'])).join('\n')).toMatch(/phrases\.json ph002：pack\.json 的 core\.ids 沒有列這一個/);
  });

  it('小句子：太長的擋下來；from 要是內容裡的文章', () => {
    expect(broken((f) => void (first<{ text: string }>(f.phrases).text = 'un deux trois quatre cinq six sept huit neuf')).join('\n')).toMatch(/這一句有 9 個字，上限是 8/);
    expect(broken((f) => void (first<{ from: string }>(f.phrases).from = 'tx999')).join('\n')).toMatch(/tx999 不在 texts\.json 裡/);
  });

  it('字表：同一個字只收一次；forms 不重複', () => {
    expect(broken((f) => (f.words as unknown[]).push(word(13, 'bonjour', '你好'))).join('\n')).toMatch(/「bonjour」和 wd001 重複/);
    expect(broken((f) => void ((f.words as { forms?: string[] }[])[2]!.forms = ['va', 'va'])).join('\n')).toMatch(/forms 不要重複/);
  });

  it('對話：超過上限的字數擋下來', () => {
    const long = Array.from({ length: FR_TEXT_MAX_WORDS + 1 }, () => 'bonjour').join(' ');
    expect(broken((f) => void (first<{ lines: { text: string }[] }>(f.texts).lines[0]!.text = `${long}.`)).join('\n')).toMatch(new RegExp(`這一段有 ${FR_TEXT_MAX_WORDS + 1 + 5} 個字，上限是 ${FR_TEXT_MAX_WORDS}`));
  });

  it('大意：一定要有，三到五句', () => {
    expect(broken((f) => delete first<{ intro?: unknown }>(f.texts).intro).join('\n')).toMatch(/texts\.json tx001 intro：大意要有 3 到 5 句/);
    expect(broken((f) => void first<{ intro: unknown[] }>(f.texts).intro.pop()).join('\n')).toMatch(/大意要有 3 到 5 句/);
    const six = Array.from({ length: 6 }, () => ({ text: 'Léa dit bonjour.', zh: 'Léa 打招呼。' }));
    expect(broken((f) => void (first<{ intro: unknown[] }>(f.texts).intro = six)).join('\n')).toMatch(/texts\.json tx001 intro/);
  });

  it('字表對不到的字：那一行要有備註（大意也一樣）；有備註就可以', () => {
    const change = (note?: string) => (f: Files) => {
      first<{ lines: Record<string, string>[] }>(f.texts).lines[1] = { text: "Ça va. J'ai un croissant.", zh: '還好。我有一個可頌。', speaker: 'B', ...(note ? { note } : {}) };
    };
    expect(broken(change()).join('\n')).toMatch(/lines\.1\.note：這一行有字表對不到的字（croissant）卻沒有備註/);
    expect(broken(change('croissant＝可頌。'))).toEqual([]);
    expect(broken((f) => void (first<{ intro: { text: string; zh: string }[] }>(f.texts).intro[0] = { text: 'Léa dit merci.', zh: 'Léa 說謝謝。' })).join('\n')).toMatch(/intro\.0\.note：這一行有字表對不到的字（merci）/);
  });

  it('縮寫拆開查：每一段都在字表裡就不是新字；有一段不在才是', () => {
    // 好的內容裡的 J'ai 是 je 和 avoir，沒有被當成新字。
    expect(messages(files())).toEqual([]);
    expect(broken((f) => void (first<{ lines: Record<string, string>[] }>(f.texts).lines[1] = { text: "Ça va. J'aime un café.", zh: '還好。我喜歡咖啡。', speaker: 'B' })).join('\n')).toMatch(/字表對不到的字（J'aime）/);
  });

  it('字表對不到的字超過 5 個：列出是哪幾個', () => {
    const result = broken((f) => void (first<{ lines: Record<string, string>[] }>(f.texts).lines[1] = { text: 'Alpha bravo charlie delta écho foxtrot.', zh: '（測試）', speaker: 'B', note: '測試。' }));
    expect(result.join('\n')).toMatch(/字表對不到的字有 6 個（Alpha、bravo、charlie、delta、écho、foxtrot），上限是 5/);
  });

  it('對話至少兩個說話者', () => {
    expect(broken((f) => void (first<{ lines: { speaker?: string }[] }>(f.texts).lines[1]!.speaker = 'A')).join('\n')).toMatch(/對話（dialogue）至少要有兩個說話者/);
  });

  it('標點：? ! ; : 前面要是不換行的空白；撇號用直的', () => {
    expect(frTypography(`Ça va${N}? Oui${N}!`)).toEqual([]);
    expect(frTypography('Ça va\u202f?')).toEqual([]);
    expect(frTypography('Ça va ?')).toEqual(['「?」前面要有一個不換行的空白']);
    expect(frTypography('Ça va?')).toEqual(['「?」前面要有一個不換行的空白']);
    expect(frTypography(`Quoi${N}?!`)).toEqual([]);
    expect(frTypography('La gare : ici.')).toEqual(['「:」前面要有一個不換行的空白']);
    expect(frTypography(`La gare${N}: ici, à 10:30.`)).toEqual([]);
    expect(frTypography('J’ai faim.')).toEqual(["撇號用直的（'），不要用彎的（’）"]);
    expect(broken((f) => void (first<{ lines: { text: string }[] }>(f.texts).lines[0]!.text = 'Bonjour ! Ça va ?')).join('\n')).toMatch(/lines\.0\.text：「!」前面要有一個不換行的空白/);
    expect(broken((f) => void (first<{ text: string }>(f.phrases).text = 'Ça va ?')).join('\n')).toMatch(/phrases\.json ph001 text：「\?」前面要有一個不換行的空白/);
  });

  it('另外寫的念法（say）：只換一兩個字；和原文一樣、差太多、標點不對的都擋', () => {
    // 語音把句尾的 plus 念成「還有更多」：只把那個字換個拼法。
    expect(frSayProblems('Ah non, désolé, y en a plus.', 'Ah non, désolé, y en a plu.')).toEqual([]);
    // 一個縮寫念成兩個字也可以。
    expect(frSayProblems('À 19 h, ça te va ?', 'À dix-neuf heures, ça te va ?')).toEqual([]);
    // 只差標點（多一個逗號讓語音停一下）不擋。
    expect(frSayProblems('Bon on y va.', 'Bon, on y va.')).toEqual([]);
    expect(frSayProblems('Y en a plus.', 'Y en a plus.')).toEqual(['say 和 text 一樣，不用寫']);
    // 原文改過、念法還是舊的那一句。
    expect(frSayProblems('Je prends un café crème.', 'Ah non, désolé, y en a plu.').join('\n')).toMatch(/say 和 text 差太多：text 的「je、prends、un、café、crème」不在 say 裡/);
    expect(frSayProblems('Oui.', 'Oui, bien sûr, avec plaisir, merci beaucoup.').join('\n')).toMatch(/say 多了「bien、sûr、avec、plaisir、merci、beaucoup」/);
    // 短句：換上的字要是原本那個字換個拼法，不是另一個字；也不能多出別的字。
    expect(frSayProblems('Y en a plus.', 'Y en a plu.')).toEqual([]);
    expect(frSayProblems('Mon chef était pas content.', 'Mon chef était pas contant.')).toEqual([]);
    expect(frSayProblems('Ça roule.', 'Ça marche.').join('\n')).toMatch(/text 的「roule」不在 say 裡，say 多了「marche」/);
    expect(frSayProblems('Oui.', 'Non merci beaucoup.')).toHaveLength(1);
    expect(frSayProblems('Ça marche.', 'Ça va bien merci.')).toHaveLength(1);
    expect(frSayProblems('Bon.', 'Bon alors.')).toHaveLength(1);
    // 拼出來的數字可以寫成阿拉伯數字（語音把 dix-neuf 念成 disse-neuf，寫成 19 就對）。
    expect(frSayProblems('On va boire un verre ? Vers dix-neuf heures ?', 'On va boire un verre ? Vers 19 heures ?')).toEqual([]);
    expect(frSayProblems("Dix-neuf heures, c'est un peu tôt. Je finis à dix-neuf heures trente.", "19 heures, c'est un peu tôt. Je finis à 19 heures trente.")).toEqual([]);
    // 數字也不能拿來換掉一整句。
    expect(frSayProblems('Ça fait combien ?', '19 20 21')).toHaveLength(1);
    // est-ce 換個拼法。
    expect(frSayProblems("Est-ce qu'il y a un bus ?", "Esse qu'il y a un bus ?")).toEqual([]);

    type Sayable = { text: string; say?: string };
    const line = (f: Files) => first<{ lines: Sayable[] }>(f.texts).lines[1]!;
    const intro = (f: Files) => first<{ intro: Sayable[] }>(f.texts).intro[0]!;
    // 寫得對的：對話的行、大意的行、小句子都收。
    expect(broken((f) => void (line(f).say = "Ça va. J'ai un cafè."))).toEqual([]);
    expect(broken((f) => void (intro(f).say = 'Léa dit bonjoure.'))).toEqual([]);
    expect(broken((f) => void (first<Sayable>(f.phrases).say = `Sa va${N}?`))).toEqual([]);
    // 寫得不對的。
    expect(broken((f) => void (line(f).say = line(f).text)).join('\n')).toMatch(/texts\.json tx001 lines\.1\.say：say 和 text 一樣/);
    expect(broken((f) => void (line(f).say = 'Bonjour tout le monde, on y va maintenant.')).join('\n')).toMatch(/lines\.1\.say：say 和 text 差太多/);
    expect(broken((f) => void (intro(f).say = 'Léa dit bonjoure ?')).join('\n')).toMatch(/intro\.0\.say：「\?」前面要有一個不換行的空白/);
    expect(broken((f) => void (first<Sayable>(f.phrases).say = 'Bonjour tout le monde.')).join('\n')).toMatch(/phrases\.json ph001 say：say 和 text 差太多/);
  });

  it('去看的連結：只收 https，而且主機要列在 pack.json 的 out.hosts', () => {
    expect(hostOf('https://www.YouTube.com/watch?v=abc')).toBe('www.youtube.com');
    expect(hostOf('https://example.com')).toBe('example.com');
    expect(hostOf('https://user:pw@example.com/x')).toBeUndefined();
    expect(hostOf('http://example.com')).toBeUndefined();
    const setUrl = (url: string) => (f: Files) => void (first<{ out: { url: string } }>(f.texts).out.url = url);
    expect(broken(setUrl('https://example.com/video')).join('\n')).toMatch(/out\.url：example\.com 不在 pack\.json 的 out\.hosts 裡/);
    expect(broken(setUrl('http://www.youtube.com/watch?v=abc')).join('\n')).toMatch(/out\.url：連結要以 https:\/\/ 開頭/);
    expect(broken(setUrl('javascript:alert(1)')).join('\n')).toMatch(/out\.url/);
    // 沒有連結也可以：畫面只顯示說明。
    expect(broken((f) => delete (first<{ out: { url?: string } }>(f.texts).out as { url?: string }).url)).toEqual([]);
    // pack.json 沒有列任何主機：有連結就擋。
    expect(broken((f) => delete (f.pack as { out: { hosts?: string[] } }).out.hosts).join('\n')).toMatch(/www\.youtube\.com 不在 pack\.json 的 out\.hosts 裡/);
  });

  it('去看的那一步可以關掉站自己那一行提示（影片沒有字幕時）：寫 "hint": false，而且要自己寫怎麼看', () => {
    type Out = { out: { title: string; url?: string; how?: string; hint?: unknown } };
    // 原本的假資料沒有寫 how：只關掉提示的話，畫面上就沒有任何一句怎麼看。
    expect(broken((f) => void (first<Out>(f.texts).out.hint = false)).join('\n')).toMatch(/out\.how：寫了 "hint": false，站的那一行提示不會顯示，所以要自己寫 how/);
    expect(
      broken((f) => {
        const out = first<Out>(f.texts).out;
        out.hint = false;
        out.how = '這一支沒有字幕，看畫面就好。';
      }),
    ).toEqual([]);
    // 只收 false：要顯示就不要寫這一欄。
    expect(broken((f) => void (first<Out>(f.texts).out.hint = true)).join('\n')).toMatch(/out\.hint/);
    expect(broken((f) => void (first<Out>(f.texts).out.hint = 'no')).join('\n')).toMatch(/out\.hint/);
  });

  it('多寫了 schema 沒有的欄位會被擋（通常是打錯欄位名）', () => {
    expect(broken((f) => void ((first<Record<string, unknown>>(f.phrases)).spokn = 'x')).length).toBeGreaterThan(0);
  });
});
