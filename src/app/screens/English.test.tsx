import { fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { readTextLog } from '../../core/reading';
import { GERMAN_VOICES, type MockVoice } from '../../speech/mock';
import { state } from '../../storage/contract';
import { deContent } from '../../test/de-pack';
import { TEXTS as DE_TEXTS } from '../../test/de-fixtures';
import { EN_CHUNKS, EN_META, EN_TEXTS, enContent, enLoaded, threeContent } from '../../test/en-pack';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { Home } from './Home';
import { LangHome } from './LangHome';
import { PlanScreen } from './Plan';
import { RoundScreen } from './Round';
import { Settings } from './Settings';
import { TextScreen, TextsScreen } from './Texts';
import { TodayScreen } from './Today';

// 英文在站上的三步，從畫面走一遍：
//   ① 複習：說出口（看情境、或先聽對方講一句）和聽懂混著出；② 聽讀那一段對話，聽完用英文說大意，
//      下一次同一段換使用者說，輪到自己時只給情境；③ 說一句。
// 固定的時鐘是 2026-12-30（週三）。語言包定義是真的那一份，內容是編的小份假資料（src/test/en-pack.ts）。

const TODAY = '2026-12-30';

/** 照蘋果裝置的樣子排的英文聲音：一部分機械聲，加上幾個人聲。 */
const ENGLISH_VOICES: MockVoice[] = [
  { name: 'Daniel', lang: 'en-GB' },
  { name: 'Eddy (英文（英國）)', lang: 'en-GB' },
  { name: 'Flo (英文（英國）)', lang: 'en-GB' },
  { name: 'Albert', lang: 'en-US' },
  { name: 'Samantha', lang: 'en-US' },
  { name: 'Karen', lang: 'en-AU' },
].map((voice) => ({ ...voice, voiceURI: voice.name, localService: true, default: false }));

function services(options: Parameters<typeof makeServices>[0] = {}): TestServices {
  return makeServices({ voices: [...GERMAN_VOICES, ...ENGLISH_VOICES], ...options, overrides: { content: enContent(), ...options.overrides } });
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const spokenTexts = (s: TestServices) => s.speech.spoken.map((u) => u.text);
const spokenVoices = (s: TestServices) => s.speech.spoken.map((u) => u.voice);
const primary = () => Array.from(document.querySelectorAll('main .btn.pri, .stack .btn.pri')).map((b) => b.textContent?.trim());
const stepTitle = () => {
  const el = document.querySelector('.path-step');
  const count = el?.querySelector('.path-count')?.textContent?.trim() ?? '';
  return `${count} ${(el?.textContent ?? '').replace(count, '').trim()}`;
};
const enState = (itemId: string, over: Parameters<typeof state>[1] = {}) => state(itemId, { lang: 'en', axis: itemId.startsWith('ph') ? 'read' : 'say', ...over });

async function seen(s: TestServices, id: string, entries: unknown[]) {
  await s.storage.setPackState({ lang: 'en', kind: 'text', id, value: { seen: entries }, updatedAt: `${TODAY}T08:30:00.000Z` });
}
async function logOf(s: TestServices, id: string) {
  return readTextLog((await s.storage.getPackState('en', 'text', id))?.value).seen;
}

describe('英文的複習：說出口', () => {
  it('只看情境的題：進來不出聲，畫面上只有情境；看答案才念示範，要練的那一塊加粗', async () => {
    const s = services();
    renderWith(s, <RoundScreen lang="en" query={{ drill: 'en.chunk', ids: 'k904' }} />);
    expect(await screen.findByText('你剛說明完一個活動。確認學生聽懂了。')).toBeTruthy();
    expect(s.speech.spoken).toEqual([]);
    expect(document.body.textContent).not.toContain('Does that make sense');
    expect(document.querySelector('input:not(.round-keeper), textarea')).toBeNull();

    click('看答案');
    expect(spokenTexts(s)).toEqual(['So that is the plan. Does that make sense?']);
    expect(s.speech.spoken[0]).toMatchObject({ lang: 'en-GB', voice: 'Daniel' });
    expect(document.querySelector('.chunk-answer strong')?.textContent).toBe('Does that make sense?');
    expect(screen.getByText('Do you understand?').closest('p')?.textContent).toBe('直白的說法也可以：Do you understand?');
  });

  it('按「說出來了」：狀態記在要會用的那一軸，記下是哪一個場合', async () => {
    const s = services();
    renderWith(s, <RoundScreen lang="en" query={{ drill: 'en.chunk', ids: 'k904' }} />);
    await screen.findByRole('button', { name: '看答案' });
    click('看答案');
    click('✓ 說出來了');
    await waitFor(async () =>
      expect(await s.storage.getItemStates('en')).toMatchObject([{ itemId: 'k904', axis: 'say', status: 'known', variants: { u1: { ok: true } } }]),
    );
    expect((await s.storage.listAttempts({ lang: 'en' }))[0]).toMatchObject({ drill: 'en.chunk', variant: 'u1', typed: '', expected: 'So that is the plan. Does that make sense?' });
  });

  it('先聽對方講一句的題：第一題要自己按「聽」，念的是對方那一句；畫面上沒有那一句的字', async () => {
    const s = services();
    // 第一個場合練過了，所以這一次出的是第二個：先聽再接話。
    await s.storage.setItemState(enState('k901', { due: '2026-12-01', variants: { u1: { at: '2026-12-20', ok: true } } }));
    renderWith(s, <RoundScreen lang="en" query={{ drill: 'en.chunk', ids: 'k901' }} />);
    await screen.findByRole('button', { name: '▶ 聽' });
    expect(s.speech.spoken).toEqual([]);
    expect(primary()).toEqual(['▶ 聽']);

    click('▶ 聽');
    expect(spokenTexts(s)).toEqual(['I had my presentation yesterday.']);
    expect(document.body.textContent).not.toContain('I had my presentation yesterday.');
    expect(screen.getByText('換你接話。說出口，再看答案。')).toBeTruthy();

    click('看答案');
    expect(spokenTexts(s)).toEqual(['I had my presentation yesterday.', 'Oh, right! How did it go?']);
    expect(document.querySelector('.chunk-heard')?.textContent).toBe('對方說：I had my presentation yesterday.');
  });

  it('上一題按完，下一題是先聽再接話的：對方那一句自己接著出來', async () => {
    const s = services();
    await s.storage.setItemState(enState('k901', { due: '2026-12-01', variants: { u1: { at: '2026-12-20', ok: true } } }));
    await s.storage.setItemState(enState('k902', { due: '2026-12-01', variants: { u1: { at: '2026-12-20', ok: true } } }));
    renderWith(s, <RoundScreen lang="en" query={{ drill: 'en.chunk', ids: 'k901,k902' }} />);
    await screen.findByRole('button', { name: '▶ 聽' });
    click('▶ 聽');
    click('看答案');
    click('✓ 說出來了');
    // 同一個點擊裡接著念下一題對方的那一句。
    const heard = ['I had my presentation yesterday.', "I think my manager doesn't trust me."];
    expect(heard).toContain(s.speech.spoken.at(-1)?.text);
    expect(s.speech.spoken.at(-1)?.text).not.toBe(s.speech.spoken[0]?.text);
    expect(screen.getByRole('button', { name: '▶ 再聽一次' })).toBeTruthy();
    expect(primary()).toEqual(['看答案']);
  });

  it('另外寫了念法的那一句：交給語音的是念法，畫面上是原本的字', async () => {
    const s = services();
    await s.storage.setItemState(enState('k906', { due: '2026-12-01', variants: { u1: { at: '2026-12-20', ok: true } } }));
    renderWith(s, <RoundScreen lang="en" query={{ drill: 'en.chunk', ids: 'k906' }} />);
    await screen.findByRole('button', { name: '▶ 聽' });
    click('▶ 聽');
    expect(spokenTexts(s)).toEqual(['When does it go lyve?']);
    click('看答案');
    expect(document.querySelector('.chunk-heard')?.textContent).toBe('對方說：When does it go live?');
  });

  it('新的說法第一次沒說出來：說明第一次不算，這一輪最後再問一次', async () => {
    const s = services();
    renderWith(s, <RoundScreen lang="en" query={{ drill: 'en.chunk', ids: 'k904,k905' }} />);
    await screen.findByRole('button', { name: '看答案' });
    click('看答案');
    click('✗ 還沒');
    expect(await screen.findByText('上一題是新題，第一次不算。這一輪的最後會再問一次。')).toBeTruthy();
    expect(document.querySelector('.round-count')?.textContent?.replace(/\s/g, '')).toBe('2／3');
  });

  it('整輪都是說出口：結算頁改標的那一行說的是說出來了沒，不是聽懂了沒', async () => {
    const s = services();
    renderWith(s, <RoundScreen lang="en" query={{ drill: 'en.chunk', ids: 'k904' }} />);
    await screen.findByRole('button', { name: '看答案' });
    click('看答案');
    click('✓ 說出來了');
    expect(await screen.findByText('按錯的可以在這裡改：說出來的標「會」，沒說出來的標「弱」。')).toBeTruthy();
    expect(document.body.textContent).not.toContain('聽懂的標');
  });

  it('整輪都是聽懂：那一行和法文的一樣', async () => {
    const s = services();
    renderWith(s, <RoundScreen lang="en" query={{ drill: 'en.listen', ids: 'ph902' }} />);
    await screen.findByRole('button', { name: '▶ 聽' });
    click('▶ 聽');
    click('看答案');
    click(/^✓/);
    expect(await screen.findByText('按錯的可以在這裡改：聽懂的標「會」，沒聽懂的標「弱」。')).toBeTruthy();
  });

  it('兩種練習混在同一輪：說出口的題和聽懂的題都出得來，做完進結算頁', async () => {
    const s = services();
    await s.storage.setItemState(enState('k904', { due: '2026-12-01' }));
    await s.storage.setItemState(enState('ph902', { due: '2026-12-01' }));
    renderWith(s, <RoundScreen lang="en" query={{ src: 'due' }} />);
    await screen.findByText(/說出口 ·|聽懂 ·/);
    for (let i = 0; i < 2; i += 1) {
      click('看答案');
      click(/^✓/);
    }
    expect(await screen.findByRole('heading', { name: /2 題/ })).toBeTruthy();
    await waitFor(async () => expect((await s.storage.listRounds('en'))[0]).toMatchObject({ source: 'due', total: 2, correct: 2 }));
    expect(new Set((await s.storage.listRounds('en'))[0]?.drills)).toEqual(new Set(['en.chunk', 'en.listen']));
    // 兩種題都有：結算頁改標的那一行兩種都說到。
    expect(screen.getByText('按錯的可以在這裡改：說出來、聽懂的標「會」，沒有的標「弱」。')).toBeTruthy();
  });
});

describe('英文的聽讀：用英文說大意，換你說只給情境', () => {
  it('第一次：聽 → 用英文說說大意 → 讀（點一行看中文和說明）→ 再聽', async () => {
    const s = services();
    renderWith(s, <TodayScreen lang="en" />);
    expect(await screen.findByText('第一次：聽、讀、再聽。')).toBeTruthy();
    expect(stepTitle()).toBe('1／4 先聽一遍');
    click('▶ 聽一遍');
    // 連播：七行都排進去了。
    expect(s.speech.spoken).toHaveLength(7);
    click('下一步');
    expect(stepTitle()).toBe('2／4 說說大意');
    expect(screen.getByText('先不看字，用英文說說看：這一篇在講什麼？說不完整沒關係，說了再看原文。')).toBeTruthy();
    click('說了，看原文');
    expect(stepTitle()).toBe('3／4 讀一遍');
    expect(screen.getByText('看著字讀一遍。點一行看它的中文和說明；每一行可以再聽一次。')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'What' })[0] as HTMLElement);
    const gloss = document.querySelector('.tgloss');
    expect(gloss?.textContent).toBe('聽起來不好受。怎麼說呢？備註：What makes you say that? 比 Why? 軟。');
    click('讀完了，再聽一遍');
    expect(stepTitle()).toBe('4／4 再聽一遍');
    click('聽完了');
    await waitFor(async () => expect(await logOf(s, 'tx901')).toEqual([{ day: TODAY, stage: 'first' }]));
  });

  it('第三步是說一句：用的是文章指定的那一行和提示', async () => {
    const s = services();
    await seen(s, 'tx901', [{ day: TODAY, stage: 'first' }]);
    renderWith(s, <TodayScreen lang="en" />);
    expect(await screen.findByText('Oh? How did it go?')).toBeTruthy();
    expect(screen.getByText('提示：換成你的學生上週說過的一件事，追問結果。')).toBeTruthy();
    click('說了');
    await waitFor(async () => expect(await logOf(s, 'tx901')).toEqual([{ day: TODAY, stage: 'first', said: true }]));
  });

  it('第二次：聽一遍，再換你說；預設當老師（A），輪到自己只給情境', async () => {
    const s = services();
    await seen(s, 'tx901', [{ day: '2026-12-23', stage: 'first', said: true }]);
    renderWith(s, <TodayScreen lang="en" />);
    expect(await screen.findByText('第二次：這次只聽。')).toBeTruthy();
    click('▶ 聽一遍');
    click('下一步');
    expect(stepTitle()).toBe('2／2 你來說');
    expect(screen.getByText(/輪到自己時只給情境/)).toBeTruthy();
    expect(screen.getByRole('group', { name: '我是哪個說話者' }).querySelector('[aria-pressed="true"]')?.textContent).toBe('A');
    const before = s.speech.spoken.length;
    click('開始');
    // 第一句就是老師的：沒有要自動播的，畫面上是情境。
    expect(s.speech.spoken).toHaveLength(before);
    expect(document.querySelector('.tline.mine .tbody')?.textContent).toBe('開場：問學生這週過得怎麼樣。');
    click('看答案');
    expect(spokenTexts(s).at(-1)).toBe('So, how was your week?');
    expect(document.querySelector('.tline.mine .ttext')?.textContent).toBe('So, how was your week?');
    expect(document.querySelector('.tline.mine .tzh')?.textContent).toBe('這週過得怎麼樣？');
  });
});

