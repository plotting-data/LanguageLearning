import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Phrase, TextItem, Word } from '../../src/content/schema/shared';
import { countWords, unmatchedWords } from '../../src/core/coverage';
import { buildGlossIndex, lookupAt, tokenizeLine } from '../../src/core/gloss';
import type { ItemBase } from '../../src/core/types';
import { FR_GLOSS_RULES, frLexicon } from '../../src/packs/fr/lexicon.logic';
import { validateFr } from '../../src/packs/fr/schema';
import { readPackDir } from './content-fs';

// repo 裡真正的 content/fr：除了 validate:content 擋的那些，再看這一批的規格（docs/CONTENT.md「法文」）。
// 規格寫的是「60 到 80 個字」「每個單元三四個小句子」這種範圍，程式只擋上限，所以在這裡看整批的樣子。

const { files, issues } = readPackDir(resolve('content/fr'));
const result = validateFr(files);
const texts = (files.texts ?? []) as TextItem[];
const phrases = (files.phrases ?? []) as Phrase[];
const words = (files.words ?? []) as Word[];
const pack = files.pack as { core: { ids: string[] }; review: { size: number; newPerRound: number }; out: { hosts: string[] } };
const index = buildGlossIndex(
  frLexicon((type) => (type === 'word' ? (words as unknown as ItemBase[]) : [])),
  FR_GLOSS_RULES,
);

