import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import type { Chunk, Phrase, TextItem } from '../../src/content/schema/shared';
import { countWords } from '../../src/core/coverage';
import { lineWords } from '../../src/core/gloss';
import { unmarked } from '../../src/core/mark';
import { pickToday, type TextLog } from '../../src/core/reading';
import { enSpeechPitfalls, lineHasChunk, validateEn } from '../../src/packs/en/schema';
import { readPackDir } from './content-fs';

// repo 裡真正的 content/en：除了 validate:content 擋的那些，再看這一批的規格
// （docs/CONTENT.md「英文」、docs/ARCHITECTURE.md 第 23 節）。
// 規格寫的是「一個單元四五個說法」「每個說法三個場合」這種範圍，程式只擋下限或上限，所以在這裡看整批的樣子。

const { files, issues } = readPackDir(resolve('content/en'));
const result = validateEn(files);
const texts = (files.texts ?? []) as TextItem[];
const chunks = (files.chunks ?? []) as Chunk[];
const phrases = (files.phrases ?? []) as Phrase[];
const pack = files.pack as {
  core: { ids: string[]; limit: number };
  review: { size: number; newPerRound: number; afterText?: true };
  labels: { sets: Record<string, string> };
  out?: { hosts?: string[] };
};

/** 會被念出來的每一句：在哪裡、畫面上的字、交給語音的字。 */
const spoken: { where: string; text: string; say: string | undefined }[] = [
  ...texts.flatMap((t) => t.lines.map((line, i) => ({ where: `${t.id} 第 ${i + 1} 行`, text: line.text, say: line.say }))),
  ...chunks.flatMap((c) =>
    c.uses.flatMap((use, i) => [
      { where: `${c.id} 第 ${i + 1} 個場合`, text: unmarked(use.text), say: use.say },
      ...(use.heard ? [{ where: `${c.id} 第 ${i + 1} 個場合對方那一句`, text: use.heard.text, say: use.heard.say }] : []),
    ]),
  ),
  ...phrases.map((p) => ({ where: p.id, text: p.text, say: p.say })),
];