describe('英文的文章清單和一篇文章', () => {
  it('清單照類型分組：教課、開會；說明寫的是點一行看中文和說明', async () => {
    const s = services();
    renderWith(s, <TextsScreen lang="en" />);
    expect(await screen.findByText('這週過得怎麼樣')).toBeTruthy();
    expect(Array.from(document.querySelectorAll('.group-head')).map((h) => h.textContent)).toEqual(['教課2 篇', '開會1 篇']);
    expect(screen.getByText(/點一行看它的中文和說明/)).toBeTruthy();
    // 沒有字表，所以不標可理解度。
    expect(document.querySelector('.pill')).toBeNull();
  });

  it('讀一篇：點一個字看到那一行的中文，不說沒有個別的註解', async () => {
    const s = services();
    renderWith(s, <TextScreen lang="en" id="tx903" query={{}} />);
    fireEvent.click(await screen.findByRole('button', { name: 'launch' }));
    expect(document.querySelector('.tgloss')?.textContent).toBe('所以上線排在三月。');
  });
});

describe('英文首頁', () => {
  it('兩個練習各列一組，可以照類型挑；沒有句子庫、文法卡、週計畫的入口', async () => {
    const s = services();
    renderWith(s, <LangHome lang="en" />);
    expect(await screen.findByRole('heading', { name: '英文' })).toBeTruthy();
    expect(screen.getByRole('region', { name: '說出口' })).toBeTruthy();
    expect(screen.getByRole('region', { name: '聽懂' })).toBeTruthy();
    const chunk = screen.getByRole('region', { name: '說出口' });
    expect(Array.from(chunk.querySelectorAll('a.list-row .grow')).map((el) => el.textContent)).toEqual(['全部', '教課', '開會']);
    expect(screen.queryByText('句子庫')).toBeNull();
    expect(screen.queryByText('文法卡')).toBeNull();
    expect(screen.queryByText('週計畫')).toBeNull();
    // 說出口的題數：六個說法。
    expect(EN_CHUNKS).toHaveLength(6);
    expect(chunk.textContent).toContain('0／6');
  });
});

