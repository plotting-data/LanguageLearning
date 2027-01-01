import { describe, expect, it } from 'vitest';
import type { Issue } from '../../content/schema/base';
import { enFiles } from '../../test/en-pack';
import { EN_CHUNK_MIN_USES, EN_PHRASE_MAX_WORDS, EN_TEXT_MAX_WORDS, enSpeechPitfalls, enTypography, lineHasChunk, validateEn } from './schema';

// 英文內容的檢查。用的是測試的那一小份假內容（src/test/en-pack.ts），一次改壞一個地方看擋不擋得住。

type Files = { pack: any; chunks: any[]; phrases: any[]; texts: any[] };

/** 拿一份乾淨的內容，改一下，回傳檢查出來的問題。 */
function issuesAfter(change: (files: Files) => void): Issue[] {
  const files = enFiles() as unknown as Files;
  change(files);
  return validateEn(files as unknown as Record<string, unknown>).issues;
}

const messages = (issues: readonly Issue[]) => issues.map((issue) => `${issue.file}${issue.id ? ` ${issue.id}` : ''}${issue.path ? ` ${issue.path}` : ''}：${issue.message}`);
const has = (issues: readonly Issue[], file: string, path: string | undefined, part: string) =>
  issues.some((issue) => issue.file === file && (path === undefined || issue.path === path) && issue.message.includes(part));

describe('英文內容的檢查：測試用的那一份是乾淨的', () => {
  it('沒有任何問題，而且拿得到整理好的內容', () => {
    const result = validateEn(enFiles());
    expect(messages(result.issues)).toEqual([]);
    expect(result.content?.chunks).toHaveLength(6);
    expect(result.content?.phrases).toHaveLength(3);
    expect(result.content?.texts).toHaveLength(3);
  });

  it('聽得懂就好的句子可以一筆都沒有（教課那一類不一定有）', () => {
    const issues = issuesAfter((f) => {
      f.phrases = [];
      f.pack.core.ids = f.pack.core.ids.filter((id: string) => !id.startsWith('ph'));
    });
    expect(messages(issues)).toEqual([]);
  });
});

describe('檔案和 id', () => {
  it('少了檔、多了不認得的檔', () => {
    const files = enFiles();
    delete files.phrases;
    files.words = [];
    const { issues } = validateEn(files);
    expect(has(issues, 'phrases.json', undefined, '少了這個檔')).toBe(true);
    expect(has(issues, 'words.json', undefined, '沒有這個檔')).toBe(true);
  });

  it('id 的前綴不對、id 重複、order 重複', () => {
    expect(has(issuesAfter((f) => void (f.chunks[0].id = 'c901')), 'chunks.json', undefined, '前綴要是 k')).toBe(true);
    expect(has(issuesAfter((f) => void (f.phrases[1].id = 'ph901')), 'phrases.json', undefined, 'id 重複')).toBe(true);
    expect(has(issuesAfter((f) => void (f.texts[1].order = 901)), 'texts.json', 'order', '重複')).toBe(true);
  });

  it('多寫了 schema 沒有的欄位會被擋下來', () => {
    expect(issuesAfter((f) => void (f.chunks[0].cue = '打錯位置的欄位')).length).toBeGreaterThan(0);
    expect(issuesAfter((f) => void (f.chunks[0].uses[0].note = '場合不能寫備註')).length).toBeGreaterThan(0);
  });
});

describe('類型', () => {
  it('pack.json 要列出有哪幾種', () => {
    expect(has(issuesAfter((f) => void (f.pack.labels = {})), 'pack.json', 'labels.sets', '類型')).toBe(true);
  });

  it('每一筆說法、句子、對話都要標一種，而且只標一種、是列出來的那幾種', () => {
    expect(has(issuesAfter((f) => void delete f.chunks[0].sets), 'chunks.json', 'sets', '標一種類型')).toBe(true);
    expect(has(issuesAfter((f) => void (f.phrases[0].sets = ['teach', 'meet'])), 'phrases.json', 'sets', '只標一種')).toBe(true);
    expect(has(issuesAfter((f) => void (f.texts[0].sets = ['grow'])), 'texts.json', 'sets', '沒有「grow」')).toBe(true);
  });
});

