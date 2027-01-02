import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import type { TextItem, Word } from '../../src/content/schema/shared';
import { countWords, unmatchedWords } from '../../src/core/coverage';
import { addDays } from '../../src/core/day';
import { buildGlossIndex, lookupAt, tokenizeLine } from '../../src/core/gloss';
import { addSeen, pickToday, type TextLike, type TextLog } from '../../src/core/reading';
import type { ItemBase } from '../../src/core/types';
import { deLexicon } from '../../src/packs/de/lexicon.logic';
import { readPackDir } from './content-fs';

// repo 裡真正的 content/de 的文章：除了 validate:content 擋的那些，再看原創短文的規格（docs/CONTENT.md「原創短文」）
// 和開新的一篇的順序（docs/ARCHITECTURE.md 第 24 節）。規格寫的是「80 到 120 個字」這種範圍，程式只擋上限。

const { files } = readPackDir(resolve('content/de'));
const texts = (files.texts ?? []) as TextItem[];
const lex: Record<string, readonly ItemBase[]> = {
  noun: (files.nouns ?? []) as ItemBase[],
  verb: (files.verbs ?? []) as ItemBase[],
  word: (files.words ?? []) as unknown as ItemBase[],
};
const index = buildGlossIndex(deLexicon((type) => lex[type] ?? []));
const byId = new Map(texts.map((t) => [t.id, t]));

/** 自己寫的短文：tx018 起。tx016、tx017 是從句子庫組的，不照這份規格。 */
const originals = texts.filter((t) => t.id >= 'tx018');
/** 停課的時候補 A1 後半的那八篇（過去式、命令式、比較）。 */
const A1_LATE = ['tx028', 'tx029', 'tx030', 'tx031', 'tx032', 'tx033', 'tx034', 'tx035'];
/** 在它們之前就有的十二篇。 */
const EARLIER = ['tx016', 'tx017', 'tx018', 'tx019', 'tx020', 'tx021', 'tx022', 'tx023', 'tx024', 'tx025', 'tx026', 'tx027'];

/** 這一行的第一個 word，點下去列的第一筆是哪個原形。 */
function firstGloss(id: string, lineNo: number, word: string): string | undefined {
  const line = byId.get(id)?.lines[lineNo - 1];
  if (!line) throw new Error(`${id} 沒有第 ${lineNo} 行`);
  const tokens = tokenizeLine(line.text);
  const at = tokens.findIndex((t) => t.word && t.text === word);
  if (at < 0) throw new Error(`${id} 第 ${lineNo} 行沒有 ${word}`);
  return lookupAt(index, tokens, at)[0]?.lemma;
}

describe('content/de：原創短文的規格', () => {
  it('每篇 80 到 120 個字，新字最多 5 個', () => {
    expect(originals).toHaveLength(18);
    for (const t of originals) {
      const count = countWords(t.lines);
      expect(count, t.id).toBeGreaterThanOrEqual(80);
      expect(count, t.id).toBeLessThanOrEqual(120);
      expect(unmatchedWords(index, t.lines).length, t.id).toBeLessThanOrEqual(5);
    }
  });

  it('新字出現的每一行，備註裡都寫到那個字（只有備註、沒講到它，點了還是不知道意思）', () => {
    for (const t of originals) {
      t.lines.forEach((line, i) => {
        for (const word of unmatchedWords(index, [line])) {
          expect((line.note ?? '').toLowerCase(), `${t.id} 第 ${i + 1} 行的 ${word}`).toContain(word.toLowerCase());
        }
      });
    }
  });

  it('備註和「說一句」的提示不寫「第幾行」：畫面上不顯示行號，要寫成「這一句」「下一句」', () => {
    for (const t of texts) {
      for (const line of t.lines) expect(line.note ?? '', `${t.id}：${line.text}`).not.toMatch(/第\s*\d+\s*行/);
      expect(t.say?.hint ?? '', t.id).not.toMatch(/第\s*\d+\s*行/);
    }
  });

  it('補 A1 後半的八篇：對話和短文各四篇，兩個主題一組；前四篇第一級，後四篇第二級', () => {
    const eight = A1_LATE.map((id) => byId.get(id) as TextItem);
    expect(eight.map((t) => t.kind)).toEqual(['dialogue', 'prose', 'dialogue', 'prose', 'dialogue', 'prose', 'dialogue', 'prose']);
    expect(eight.map((t) => t.level)).toEqual([1, 1, 1, 1, 2, 2, 2, 2]);
    for (const t of eight) {
      const speakers = [...new Set(t.lines.map((line) => line.speaker))];
      if (t.kind === 'dialogue') expect(speakers.sort(), t.id).toEqual(['A', 'B']);
      else expect(speakers, t.id).toEqual([undefined]);
    }
  });
});