// 英文的對話每個人一個聲音（docs/ARCHITECTURE.md 23.7）：使用者當的那個人（教課的對話是老師）用主要的聲音，
// 對方用站從別的人聲裡挑的那一個。這份假清單裡主要的是 Daniel（英式），再來是 Samantha、Karen。
describe('英文的聲音：對話裡每個人一個聲音', () => {
  it('說出口：對方那一句是另一個聲音，示範（使用者要說的）是主要的聲音；再念一次也是', async () => {
    const s = services();
    await s.storage.setItemState(enState('k901', { due: '2026-12-01', variants: { u1: { at: '2026-12-20', ok: true } } }));
    renderWith(s, <RoundScreen lang="en" query={{ drill: 'en.chunk', ids: 'k901' }} />);
    await screen.findByRole('button', { name: '▶ 聽' });
    click('▶ 聽');
    click('▶ 再聽一次');
    click('看答案');
    click('再念一次');
    expect(s.speech.spoken.map((u) => [u.text, u.voice])).toEqual([
      ['I had my presentation yesterday.', 'Samantha'],
      ['I had my presentation yesterday.', 'Samantha'],
      ['Oh, right! How did it go?', 'Daniel'],
      ['Oh, right! How did it go?', 'Daniel'],
    ]);
    // 每一句的語言都是英式英文：換的只是聲音。
    expect(new Set(s.speech.spoken.map((u) => u.lang))).toEqual(new Set(['en-GB']));
  });

  it('上一題按完接著出來的那一句（排在後面念的）也是對方的聲音', async () => {
    const s = services();
    await s.storage.setItemState(enState('k901', { due: '2026-12-01', variants: { u1: { at: '2026-12-20', ok: true } } }));
    await s.storage.setItemState(enState('k902', { due: '2026-12-01', variants: { u1: { at: '2026-12-20', ok: true } } }));
    renderWith(s, <RoundScreen lang="en" query={{ drill: 'en.chunk', ids: 'k901,k902' }} />);
    await screen.findByRole('button', { name: '▶ 聽' });
    click('▶ 聽');
    click('看答案');
    click('✓ 說出來了');
    expect(spokenVoices(s)).toEqual(['Samantha', 'Daniel', 'Samantha']);
  });

  it('聽一遍（連播）：老師的行是主要的聲音，學生的行是另一個', async () => {
    const s = services();
    renderWith(s, <TodayScreen lang="en" />);
    await screen.findByText('第一次：聽、讀、再聽。');
    click('▶ 聽一遍');
    expect(spokenVoices(s)).toEqual(['Daniel', 'Samantha', 'Daniel', 'Samantha', 'Daniel', 'Samantha', 'Daniel']);
  });

  it('讀一篇，一行一行播：三個人三個聲音，使用者當的那個人（這一篇是 B）是主要的聲音', async () => {
    const s = services();
    renderWith(s, <TextScreen lang="en" id="tx903" query={{}} />);
    await screen.findByRole('button', { name: '播第 1 句' });
    for (const n of [1, 2, 3, 4]) click(`播第 ${n} 句`);
    expect(s.speech.spoken.map((u) => [u.text, u.voice])).toEqual([
      ['So the launch is planned for March.', 'Samantha'],
      ['March is fine for us.', 'Karen'],
      ['Sorry, can I just jump in here?', 'Daniel'],
      ['Sure, go ahead.', 'Samantha'],
    ]);
    click('▶ 連播');
    expect(spokenVoices(s).slice(4)).toEqual(['Samantha', 'Karen', 'Daniel', 'Samantha', 'Daniel']);
  });

  it('換你說：自動播的對方是另一個聲音；看答案念的是自己那一句，主要的聲音', async () => {
    const s = services();
    await seen(s, 'tx901', [{ day: '2026-12-23', stage: 'first', said: true }]);
    renderWith(s, <TodayScreen lang="en" />);
    await screen.findByText('第二次：這次只聽。');
    click('▶ 聽一遍');
    click('下一步');
    const before = s.speech.spoken.length;
    click('開始');
    click('看答案');
    click('下一句');
    expect(s.speech.spoken.slice(before).map((u) => [u.text, u.voice])).toEqual([
      ['So, how was your week?', 'Daniel'],
      ['Busy. We had a big meeting on Monday.', 'Samantha'],
    ]);
  });

  it('第三步「聽這一句」：那一行是誰的就用誰的聲音', async () => {
    const s = services();
    await seen(s, 'tx901', [{ day: TODAY, stage: 'first' }]);
    renderWith(s, <TodayScreen lang="en" />);
    await screen.findByText('Oh? How did it go?');
    click('▶ 聽這一句');
    expect(s.speech.spoken).toEqual([{ text: 'Oh? How did it go?', lang: 'en-GB', rate: 1, voice: 'Daniel' }]);
  });

  it('使用者自己選了別的聲音當主要的：對方讓開，換成名單上的下一個', async () => {
    const s = services();
    await s.storage.patchSettings({ voices: { en: 'Samantha' } });
    renderWith(s, <TodayScreen lang="en" />);
    await screen.findByText('第一次：聽、讀、再聽。');
    click('▶ 聽一遍');
    expect(spokenVoices(s).slice(0, 2)).toEqual(['Samantha', 'Daniel']);
  });

  it('這台裝置英文只有一個人聲：每一行都是它，不會拿機械聲來當對方', async () => {
    const one: MockVoice[] = [
      { name: 'Daniel', lang: 'en-GB' },
      { name: 'Eddy (英文（英國）)', lang: 'en-GB' },
      { name: 'Albert', lang: 'en-US' },
    ];
    const s = makeServices({ voices: one, overrides: { content: enContent() } });
    renderWith(s, <TodayScreen lang="en" />);
    await screen.findByText('第一次：聽、讀、再聽。');
    click('▶ 聽一遍');
    expect(new Set(spokenVoices(s))).toEqual(new Set(['Daniel']));
  });

  it('德文的對話照舊：兩個說話者同一個聲音', async () => {
    const s = makeServices({ overrides: { content: deContent() } });
    renderWith(s, <TextScreen lang="de" id="tx001" query={{}} />);
    await screen.findByRole('button', { name: '▶ 連播' });
    click('▶ 連播');
    click('播第 2 句');
    expect(s.speech.spoken.length).toBeGreaterThan(5);
    expect(new Set(spokenVoices(s))).toEqual(new Set(['Anna']));
  });
});