describe('pack.json', () => {
  it('語言要是 en', () => {
    expect(has(issuesAfter((f) => void (f.pack.lang = 'fr')), 'pack.json', 'lang', 'en')).toBe(true);
  });

  it('一輪至少帶一題新的；新題數不能比題數多', () => {
    expect(has(issuesAfter((f) => void (f.pack.review.newPerRound = 0)), 'pack.json', 'review.newPerRound', '至少')).toBe(true);
    expect(has(issuesAfter((f) => void (f.pack.review = { size: 2, newPerRound: 3 })), 'pack.json', 'review', '不能比')).toBe(true);
  });

  it('核心名單：不在內容裡的、是對話的、重複的、超過上限的', () => {
    expect(has(issuesAfter((f) => void f.pack.core.ids.push('k999')), 'pack.json', undefined, '不在內容裡')).toBe(true);
    expect(has(issuesAfter((f) => void f.pack.core.ids.push('tx901')), 'pack.json', undefined, '沒有練習會出它')).toBe(true);
    expect(has(issuesAfter((f) => void f.pack.core.ids.push('k901')), 'pack.json', undefined, '重複')).toBe(true);
    expect(has(issuesAfter((f) => void (f.pack.core.limit = 3)), 'pack.json', 'core', '超過上限')).toBe(true);
  });

  it('每一個說法和句子都要在核心名單上', () => {
    const issues = issuesAfter((f) => void (f.pack.core.ids = f.pack.core.ids.filter((id: string) => id !== 'k902' && id !== 'ph903')));
    expect(has(issues, 'chunks.json', undefined, 'core.ids 沒有列')).toBe(true);
    expect(has(issues, 'phrases.json', undefined, 'core.ids 沒有列')).toBe(true);
  });
});