describe('content/de：用「我」寫的短文', () => {
  it('「新的工作」第一句交代是誰在講：講工作的事，要看得出是故事裡的人', () => {
    // 使用者選的（docs/ARCHITECTURE.md 第 14 節第 46 點）。公開的內容裡，「我」都是故事裡的人物：
    // 用「我」寫、講工作這類事的短文，開頭一句說是誰。「說一句」用的還是比公司大小的那一句。
    const t = byId.get('tx035') as TextItem;
    expect(t.lines[0]?.text).toBe('Ich bin Tom.');
    expect(t.lines[(t.say?.line ?? 0) - 1]?.text).toBe('Die neue Firma ist kleiner als die alte, aber das Büro ist schöner.');
  });

  it('Mia 是「自我介紹」那一篇的「我」：別的文章不拿這個名字當別人', () => {
    // 用「我」寫、沒說是誰的文章，讀的人會當成和「自我介紹」是同一個人。Mia 在別的文章裡變成敘事者的朋友，兩篇就對不起來。
    const withMia = texts.filter((t) => t.lines.some((line) => /\bMia\b/.test(`${line.text} ${line.zh} ${line.note ?? ''}`))).map((t) => t.id);
    expect(withMia).toEqual(['tx016']);
    expect(byId.get('tx016')?.lines[0]?.text).toBe('Ich bin Mia.');
  });
});

describe('content/de：開新的一篇的順序', () => {
  it('order 不重複；texts.json 照 order 排（重跑 texts:de 會照 order 排，檔案的順序要和它一樣才不會被動到）', () => {
    const orders = texts.map((t) => t.order);
    expect(new Set(orders).size).toBe(orders.length);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
  });

  it('補 A1 後半的八篇排在其他公開短文的前面，彼此照編號', () => {
    // 使用者選的（docs/ARCHITECTURE.md 第 24 節）：課堂停的時候，站自己接著開這八篇，不用誰記得去做什麼。
    // 它們後來才寫，照寫的先後接在最後面的話，要等前面十幾篇都開過才輪得到。
    expect(texts.map((t) => t.id)).toEqual([...A1_LATE, ...EARLIER]);
    expect(A1_LATE.map((id) => byId.get(id)?.order)).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
    // 原本十二篇的 order 沒有動（它們的讀聽紀錄照 id 記，順序只決定還沒開過的誰先開）。
    expect(EARLIER.map((id) => byId.get(id)?.order)).toEqual([16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27]);
    expect(texts.every((t) => t.listOnly !== true)).toBe(true);
  });

  /** 每天走一次今天的路（聽讀做完），回傳照順序開了哪幾篇新的。 */
  function openings(all: readonly TextLike[], lead: readonly string[], days: number, logs = new Map<string, TextLog>()): string[] {
    const opened: string[] = [];
    let day = '2030-01-01';
    for (let i = 0; i < days; i += 1) {
      const picked = pickToday(all, logs, day, lead);
      if (picked.before) logs.set(picked.before.id, addSeen(logs.get(picked.before.id) ?? { seen: [] }, { day, stage: 'retell' }));
      if (picked.main) {
        logs.set(picked.main.id, addSeen(logs.get(picked.main.id) ?? { seen: [] }, { day, stage: picked.main.stage }));
        if (picked.main.stage === 'first') opened.push(picked.main.id);
      }
      day = addDays(day, 1);
    }
    return opened;
  }

  it('今天的路：沒有課堂的對話可以開的時候，先開這八篇，八篇走完才是原本的十二篇', () => {
    // 一篇要兩天（第一次、只聽），所以 40 天剛好把 20 篇都開過一次。
    expect(openings(texts, [], 40)).toEqual([...A1_LATE, ...EARLIER]);
  });

  it('今天的路：課堂的對話（不公開那一包的 week）還是最先開，這八篇排在它後面', () => {
    const classTexts: TextLike[] = [
      { id: 'ptx901', order: 10001, listOnly: true },
      { id: 'ptx902', order: 10002, listOnly: true },
    ];
    expect(openings([...texts, ...classTexts], ['ptx902', 'ptx901'], 8)).toEqual(['ptx902', 'ptx901', 'tx028', 'tx029']);
  });

  it('今天的路：已經開過的舊短文不受影響，還沒開過的排到八篇後面', () => {
    // 裝置上原本的十二篇開過幾篇不知道（在使用者的手機裡）：開過的照樣輪到只聽和重述，沒開過的等八篇走完。
    const logs = new Map<string, TextLog>();
    for (const id of ['tx016', 'tx017', 'tx018']) {
      logs.set(id, { seen: [{ day: '2029-12-01', stage: 'first' }, { day: '2029-12-02', stage: 'again' }, { day: '2029-12-20', stage: 'retell' }] });
    }
    expect(openings(texts, [], 34, logs)).toEqual([...A1_LATE, ...EARLIER.slice(3)]);
  });
});