describe('設定：英文的聲音', () => {
  async function settings(s: TestServices) {
    renderWith(s, <Settings />);
    await waitFor(async () => expect((await s.storage.getSettings()).voices.en).toBeTruthy());
    return (await screen.findByRole('combobox', { name: '英文的聲音' })) as HTMLSelectElement;
  }

  it('預設是照名字挑的英式人聲；清單裡機械聲排到後面；試聽念英文', async () => {
    const s = services();
    const select = await settings(s);
    expect((await s.storage.getSettings()).voices.en).toBe('Daniel');
    await waitFor(() => expect(select.value).toBe('Daniel'));
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual([
      'Daniel（en-GB）',
      'Samantha（en-US）',
      'Samantha（en-US）',
      'Karen（en-AU）',
      'Eddy (英文（英國）)（en-GB）（機械聲）',
      'Flo (英文（英國）)（en-GB）（機械聲）',
      'Albert（en-US）（機械聲）',
    ]);
    const row = select.closest('div.stack') as HTMLElement;
    fireEvent.click(row.querySelector('button') as HTMLElement);
    expect(s.speech.spoken.at(-1)).toMatchObject({ lang: 'en-GB', voice: 'Daniel', text: "Hello! Shall we get started? Take your time, there's no rush." });
  });

  it('底下寫對話裡其他人的聲音；德文那一列沒有這一行', async () => {
    const s = services();
    const select = await settings(s);
    const row = select.closest('div.stack') as HTMLElement;
    expect(row.textContent).toContain('對話裡其他人的聲音：Samantha、Karen。');
    const german = screen.getByRole('combobox', { name: '德文的聲音' }).closest('div.stack') as HTMLElement;
    expect(german.textContent).not.toContain('對話裡');
    // 換了主要的聲音，那一行跟著換：Daniel 空出來了，排在最前面。
    fireEvent.change(select, { target: { value: 'Karen' } });
    await waitFor(() => expect(row.textContent).toContain('對話裡其他人的聲音：Daniel、Samantha。'));
  });

  it('這台裝置有英式的女聲：主要的聲音是她，對方先用英式的男聲，聽得出是另一個人', async () => {
    const voices: MockVoice[] = [
      { name: 'Arthur', lang: 'en-GB' },
      { name: 'Daniel', lang: 'en-GB' },
      { name: 'Martha', lang: 'en-GB' },
      { name: 'Samantha', lang: 'en-US' },
    ];
    const s = makeServices({ voices, overrides: { content: enContent() } });
    const select = await settings(s);
    await waitFor(() => expect(select.value).toBe('uri:Martha'));
    expect((select.closest('div.stack') as HTMLElement).textContent).toContain('對話裡其他人的聲音：Daniel、Samantha。');
  });

  it('只有一個英文人聲：寫明對話裡每個人都是同一個聲音，以及到哪裡再下載一個', async () => {
    const s = makeServices({ voices: [{ name: 'Daniel', lang: 'en-GB' }, { name: 'Albert', lang: 'en-US' }], overrides: { content: enContent() } });
    const select = await settings(s);
    const row = select.closest('div.stack') as HTMLElement;
    expect(row.textContent).toContain('這台裝置上英文只有一個人聲，所以對話裡每個人都是同一個聲音。');
    expect(row.textContent).toContain('再下載一個英文的聲音');
  });

  it('英文只有機械聲：只說明怎麼下載人聲，不另外寫對話的那一行', async () => {
    const s = makeServices({ voices: [{ name: 'Eddy (英文（英國）)', lang: 'en-GB' }], overrides: { content: enContent() } });
    renderWith(s, <Settings />);
    expect(await screen.findByText(/這台裝置上英文只有機械聲/)).toBeTruthy();
    expect(document.body.textContent).not.toContain('對話裡');
  });
});