describe('說法', () => {
  it(`至少 ${EN_CHUNK_MIN_USES} 個場合`, () => {
    expect(has(issuesAfter((f) => void (f.chunks[0].uses = [f.chunks[0].uses[0]])), 'chunks.json', 'uses', '至少配')).toBe(true);
  });

  it('情境要是中文，而且同一個說法的每個場合不一樣', () => {
    expect(has(issuesAfter((f) => void (f.chunks[0].uses[0].cue = 'Ask how it went.')), 'chunks.json', 'uses.0.cue', '中文')).toBe(true);
    expect(has(issuesAfter((f) => void (f.chunks[0].uses[1].cue = f.chunks[0].uses[0].cue)), 'chunks.json', 'uses.1.cue', '一樣')).toBe(true);
  });

  it('示範裡要用星號標出要練的那一塊，而且和這個說法對得上', () => {
    expect(has(issuesAfter((f) => void (f.chunks[0].uses[0].text = 'Oh? How did it go?')), 'chunks.json', 'uses.0.text', '沒有用星號')).toBe(true);
    expect(has(issuesAfter((f) => void (f.chunks[0].uses[0].text = 'Oh? *How did it go?')), 'chunks.json', 'uses.0.text', '成對')).toBe(true);
    expect(has(issuesAfter((f) => void (f.chunks[0].uses[0].text = '*Oh?* How did it go?')), 'chunks.json', 'uses.0.text', '對不起來')).toBe(true);
  });

  it('說法本身、直白的說法、對方那一句、念法都不用星號', () => {
    expect(has(issuesAfter((f) => void (f.chunks[0].text = '*how did it go*')), 'chunks.json', 'text', '不用星號')).toBe(true);
    expect(has(issuesAfter((f) => void (f.chunks[0].uses[0].plain = '*Was it good?*')), 'chunks.json', 'uses.0.plain', '不用星號')).toBe(true);
    expect(has(issuesAfter((f) => void (f.chunks[0].uses[1].heard.text = 'I had my *presentation* yesterday.')), 'chunks.json', 'uses.1.heard.text', '不用星號')).toBe(true);
    expect(has(issuesAfter((f) => void (f.chunks[5].uses[0].say = 'Sorry, *can I just jump in* heer?')), 'chunks.json', 'uses.0.text.say', '不要有星號')).toBe(true);
  });

  it('直白的說法和示範一樣就不用寫', () => {
    expect(has(issuesAfter((f) => void (f.chunks[0].uses[0].plain = 'Oh? How did it go?')), 'chunks.json', 'uses.0.plain', '一樣')).toBe(true);
  });

  it('另外寫的念法只能換一兩個字的拼法：示範的和對方那一句的都查', () => {
    expect(issuesAfter((f) => void (f.chunks[5].uses[1].heard.say = 'When does it go lyve?'))).toEqual([]);
    expect(has(issuesAfter((f) => void (f.chunks[5].uses[1].heard.say = 'Is the site ready now?')), 'chunks.json', 'uses.1.heard.text.say', '差太多')).toBe(true);
    expect(has(issuesAfter((f) => void (f.chunks[0].uses[0].say = 'Completely different words here.')), 'chunks.json', 'uses.0.text.say', '差太多')).toBe(true);
    // 念法是拿沒有星號的那一句去比的：只換一個字的拼法就過。
    expect(issuesAfter((f) => void (f.chunks[5].uses[0].say = 'Sorry, can I just jump in heer?'))).toEqual([]);
  });

  it('同一個說法只收一次', () => {
    expect(has(issuesAfter((f) => void (f.chunks[1].text = 'How did it go?')), 'chunks.json', 'text', '重複')).toBe(true);
  });

  it('出自的那一篇不能是只放在清單的文章：今天的路不會開它，這一題就永遠等不到', () => {
    const issues = issuesAfter((f) => {
      f.texts[1].listOnly = true;
    });
    // tx902 的說法和小句子都被擋下來。
    expect(has(issues, 'chunks.json', 'from', 'listOnly')).toBe(true);
    expect(has(issues, 'phrases.json', 'from', 'listOnly')).toBe(true);
    expect(issues.every((issue) => issue.path === 'from')).toBe(true);
  });

  it('要寫出自哪一篇，那一篇要存在，而且對話裡真的有這個說法', () => {
    expect(has(issuesAfter((f) => void delete f.chunks[0].from), 'chunks.json', 'from', '出自哪一篇')).toBe(true);
    expect(has(issuesAfter((f) => void (f.chunks[0].from = 'tx999')), 'chunks.json', 'from', '不在 texts.json')).toBe(true);
    expect(has(issuesAfter((f) => void (f.chunks[0].from = 'tx902')), 'chunks.json', 'from', '沒有出現這個說法')).toBe(true);
  });

  it('說法的意思和示範的意思用中文寫', () => {
    expect(has(issuesAfter((f) => void (f.chunks[0].zh = 'ask about the result')), 'chunks.json', 'zh', '中文')).toBe(true);
    expect(has(issuesAfter((f) => void (f.chunks[0].uses[0].zh = 'How did it go?')), 'chunks.json', 'uses.0.zh', '中文')).toBe(true);
  });
});

describe('聽得懂就好的句子', () => {
  it(`最多 ${EN_PHRASE_MAX_WORDS} 個字；不能重複；意思用中文寫`, () => {
    const long = Array.from({ length: EN_PHRASE_MAX_WORDS + 1 }, () => 'word').join(' ');
    expect(has(issuesAfter((f) => void (f.phrases[0].text = `${long}.`)), 'phrases.json', 'text', '上限')).toBe(true);
    expect(has(issuesAfter((f) => void (f.phrases[1].text = 'Nobody liked my idea.')), 'phrases.json', 'text', '重複')).toBe(true);
    expect(has(issuesAfter((f) => void (f.phrases[0].zh = 'nobody liked it')), 'phrases.json', 'zh', '中文')).toBe(true);
  });

  it('要寫出自哪一篇，而且那一句真的在那一篇裡', () => {
    expect(has(issuesAfter((f) => void delete f.phrases[0].from), 'phrases.json', 'from', '出自哪一篇')).toBe(true);
    expect(has(issuesAfter((f) => void (f.phrases[0].from = 'tx903')), 'phrases.json', 'from', '沒有出現這一句')).toBe(true);
  });
});