describe('content/de：點字註解，實際的句子', () => {
  it('拆開的可分動詞配到對的那個動詞；同一行另一句的動詞不會被句尾的前綴配走', () => {
    // tx033 原本寫成一句（… kommt meine Schwester und bringt Obst mit.）時，kommt 也會被配到句尾的 mit，
    // 顯示成 mitkommen（一起來）。拆成兩句之後各配各的。
    expect(firstGloss('tx033', 5, 'kommt')).toBe('kommen');
    expect(firstGloss('tx033', 5, 'bringt')).toBe('mitbringen');
    expect(firstGloss('tx033', 5, 'mit')).toBe('mitbringen');
    expect(firstGloss('tx030', 11, 'komme')).toBe('mitkommen');
    expect(firstGloss('tx030', 11, 'lade')).toBe('einladen');
    expect(firstGloss('tx032', 8, 'Steigen')).toBe('aussteigen');
    expect(firstGloss('tx035', 7, 'stehe')).toBe('aufstehen');
    expect(firstGloss('tx035', 7, 'komme')).toBe('kommen');
  });

  it('過去式的行：過去分詞查得到原形（題庫的動詞都有過去分詞）', () => {
    expect(firstGloss('tx028', 4, 'gefrühstückt')).toBe('frühstücken');
    expect(firstGloss('tx028', 4, 'eingekauft')).toBe('einkaufen');
    expect(firstGloss('tx030', 4, 'abgefahren')).toBe('abfahren');
    expect(firstGloss('tx031', 4, 'geschwommen')).toBe('schwimmen');
  });

  it('站不認得的字形只有規格允許的那幾個：每一個都有備註（對 du 的命令式短字、方向、erst、kalt、am besten）', () => {
    const fresh = A1_LATE.flatMap((id) => unmatchedWords(index, (byId.get(id) as TextItem).lines));
    expect(fresh).toEqual(['erst', 'kalt', 'geradeaus', 'links', 'rechts', 'Fuß', 'Mach', 'Kauf', 'Nimm', 'Iss', 'ruf', 'besten']);
  });

  it('字表補了這一批用到的意思：問句裡的 denn、建議裡的 doch、回答謝謝的 Gern', () => {
    const words = (files.words ?? []) as Word[];
    const zh = (text: string) => words.find((w) => w.text === text)?.zh ?? '';
    expect(zh('denn')).toContain('語氣詞');
    expect(zh('doch')).toContain('語氣詞');
    expect(zh('gern')).toContain('不客氣');
    expect(words.find((w) => w.text === 'Berlin')?.pos).toBe('name');
  });
});