describe('首頁：排到英文的那一天', () => {
  async function home(s: TestServices) {
    renderWith(s, <Home />);
    await screen.findByRole('heading', { name: /^今天：/ });
    await waitFor(() => expect(document.querySelector('.today-pending')).toBeNull());
  }
  const steps = () =>
    Array.from(document.querySelectorAll('.steps .step')).map((li) => {
      const [mark, label, heard] = Array.from(li.children).map((el) => el.textContent ?? '');
      return `${mark} ${label}${heard}`;
    });
  const all = (options: Parameters<typeof makeServices>[0] = {}) => services({ ...options, overrides: { content: threeContent(), ...options.overrides } });

  it('第一天：還沒有聽讀過任何一篇，所以沒有題可出；那一顆按鈕直接帶去聽今天這一篇', async () => {
    const s = all();
    await s.storage.patchSettings({ schedule: { '3': 'en' } });
    await home(s);
    expect(screen.getByRole('heading', { name: '今天：英文' })).toBeTruthy();
    expect(steps()).toEqual(['✓ 沒有到期（做完了）', '② 聽讀〈這週過得怎麼樣〉（還沒做）', '③ 說一句（還沒做）']);
    expect(document.querySelectorAll('.today .btn.pri')).toHaveLength(1);
    expect(screen.getByRole('link', { name: '接著聽今天這一篇' }).getAttribute('href')).toBe('#/en/today');
    // 今天什麼都還沒做：不說「今天算數了」。這週那一格也還沒有紀錄。
    expect(screen.queryByText('今天算數了。')).toBeNull();
    expect(screen.queryByText('今天做完了。')).toBeNull();
    // 有語言包了：不是舊頁面。
    expect(document.querySelector('.today')?.textContent).not.toContain('舊頁面');
  });

  it('聽讀過一篇的隔天起：那一篇的說法進複習，三步是複習、聽讀、說一句', async () => {
    const s = all();
    await s.storage.patchSettings({ schedule: { '3': 'en' } });
    await seen(s, 'tx901', [{ day: '2026-12-29', stage: 'first', said: true }]);
    await home(s);
    // tx901 帶四題（三個說法、一個聽得懂就好的句子），新題一輪最多三題。
    // 昨天聽讀過的那一篇，今天是第二次：只聽。
    expect(steps()).toEqual(['① 複習 3 題（還沒做）', '② 只聽〈這週過得怎麼樣〉（還沒做）', '③ 說一句（還沒做）']);
    expect(screen.getByRole('link', { name: '開始' }).getAttribute('href')).toBe('#/en/round?src=due&path=1');
    expect(screen.queryByText('今天算數了。')).toBeNull();
  });

  it('今天才聽讀的那一篇：它的說法明天才進來，今天的第一步還是沒有題', async () => {
    const s = all();
    await s.storage.patchSettings({ schedule: { '3': 'en' } });
    await seen(s, 'tx901', [{ day: TODAY, stage: 'first' }]);
    await home(s);
    expect(steps()).toEqual(['✓ 沒有到期（做完了）', '✓ 聽讀〈這週過得怎麼樣〉（做完了）', '③ 說一句（還沒做）']);
    expect(screen.getByRole('link', { name: '接著說一句' }).getAttribute('href')).toBe('#/en/today');
    // 聽讀做了，今天有紀錄了：這時候才說「今天算數了」。
    expect(screen.getByText('今天算數了。')).toBeTruthy();
  });

  it('語言那幾列：英文那一列連到英文首頁，名字後面寫上次是幾天前，第二行是今天的下一步', async () => {
    const s = all();
    await seen(s, 'tx901', [{ day: '2026-12-28', stage: 'first' }]);
    await home(s);
    const row = document.querySelectorAll('.lang-row')[2] as Element;
    expect(row.getAttribute('href')).toBe('#/en');
    expect(row.getAttribute('target')).toBeNull();
    expect(row.querySelector('.lang-since')?.textContent).toBe('2 天前');
    // 週表是空的（彈性日），英文照樣有完整的三步：那一篇前天聽讀過，它的說法今天進複習。
    await waitFor(() => expect(row.querySelector('.lang-next')?.textContent).toBe('下一步：複習 3 題'));
    expect(row.querySelector('.lang-tag')?.textContent).toBe('開始');
  });
});