describe('對話', () => {
  it(`最多 ${EN_TEXT_MAX_WORDS} 個字`, () => {
    const issues = issuesAfter((f) => {
      const filler = Array.from({ length: EN_TEXT_MAX_WORDS }, () => 'word').join(' ');
      f.texts[0].lines.push({ text: `${filler}.`, zh: '很多字。', speaker: 'B' });
    });
    expect(has(issues, 'texts.json', 'lines', '上限')).toBe(true);
  });

  it('對話至少兩個說話者；短文不寫說話者', () => {
    expect(has(issuesAfter((f) => void f.texts[0].lines.forEach((line: any) => void (line.speaker = 'A'))), 'texts.json', 'lines', '至少要有兩個說話者')).toBe(true);
    expect(has(issuesAfter((f) => void (f.texts[0].kind = 'prose')), 'texts.json', 'lines', '不寫 speaker')).toBe(true);
  });

  it('要寫使用者當哪一個人，而且是對話裡有的人', () => {
    expect(has(issuesAfter((f) => void delete f.texts[0].role), 'texts.json', 'role', 'role')).toBe(true);
    expect(has(issuesAfter((f) => void (f.texts[0].role = 'Z')), 'texts.json', 'role', '沒有「Z」')).toBe(true);
  });

  it('使用者要說的每一行都要有情境，而且情境是中文', () => {
    expect(has(issuesAfter((f) => void delete f.texts[0].lines[2].cue), 'texts.json', 'lines.2.cue', '情境')).toBe(true);
    expect(has(issuesAfter((f) => void (f.texts[0].lines[2].cue = 'Ask a follow-up question.')), 'texts.json', 'lines.2.cue', '中文')).toBe(true);
    // 對方的行不用寫情境。
    expect(messages(issuesAfter((f) => void (f.texts[0].lines[1].cue = '學生回答。')))).toEqual([]);
  });

  it('重述的關鍵字至少三個，而且是這一篇裡真的出現的說法', () => {
    expect(has(issuesAfter((f) => void (f.texts[0].keywords = ['how did it go'])), 'texts.json', 'keywords', '至少')).toBe(true);
    expect(has(issuesAfter((f) => void delete f.texts[0].keywords), 'texts.json', 'keywords', '至少')).toBe(true);
    expect(has(issuesAfter((f) => void (f.texts[0].keywords[0] = 'circle back')), 'texts.json', 'keywords.0', '沒有出現')).toBe(true);
  });

  it('要寫第三步說哪一句和一句提示；行數不能超過', () => {
    expect(has(issuesAfter((f) => void delete f.texts[0].say), 'texts.json', 'say', '說一句')).toBe(true);
    expect(has(issuesAfter((f) => void (f.texts[0].say = { line: 3 })), 'texts.json', 'say.hint', '提示')).toBe(true);
    expect(has(issuesAfter((f) => void (f.texts[0].say.line = 99)), 'texts.json', 'say.line', '沒有第 99 行')).toBe(true);
  });

  it('每一行的寫法、念法、中文都查', () => {
    expect(has(issuesAfter((f) => void (f.texts[0].lines[0].text = 'So, how was your week’s work?')), 'texts.json', 'lines.0.text', '撇號')).toBe(true);
    expect(has(issuesAfter((f) => void (f.texts[0].lines[0].say = 'Totally unrelated sentence here.')), 'texts.json', 'lines.0.text.say', '差太多')).toBe(true);
    expect(has(issuesAfter((f) => void (f.texts[0].lines[0].zh = 'How was your week?')), 'texts.json', 'lines.0.zh', '中文')).toBe(true);
    expect(has(issuesAfter((f) => void (f.texts[0].lines[0].text = 'So, *how* was your week?')), 'texts.json', 'lines.0.text', '不用星號')).toBe(true);
  });

  it('站外的連結只能連 pack.json 列的主機', () => {
    const ok = issuesAfter((f) => void (f.texts[0].out = { title: '一支官方的短片', url: 'https://www.youtube.com/watch?v=test0000001' }));
    expect(messages(ok)).toEqual([]);
    const bad = issuesAfter((f) => void (f.texts[0].out = { title: '別的網站', url: 'https://example.com/video' }));
    expect(has(bad, 'texts.json', 'out.url', '不在 pack.json 的 out.hosts')).toBe(true);
  });
});