describe('content/fr：真正的內容', () => {
  it('讀得進來，而且過法文的檢查', () => {
    expect(issues).toEqual([]);
    expect(result.issues).toEqual([]);
  });

  it('一個單元一篇對話；id 照檔案的順序連著排；order 是開新單元的順序，每個號碼剛好用一次', () => {
    expect(texts.length).toBeGreaterThanOrEqual(6);
    expect(texts.map((t) => t.id)).toEqual(texts.map((_, i) => `tx${String(i + 1).padStart(3, '0')}`));
    // order 可以和檔案的順序不一樣：後來才寫的單元，可以排到還沒開的單元前面（docs/CONTENT.md「法文」）。
    // 今天的路、文章清單、語言首頁列影片，看的都是 order，不是檔案裡的位置。
    expect(texts.map((t) => t.order).sort((a, b) => a - b)).toEqual(texts.map((_, i) => i + 1));
    expect(texts.every((t) => t.kind === 'dialogue')).toBe(true);
  });

  it('開新單元的順序：看表演之前的五個準備單元排在還沒開的三個單元前面', () => {
    // 法文一週只排到一兩天，一個單元要走一到兩週。照寫的先後接在最後面的話，站會先開第一批剩下的三個單元，
    // 準備單元來不及用上。之後要再調順序，改的是 texts.json 的 order 和這一串（docs/ARCHITECTURE.md 第 22 節）。
    const opening = [...texts].sort((a, b) => a.order - b.order).map((t) => t.id);
    expect(opening.slice(0, 11)).toEqual(['tx001', 'tx002', 'tx003', 'tx007', 'tx008', 'tx009', 'tx010', 'tx011', 'tx004', 'tx005', 'tx006']);
  });

  it('每一段對話 60 到 90 個字；大意三到五句、每句不超過 15 個字', () => {
    for (const t of texts) {
      const count = countWords(t.lines);
      expect(count, `${t.id} 的對話`).toBeGreaterThanOrEqual(60);
      expect(count, `${t.id} 的對話`).toBeLessThanOrEqual(90);
      expect(t.intro?.length ?? 0, `${t.id} 的大意`).toBeGreaterThanOrEqual(3);
      expect(t.intro?.length ?? 0, `${t.id} 的大意`).toBeLessThanOrEqual(5);
      for (const line of t.intro ?? []) expect(countWords([line]), `${t.id}：${line.text}`).toBeLessThanOrEqual(15);
    }
  });

  it('對話和大意裡的每一個字都點得到註解（沒有對不到字表的字）', () => {
    for (const t of texts) expect(unmatchedWords(index, [...(t.intro ?? []), ...t.lines]), t.id).toEqual([]);
  });

  it('小句子裡的每一個字也都在字表裡', () => {
    expect(unmatchedWords(index, phrases.map((p) => ({ text: p.text })))).toEqual([]);
  });

  it('每一行都有中文；第一行的備註說了誰是誰', () => {
    for (const t of texts) {
      for (const line of [...(t.intro ?? []), ...t.lines]) expect(line.zh.trim(), `${t.id}：${line.text}`).not.toBe('');
      expect(t.lines[0]?.note ?? '', t.id).toMatch(/A＝.+B＝/);
      expect(new Set(t.lines.map((line) => line.speaker))).toEqual(new Set(['A', 'B']));
    }
  });

  // 口語的省略：對話的行和小句子都看。大意是照完整的寫法寫的，不在這裡看。
  const spokenLines = [
    ...texts.flatMap((t) => t.lines.map((line) => ({ where: `${t.id}：${line.text}`, text: line.text, spoken: line.spoken ?? '', say: line.say }))),
    ...phrases.map((p) => ({ where: `${p.id}：${p.text}`, text: p.text, spoken: p.spoken ?? '', say: p.say })),
  ];

  it('口語省掉 ne 的行都有說明完整的寫法', () => {
    // 行裡有 pas、plus 當否定，前面卻沒有 ne（n'）：這是口語的寫法，要在 spoken 說明。
    // 這是粗略的找法：之後的內容用到新的固定說法（pas 或 plus 不是否定的後半）而被擋到，把它加進下面那一串。
    const negation = /\b(pas|plus)\b/i;
    const hasNe = /\bne\b|\bn'/i;
    const phrase = /pas de souci|pas grand-chose|pas encore|vraiment pas|plus rapide|en plus|pas mal/i;
    let found = 0;
    for (const line of spokenLines) {
      if (!negation.test(line.text) || hasNe.test(line.text)) continue;
      // 固定說法、比較級裡的 pas、plus 不是省略。
      if (phrase.test(line.text) && !/(sais|est|était|a|va|inquiète) pas|a plus/i.test(line.text)) continue;
      found += 1;
      expect(line.spoken, line.where).toMatch(/完整的(寫法|問句)/);
      // 完整的那一句裡看得到 ne：同一行另外有別的說明（Y a 是 il y a）不算數。
      expect(line.spoken, line.where).toMatch(/(^|[^a-zà-ÿ])(ne |n')/i);
    }
    expect(found).toBeGreaterThan(10);
  });

  it('il y a 只剩 y a、tu 縮成 t\' 的行，也都說了完整的樣子', () => {
    let found = 0;
    for (const line of spokenLines) {
      // 句子裡單獨的 y a：把完整的 il y a 先拿掉再找。
      if (/(^|[^a-zà-ÿ'])y a(?![a-zà-ÿ])/i.test(line.text.replace(/\bil y a\b/gi, ''))) {
        found += 1;
        expect(line.spoken, line.where).toMatch(/il (n')?y a/i);
      }
      const elided = /(^|[^a-zà-ÿ])t'(es|as)(?![a-zà-ÿ])/i.exec(line.text);
      if (elided) {
        found += 1;
        expect(line.spoken, line.where).toMatch(new RegExp(`tu ${elided[2]}`, 'i'));
      }
    }
    expect(found).toBeGreaterThan(6);
  });

  // 會交給語音念的每一行：對話、小句子、大意。
  const voiced = [...spokenLines, ...texts.flatMap((t) => (t.intro ?? []).map((line) => ({ where: `${t.id} 大意：${line.text}`, text: line.text, spoken: '', say: line.say })))];

  it('句尾的 plus：語音常常猜錯（「沒有了」念成「還有更多」），所以那幾行另外寫了念法', () => {
    // 這台 Mac 的三個法文語音（Thomas、Jacques、Amélie）在句尾的 plus 上各猜各的（docs/CONTENT.md「語音會念錯的字」）。
    // 所以標點前面或句尾的 plus 一律要有 say：否定的寫 plu，「更多」的寫 plusse。en plus 三個聲音都念對，不算。
    let found = 0;
    for (const line of voiced) {
      const final = /(^|[^a-zà-ÿ])plus(?=\s*[.,!?;:…]|\s*$)/i.test(line.text.replace(/\ben plus\b/gi, ''));
      if (!final) continue;
      found += 1;
      expect(line.say ?? '', line.where).toMatch(/(^|[^a-zà-ÿ])plu(sse)?(?![a-zà-ÿ])/i);
    }
    // 這個找法真的有找到東西（第一批有兩句）。
    expect(found).toBeGreaterThanOrEqual(2);
  });

  it('另外兩種查到語音會念錯的寫法，也都另外寫了念法', () => {
    // est-ce qu' 後面接母音（Est-ce qu'il…）：Thomas 把句首的 Est 念成「este」，Jacques 多念一個音節。寫成 Esse qu'il 三個聲音都對。
    // 拼出來的 dix-neuf：Thomas、Jacques 念成「disse-neuf」。寫成數字 19 就念對。
    const known: [RegExp, RegExp][] = [
      [/est-ce qu'/i, /esse qu'/i],
      [/dix-neuf/i, /(^|[^0-9])19(?![0-9])/],
    ];
    const found = known.map(() => 0);
    for (const line of voiced) {
      known.forEach(([pattern, fixed], i) => {
        if (!pattern.test(line.text)) return;
        found[i] = (found[i] ?? 0) + 1;
        expect(line.say ?? '', line.where).toMatch(fixed);
      });
    }
    // 兩種都真的有找到（第一批各有兩行、三行）。
    expect(found[0]).toBeGreaterThanOrEqual(2);
    expect(found[1]).toBeGreaterThanOrEqual(3);
  });

  it('每個單元有三到四個小句子，都出自那一篇；小句子全部在核心名單上，名單跟著單元開的順序', () => {
    for (const t of texts) {
      const own = phrases.filter((p) => p.from === t.id);
      expect(own.length, t.id).toBeGreaterThanOrEqual(3);
      expect(own.length, t.id).toBeLessThanOrEqual(4);
    }
    expect(phrases.every((p) => p.from !== undefined)).toBe(true);
    // 檔案裡照 id 連著排，同一個單元的排在一起。
    expect(phrases.map((p) => p.id)).toEqual(phrases.map((_, i) => `ph${String(i + 1).padStart(3, '0')}`));
    const fileOrder = phrases.map((p) => texts.findIndex((t) => t.id === p.from));
    expect(fileOrder).toEqual([...fileOrder].sort((a, b) => a - b));
    // 名單的順序就是新題進來的順序：跟著單元開的順序（文章的 order），同一個單元的照檔案的順序。
    // 這樣一個單元的小句子，會在那個單元輪到的前後進複習，不會等到後面的單元都進來了才出現。
    const openingOf = new Map(texts.map((t) => [t.id, t.order]));
    const byOpening = phrases
      .map((p, i) => ({ id: p.id, opening: openingOf.get(p.from ?? '') ?? 0, i }))
      .sort((a, b) => a.opening - b.opening || a.i - b.i)
      .map((p) => p.id);
    expect(pack.core.ids).toEqual(byOpening);
  });

  it('小句子的那一句真的出現在它出自的那一篇裡（照字比，不管大小寫和標點）', () => {
    const plain = (text: string) =>
      tokenizeLine(text)
        .filter((token) => token.word)
        .map((token) => token.text.toLowerCase())
        .join(' ');
    for (const p of phrases) {
      const source = texts.find((t) => t.id === p.from);
      const whole = plain((source?.lines ?? []).map((line) => line.text).join(' '));
      expect(whole, `${p.id}：${p.text}`).toContain(plain(p.text));
    }
  });

  it('小句子的說明不要太長：看答案時那一塊是固定高度的，放不下就要在裡面捲', () => {
    // 那一塊高 208px（src/packs/shared/listen.css）。在瀏覽器量過：口語的說明加備註共 66 個字（兩段）的那一句，
    // 寬 360px 以上是 156px、320px 是 177px；一行大約 21px。80 個字以內在一般的手機上都放得下。
    for (const p of phrases) expect((p.spoken ?? '').length + (p.note ?? '').length, `${p.id}：${p.text}`).toBeLessThanOrEqual(80);
  });

  it('複習的題數：一輪最多 12 題，新的最多 2 題', () => {
    expect(pack.review).toEqual({ size: 12, newPerRound: 2 });
  });

  it('每個單元配一段站外的影片：連結是 https，主機在清單上', () => {
    for (const t of texts) {
      expect(t.out?.title.trim(), t.id).toBeTruthy();
      expect(t.out?.url, t.id).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/);
    }
    expect(pack.out.hosts).toEqual(['www.youtube.com']);
    // 一個單元一支，不重複。
    expect(new Set(texts.map((t) => t.out?.url)).size).toBe(texts.length);
  });

  it('站外那一步的說明提到畫面上的字：畫面上真的有那幾個字；關掉站的提示的單元都自己寫了怎麼看', () => {
    // 最後一個準備單元請使用者到法文首頁最下面的「每個單元配的影片」找創作日誌第一集。
    // 那一列在 src/views/Resources.tsx：哪天改名，這一句要跟著改。
    const label = '每個單元配的影片';
    const mention = texts.filter((t) => t.out?.how?.includes(label)).map((t) => t.id);
    expect(mention).toEqual(['tx011']);
    expect(readFileSync(resolve('src/views/Resources.tsx'), 'utf8')).toContain(`>${label}<`);
    // 配的影片沒有字幕的單元關掉了站自己那一行提示（"hint": false）：它的 how 就是畫面上唯一的一句怎麼看。
    const own = texts.filter((t) => (t.out as { hint?: false } | undefined)?.hint === false);
    expect(own.map((t) => t.id)).toEqual(['tx011']);
    for (const t of own) expect(t.out?.how?.trim(), t.id).toBeTruthy();
  });

  it('字表：和英文長得像的字有標；標了的那個字本身不是那個英文字的話才需要念法的提醒', () => {
    const alike = words.filter((w) => w.alike !== undefined);
    expect(alike.length).toBeGreaterThan(15);
    // 寫了「意思不一樣」的假朋友都有標是像哪個英文字。
    for (const w of words) if (w.note?.includes('意思不一樣')) expect(w.alike, w.text).toBeTruthy();
  });

  it('縮寫查得到兩段：實際的句子', () => {
    const line = texts[0]?.lines.find((l) => l.text.includes("J'attends"));
    const tokens = tokenizeLine(line?.text ?? '');
    const at = tokens.findIndex((token) => token.text === "J'attends");
    expect(lookupAt(index, tokens, at).map((hit) => `${hit.part}:${hit.lemma}`)).toEqual(["J':je", 'attends:attendre']);
  });

  it('拆開會多列一筆不相干的縮寫，字表收了整個字：整個字查得到就不拆', () => {
    // t' 可以是 tu 也可以是 te，s' 可以是 se 也可以是 si；拆開查兩個都會列出來。
    const whole = (word: string): string[] => {
      const line = texts.flatMap((t) => t.lines).find((l) => tokenizeLine(l.text).some((token) => token.text === word));
      const tokens = tokenizeLine(line?.text ?? '');
      return lookupAt(index, tokens, tokens.findIndex((token) => token.text === word)).map((hit) => `${hit.part ?? '整個字'}:${hit.lemma}`);
    };
    expect(whole("T'es")).toEqual(["整個字:t'es"]);
    expect(whole("T'as")).toEqual(["整個字:t'as"]);
    expect(whole("t'inquiète")).toEqual(["整個字:t'inquiète"]);
    expect(whole("s'il")).toEqual(["整個字:s'il"]);
  });
});