describe('英文首頁：還沒有題目的練習、新題什麼時候進來', () => {
  it('「聽懂」一題都沒有的時候不列出來（第一批教課的內容沒有小句子）', async () => {
    const s = makeServices({ overrides: { content: enContent(enLoaded(EN_META, EN_CHUNKS, [])) } });
    renderWith(s, <LangHome lang="en" />);
    expect(await screen.findByRole('region', { name: '說出口' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: '聽懂' })).toBeNull();
    expect(document.body.textContent).not.toContain('0／0');
  });

  it('第一天沒有題：語言首頁的第一步寫明新題要等那一篇聽讀過，按鈕直接帶去聽讀；讀與聽寫的是點一行看中文和說明', async () => {
    const s = services();
    renderWith(s, <LangHome lang="en" />);
    await screen.findByRole('heading', { name: '英文' });
    const today = screen.getByRole('region', { name: '今天可以做的' });
    const first = today.querySelector('.step') as Element;
    expect(first.classList.contains('done')).toBe(true);
    expect(first.querySelector('.step-label')?.textContent).toBe('沒有到期');
    expect(first.querySelector('.step-detail')?.textContent).toBe('聽讀過一篇之後，隔天起才有題');
    expect(within(today).getByRole('link', { name: '接著聽今天這一篇' }).getAttribute('href')).toBe('#/en/today?back=lang');
    // 今天什麼都還沒做：不說「今天算數了」。
    expect(within(today).queryByText('今天算數了。')).toBeNull();
    expect(screen.getByRole('region', { name: '讀與聽' }).querySelector('p')?.textContent).toBe(
      '短文和對話。每行可以播，點一行看中文和說明；也可以重述，或在對話裡當其中一個人。',
    );
  });

  it('計畫頁的複習那一塊寫明一輪怎麼出、新題要等那一篇聽讀過（原本寫在語言首頁）', async () => {
    const s = services();
    renderWith(s, <PlanScreen lang="en" />);
    const review = await screen.findByRole('region', { name: '複習' });
    const notes = Array.from(review.querySelectorAll('.plan-note')).map((el) => el.textContent);
    expect(notes).toEqual([
      '今天的複習一輪最多 10 題：到期的題目混合出，核心集的先出。新題一輪最多 3 題。',
      '一篇聽讀過之後，隔天起那一篇的新題才會進來。',
      '穩了：隔了一週再考還答對的。還沒見過：核心集裡還沒出過的。',
    ]);
    // 英文沒有週計畫：最下面沒有那一塊。
    expect(document.querySelector('details.old-plan')).toBeNull();
  });

  it('德文的那幾段字照舊：新題不用等聽讀；讀與聽寫的是點字看註解', async () => {
    const s = makeServices({ overrides: { content: deContent() } });
    const home = renderWith(s, <LangHome lang="de" />);
    await screen.findByRole('heading', { name: '德文' });
    expect(screen.getByRole('region', { name: '讀與聽' }).querySelector('p')?.textContent).toBe(
      '短文和對話。每行可以播，點字看註解；也可以重述，或在對話裡當其中一個人。',
    );
    home.unmount();
    renderWith(s, <PlanScreen lang="de" />);
    const review = await screen.findByRole('region', { name: '複習' });
    expect(review.textContent).toContain('今天的複習一輪最多 10 題：到期的題目混合出，核心集的先出。新題一輪最多 3 題。');
    expect(review.textContent).not.toContain('聽讀過之後');
  });

  it('從語言首頁開一輪今天的複習、還沒有題：寫明新題要等那一篇聽讀過', async () => {
    const s = services();
    renderWith(s, <RoundScreen lang="en" query={{ src: 'due' }} />);
    expect(await screen.findByText('今天沒有到期的題目。一篇聽讀過之後，隔天起那一篇的新題才會進來。')).toBeTruthy();
    expect(screen.getByRole('link', { name: '回英文' }).getAttribute('href')).toBe('#/en');
  });
});