describe('語音會念錯的寫法', () => {
  it('上線的 live、過去式的 read、形容詞的 close、帶頭的 lead：沒有另外寫念法就擋', () => {
    const bad = [
      'We go live on Monday.',
      'The site is live now.',
      'I read the report yesterday.',
      'We already read it last week.',
      'That was close!',
      'Take a close look at this.',
      'The lead time is two weeks.',
      'She will lead the meeting.',
    ];
    for (const text of bad) expect(enSpeechPitfalls(text, undefined), text).toHaveLength(1);
  });

  it('寫了念法、而且把那個字換成念得對的拼法才過', () => {
    expect(enSpeechPitfalls('We go live on Monday.', 'We go lyve on Monday.')).toEqual([]);
    expect(enSpeechPitfalls('I read the report yesterday.', 'I red the report yesterday.')).toEqual([]);
    expect(enSpeechPitfalls('That was close!', 'That was cloce!')).toEqual([]);
    expect(enSpeechPitfalls('She will lead the meeting.', 'She will leed the meeting.')).toEqual([]);
    // 寫了念法，但換的不是那個字：照樣擋。
    expect(enSpeechPitfalls('We go live on Monday.', 'We go live on Munday.')).toHaveLength(1);
  });

  it('念得對的寫法不擋', () => {
    const fine = [
      'It was a live show.',
      'Where do you live?',
      'Have you read it yet?',
      'Please read the first line.',
      'I read every day.',
      "We're close to the deadline.",
      'It is close to midnight.',
      'Please close the door.',
      'Can you take the lead on this?',
      'Nobody reads it.',
    ];
    for (const text of fine) expect(enSpeechPitfalls(text, undefined), text).toEqual([]);
  });

  it('e.g. 要寫成 for example', () => {
    expect(enSpeechPitfalls('Use a linking word, e.g. however.', undefined)).toEqual(['e.g. 有的聲音會念成字母；直接寫 for example']);
    expect(enSpeechPitfalls('Use a linking word, for example however.', undefined)).toEqual([]);
  });

  it('整包的檢查會擋：對話的行、對方先說的那一句、聽得懂就好的句子', () => {
    const issues = issuesAfter((f) => {
      f.texts[0].lines[1].text = 'Busy. We go live on Monday.';
      f.chunks[0].uses[1].heard.text = 'The site is live now.';
      f.phrases[0].text = 'Nobody liked my idea, e.g. the plan.';
    });
    expect(has(issues, 'texts.json', 'lines.1.text', 'lyve')).toBe(true);
    expect(has(issues, 'chunks.json', 'uses.1.heard.text', 'lyve')).toBe(true);
    expect(has(issues, 'phrases.json', 'text', 'for example')).toBe(true);
  });

  it('示範的那一句是拿掉星號之後才查的', () => {
    const issues = issuesAfter((f) => {
      f.chunks[0].uses[2].text = 'We go *live* on Monday. *How did it go?*';
    });
    expect(has(issues, 'chunks.json', 'uses.2.text', 'lyve')).toBe(true);
  });
});

describe('英文的寫法', () => {
  it('彎的撇號和引號、不換行的空白、連著兩個空白、頭尾的空白', () => {
    expect(enTypography("Let's try.")).toEqual([]);
    expect(enTypography('Let’s try.')[0]).toContain('撇號');
    expect(enTypography('She said “yes”.')[0]).toContain('引號');
    expect(enTypography('Really\u00a0?')[0]).toContain('不換行');
    expect(enTypography('Two  spaces.')[0]).toContain('兩個空白');
    expect(enTypography(' Leading.')[0]).toContain('開頭或結尾');
  });
});

describe('這個說法有沒有出現在這一行', () => {
  it('不分大小寫、不管標點，要連著出現', () => {
    expect(lineHasChunk('Oh? How did it go?', 'how did it go')).toBe(true);
    expect(lineHasChunk('How did the meeting go?', 'how did it go')).toBe(false);
    expect(lineHasChunk('Take your time and tell me.', 'Take your time.')).toBe(true);
  });

  it('中間用「…」留位置的說法：每一段照順序出現在同一行', () => {
    expect(lineHasChunk("I'll run it past my manager first.", 'run … past')).toBe(true);
    expect(lineHasChunk("I'll run the numbers past her.", 'run … past')).toBe(true);
    expect(lineHasChunk('It went past us, so run.', 'run … past')).toBe(false);
  });
});