describe('content/en：真正的內容', () => {
  it('讀得進來，而且過英文的檢查', () => {
    expect(issues).toEqual([]);
    expect(result.issues).toEqual([]);
  });

  it('一個單元一篇對話；檔案裡照 id 排，新的接在最後面；同一種類型的 order 是連著的號碼', () => {
    expect(texts.length).toBeGreaterThanOrEqual(12);
    expect(texts.every((t) => t.kind === 'dialogue')).toBe(true);
    const ids = texts.map((t) => Number(t.id.replace(/^tx/, '')));
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    for (const kind of Object.keys(pack.labels.sets)) {
      const list = texts.filter((t) => t.sets?.[0] === kind).map((t) => t.order).sort((a, b) => a - b);
      expect(list, kind).toEqual(list.map((_, i) => (list[0] as number) + i));
    }
  });

  // 第二批排在第一批還沒開始的單元前面（docs/ARCHITECTURE.md 第 14 節第 47 點、23.12）：
  // 今天的路照 order 開新的一篇，所以 order 和 id 的順序不一樣。
  it('今天的路開新單元的順序：第一批的第一個、第二批的六個、第一批其餘的', () => {
    const path = texts
      .filter((t) => t.sets?.[0] === 'teach')
      .sort((a, b) => a.order - b.order)
      .map((t) => t.id);
    expect(path).toEqual(['tx101', 'tx107', 'tx108', 'tx109', 'tx110', 'tx111', 'tx112', 'tx102', 'tx103', 'tx104', 'tx105', 'tx106']);
    expect(texts.every((t) => t.listOnly !== true)).toBe(true);
  });

  // 第二批上線時，使用者的手機上已經聽讀過第一批的第一個單元。
  // 開始過的那一篇照紀錄接著做，不看 order；之後開的新單元才是第二批的第一個。
  it('已經聽讀過 tx101 的人：先把它的第二次做完，下一個新單元是 tx107，不是 tx102', () => {
    const logs = new Map<string, TextLog>([['tx101', { seen: [{ day: '2026-11-02', stage: 'first' }] }]]);
    expect(pickToday(texts, logs, '2026-11-09').main).toMatchObject({ id: 'tx101', stage: 'again' });
    logs.set('tx101', { seen: [{ day: '2026-11-02', stage: 'first' }, { day: '2026-11-09', stage: 'again' }] });
    const next = pickToday(texts, logs, '2026-11-16');
    expect(next.main).toMatchObject({ id: 'tx107', stage: 'first' });
    // 同一天，tx101 到了該重述的時候，排在新的一篇前面先做。
    expect(next.before).toMatchObject({ id: 'tx101', stage: 'retell' });
  });

  it('什麼都還沒聽讀過的人：從 tx101 開始', () => {
    expect(pickToday(texts, new Map(), '2026-11-02').main).toMatchObject({ id: 'tx101', stage: 'first' });
  });

  it('每一段對話 85 到 140 個字', () => {
    for (const t of texts) {
      const count = countWords(t.lines);
      expect(count, `${t.id} 的對話`).toBeGreaterThanOrEqual(85);
      expect(count, `${t.id} 的對話`).toBeLessThanOrEqual(140);
    }
  });

  it('使用者當的是 A；第一行的備註說了誰是誰', () => {
    for (const t of texts) {
      expect(t.role, t.id).toBe('A');
      expect(t.lines[0]?.note ?? '', t.id).toMatch(/A＝.+B＝/);
      expect(new Set(t.lines.map((line) => line.speaker)).has('A'), t.id).toBe(true);
    }
  });

  it('教課的對話是老師和學生兩個人', () => {
    for (const t of texts.filter((x) => x.sets?.[0] === 'teach')) {
      expect(new Set(t.lines.map((line) => line.speaker)), t.id).toEqual(new Set(['A', 'B']));
    }
  });

  it('情境不是翻譯：使用者那幾行的情境和那一行的中文不一樣', () => {
    for (const t of texts) {
      for (const line of t.lines) {
        if (line.cue !== undefined) expect(line.cue, `${t.id}：${line.text}`).not.toBe(line.zh);
      }
    }
    for (const c of chunks) for (const use of c.uses) expect(use.cue, `${c.id}：${use.text}`).not.toBe(use.zh);
  });

  it('情境裡沒有把要說的那個說法寫出來', () => {
    for (const c of chunks) {
      for (const use of c.uses) expect(lineHasChunk(use.cue, c.text), `${c.id}：${use.cue}`).toBe(false);
    }
  });

  it('每個單元有四到五個說法，都出自那一篇；核心名單跟著單元的順序', () => {
    for (const t of texts) {
      const own = chunks.filter((c) => c.from === t.id);
      expect(own.length, t.id).toBeGreaterThanOrEqual(4);
      expect(own.length, t.id).toBeLessThanOrEqual(5);
      // 說法的類型和它出自的那一篇一樣。
      for (const c of own) expect(c.sets, c.id).toEqual(t.sets);
    }
    // 名單照今天的路開單元的順序（order），不是檔案裡的順序。
    const rank = new Map(texts.map((t) => [t.id, t.order]));
    const order = pack.core.ids.map((id) => rank.get((chunks.find((c) => c.id === id) ?? phrases.find((p) => p.id === id))?.from ?? '') ?? -1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(pack.core.ids.length).toBeLessThanOrEqual(pack.core.limit);
  });

  it('每個說法三個場合；第一個是對話裡的那個場合，另外至少有一個是先聽對方講一句', () => {
    for (const c of chunks) {
      expect(c.uses.length, c.id).toBe(3);
      const lines = texts.find((t) => t.id === c.from)?.lines.map((line) => lineWords(line.text).join(' ')) ?? [];
      const first = lineWords(unmarked(c.uses[0]?.text ?? '')).join(' ');
      expect(lines.some((line) => line.includes(first)), `${c.id} 的第一個場合要是 ${c.from} 裡的那一句`).toBe(true);
      expect(c.uses[0]?.heard, `${c.id} 的第一個場合只看情境`).toBeUndefined();
      expect(c.uses.some((use) => use.heard !== undefined), `${c.id} 要有一個先聽再接話的場合`).toBe(true);
    }
  });

  it('每個說法都有說明；第一個場合多半附一個直白也可以的說法', () => {
    for (const c of chunks) expect((c.note ?? '').length, c.id).toBeGreaterThan(0);
    const withPlain = chunks.filter((c) => c.uses[0]?.plain !== undefined).length;
    expect(withPlain).toBeGreaterThanOrEqual(Math.floor(chunks.length * 0.8));
  });

  it('說明不要太長：看答案的那一塊是固定高度的，放不下就要在裡面捲', () => {
    for (const c of chunks) expect((c.note ?? '').length, c.id).toBeLessThanOrEqual(70);
    for (const c of chunks) for (const use of c.uses) expect(countWords([{ text: unmarked(use.text) }]), `${c.id}：${use.text}`).toBeLessThanOrEqual(18);
  });

  it('說法的意思不帶括號：畫面上它已經放在括號裡（這一塊：…（意思））', () => {
    for (const c of chunks) expect(c.zh, c.id).not.toMatch(/[（）()]/);
  });

  it('星號只包那個說法本身，不包句尾的標點：粗體的範圍每個場合都一樣', () => {
    for (const c of chunks) {
      for (const use of c.uses) expect(use.text, `${c.id}：${use.text}`).not.toMatch(/[?.!,]\*(?![A-Za-z])/);
    }
  });

  it('對方先說的那一句是短的：最多 14 個字', () => {
    for (const c of chunks) {
      for (const use of c.uses) {
        if (use.heard) expect(countWords([{ text: use.heard.text }]), `${c.id}：${use.heard.text}`).toBeLessThanOrEqual(14);
      }
    }
  });

  it('複習的題數：一輪最多 10 題、新的最多 3 題；新的說法等那一篇聽讀過才進來', () => {
    expect(pack.review).toEqual({ size: 10, newPerRound: 3, afterText: true });
  });

  it('類型的名字列出來了', () => {
    expect(pack.labels.sets).toMatchObject({ teach: '教課', meet: '開會' });
  });
});

// 2027-01-01 在開發的 Mac 上查到英文的人聲會念錯的寫法（docs/ARCHITECTURE.md 23.7）。
// 規則本身在 src/packs/en/schema.ts 的 enSpeechPitfalls，擋不擋得住由 src/packs/en/schema.test.ts 用壞的句子試；
// validate:content 也會擋。這裡再把 repo 裡會被念出來的每一句各看一次，並確認真的有句子可以看。
describe('content/en：語音會念錯的寫法都另外寫了念法', () => {
  it('會被念出來的句子：對話的每一行、每個場合的示範和對方那一句', () => {
    const lines = texts.reduce((n, t) => n + t.lines.length, 0);
    const uses = chunks.reduce((n, c) => n + c.uses.length, 0);
    const heard = chunks.reduce((n, c) => n + c.uses.filter((use) => use.heard !== undefined).length, 0);
    expect(spoken).toHaveLength(lines + uses + heard + phrases.length);
    expect(spoken.length).toBeGreaterThan(100);
  });

  it('每一句都過', () => {
    for (const line of spoken) expect(enSpeechPitfalls(line.text, line.say), `${line.where}「${line.text}」`).toEqual([]);
  });

  // 2027-01-02 寫教課第二批時查到的（docs/CONTENT.md「英文」的語音那一節）：
  // 句號在後引號裡面、後面還有句子時，語音把那個句號念成逗號，兩句連在一起。
  // 畫面上的寫法不變；另外寫的念法只把句號移到引號外面。
  it('句號在後引號裡面、後面還有句子的，另外寫了念法把句號移到引號外面', () => {
    const inside = /\.'\s+\S/;
    const hit = spoken.filter((line) => inside.test(line.text));
    expect(hit.length).toBeGreaterThan(0);
    for (const line of hit) {
      expect(line.say, `${line.where}「${line.text}」`).toBeDefined();
      expect(inside.test(line.say ?? ''), `${line.where} 的念法「${line.say}」`).toBe(false);
      // 字一個都沒有換：只動了標點。
      expect(lineWords(line.say ?? ''), line.where).toEqual(lineWords(line.text));
    }
  });
});