describe('英文首頁：單元配的影片', () => {
  it('單元有配站外的影片：列在「網路上的資源」的那一組裡（英文的第三步是說一句，今天的路不會去開它）', async () => {
    const texts = EN_TEXTS.map((t) => (t.id === 'tx902' ? { ...t, out: { title: '一支講怎麼交代活動的短片（測試）', url: 'https://www.youtube.com/watch?v=test0000002' } } : t));
    const s = makeServices({ overrides: { content: enContent(enLoaded(), { text: texts }) } });
    renderWith(s, <LangHome lang="en" />);
    const region = await screen.findByRole('region', { name: '網路上的資源' });
    const videos = region.querySelector('details') as HTMLDetailsElement;
    expect(videos.querySelector('summary')?.textContent).toBe('每個單元配的影片1 支');
    expect(within(videos).getByRole('link', { name: '一支講怎麼交代活動的短片（測試）' }).getAttribute('href')).toBe('https://www.youtube.com/watch?v=test0000002');
    expect(within(videos).getByText('交代一個活動')).toBeTruthy();
  });

  it('沒有任何單元配影片、也沒有寫資源：沒有那一區', async () => {
    const s = services();
    renderWith(s, <LangHome lang="en" />);
    await screen.findByRole('heading', { name: '英文' });
    expect(screen.queryByRole('region', { name: '網路上的資源' })).toBeNull();
  });
});

describe('文章清單照類型分組，只給每一篇都標了類型的語言', () => {
  it('德文有一篇文章剛好標了動詞分組的名字（labels.sets 的 core）：清單照舊照難度分級', async () => {
    const texts = DE_TEXTS.map((t, i) => (i === 0 ? { ...t, sets: ['core'] } : t));
    const de = deContent();
    const s = makeServices({ overrides: { content: { load: (lang) => de.load(lang), loadItems: async (lang, type) => (type === 'text' ? texts : de.loadItems(lang, type)) } } });
    renderWith(s, <TextsScreen lang="de" />);
    await screen.findByText(DE_TEXTS[0]?.title ?? '');
    const heads = Array.from(document.querySelectorAll('.group-head')).map((h) => h.textContent ?? '');
    expect(heads.some((h) => h.includes('五核心'))).toBe(false);
    expect(heads.some((h) => h.startsWith('第一級'))).toBe(true);
  });
});
