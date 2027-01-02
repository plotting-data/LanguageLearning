import { fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { readTextLog } from '../../core/reading';
import { FRENCH_VOICES, GERMAN_VOICES, createMockSpeech } from '../../speech/mock';
import { createTts } from '../../speech/tts';
import { state } from '../../storage/contract';
import { deContent } from '../../test/de-pack';
import { FR_PHRASES, FR_TEXTS, bothContent, frContent } from '../../test/fr-pack';
import type { ContentService } from '../services/content';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { Home } from './Home';
import { LangHome } from './LangHome';
import { RoundScreen } from './Round';
import { Settings } from './Settings';
import { TextScreen, TextsScreen } from './Texts';
import { TodayScreen } from './Today';

// 法文在站上的三步，從畫面走一遍：
//   ① 複習是先聽再看（共用的先播音再作答）；② 聽讀那一段前面有大意，都不用開口；③ 去看一段。
// 固定的時鐘是 2026-12-30（週三）。語言包定義是真的那一份，內容是編的小份假資料（src/test/fr-pack.ts）。
// 假語音的清單照蘋果裝置的樣子：法文最前面是那一組機械聲。

const TODAY = '2026-12-30';
const VOICES = [...GERMAN_VOICES, ...FRENCH_VOICES];

function services(options: Parameters<typeof makeServices>[0] = {}): TestServices {
  return makeServices({ voices: VOICES, ...options, overrides: { content: bothContent(), ...options.overrides } });
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const spokenTexts = (s: TestServices) => s.speech.spoken.map((u) => u.text);
const primary = () => Array.from(document.querySelectorAll('main .btn.pri, .stack .btn.pri')).map((b) => b.textContent?.trim());
const stepTitle = () => {
  const el = document.querySelector('.path-step');
  const count = el?.querySelector('.path-count')?.textContent?.trim() ?? '';
  return `${count} ${(el?.textContent ?? '').replace(count, '').trim()}`;
};

async function logOf(s: TestServices, id: string) {
  return readTextLog((await s.storage.getPackState('fr', 'text', id))?.value).seen;
}
async function seen(s: TestServices, id: string, entries: unknown[]) {
  await s.storage.setPackState({ lang: 'fr', kind: 'text', id, value: { seen: entries }, updatedAt: `${TODAY}T08:30:00.000Z` });
}
/** 今天已經做完一輪法文的複習。 */
async function reviewed(s: TestServices) {
  await s.storage.saveRound({ id: 'r-fr', lang: 'fr', at: `${TODAY}T08:00:00.000Z`, day: TODAY, source: 'due', scopeLabel: '今天的複習', drills: ['fr.listen'], total: 2, correct: 2, itemIds: ['ph001', 'ph002'] });
}

describe('法文的複習：先聽，再看', () => {
  async function round(s: TestServices) {
    await s.storage.patchSettings({ schedule: { '3': 'fr' } });
    renderWith(s, <RoundScreen lang="fr" query={{ src: 'due', path: '1' }} />);
    await screen.findByRole('button', { name: '▶ 聽' });
  }
  /** 現在這一題是哪一個（從念過的最後一句找回來）。 */
  const phraseOf = (text: string | undefined) => FR_PHRASES.find((p) => p.text === text);

  it('一輪的第一題：聲音不會自己出來，畫面上沒有字；按「聽」才念，用的是照名字挑的聲音', async () => {
    const s = services();
    await round(s);
    expect(s.speech.spoken).toEqual([]);
    expect(document.querySelector('input:not(.round-keeper), textarea')).toBeNull();
    for (const p of FR_PHRASES.slice(0, 2)) expect(screen.queryByText(p.text)).toBeNull();

    click('▶ 聽');
    expect(s.speech.spoken).toHaveLength(1);
    const first = s.speech.spoken[0];
    expect(first).toMatchObject({ lang: 'fr-FR', voice: 'Thomas' });
    expect(['Ça va ?', 'Je sais pas.']).toContain(first?.text);
    // 念了也還是沒有字。
    expect(screen.queryByText(first?.text as string)).toBeNull();
  });

  it('看答案：再念一次，看到字和意思；按完聽懂了沒，下一題的聲音自己接著出來', async () => {
    const s = services();
    await round(s);
    click('▶ 聽');
    const one = phraseOf(s.speech.spoken[0]?.text);
    click('看答案');
    expect(spokenTexts(s)).toEqual([one?.text, one?.text]);
    expect(screen.getByText(one?.text as string).getAttribute('lang')).toBe('fr');
    expect(screen.getByText(one?.zh as string)).toBeTruthy();

    click('✓ 聽懂了');
    // 同一個點擊裡接著念下一題：不用再按「聽」。
    expect(s.speech.spoken).toHaveLength(3);
    const two = phraseOf(s.speech.spoken[2]?.text);
    expect(two?.id).not.toBe(one?.id);
    expect(screen.queryByText(two?.text as string)).toBeNull();
    expect(screen.getByRole('button', { name: '▶ 再聽一次' })).toBeTruthy();
    expect(primary()).toEqual(['看答案']);
    // 第一題的狀態記在 read 那一軸。
    await waitFor(async () => expect(await s.storage.getItemStates('fr')).toMatchObject([{ itemId: one?.id, axis: 'read', status: 'known' }]));
  });

  it('口語的樣子和備註：看答案時顯示', async () => {
    const s = services();
    // 從語言首頁指定只練這一個：Je sais pas.
    renderWith(s, <RoundScreen lang="fr" query={{ drill: 'fr.listen', ids: 'ph002' }} />);
    await screen.findByRole('button', { name: '▶ 聽' });
    click('看答案');
    expect(screen.getByText('Je sais pas.')).toBeTruthy();
    expect(screen.getByText('口語：完整的寫法是 Je ne sais pas。')).toBeTruthy();
    expect(screen.getByText('口語裡 ne 常常不說。')).toBeTruthy();
  });

  it('做完一輪：結算頁寫今天算數了，主要的按鈕是接著聽今天這一篇', async () => {
    const s = services();
    await round(s);
    for (let i = 0; i < 2; i++) {
      click('看答案');
      click('✓ 聽懂了');
    }
    expect(await screen.findByText('今天算數了。')).toBeTruthy();
    expect(screen.getByRole('heading', { name: '這一輪都是新題，共 2 題' })).toBeTruthy();
    expect(screen.getByText(/按錯的可以在這裡改/)).toBeTruthy();
    expect(screen.queryByText(/打錯字/)).toBeNull();
    expect(screen.getByRole('link', { name: '接著聽今天這一篇' }).getAttribute('href')).toBe('#/fr/today');
    await waitFor(async () => expect(await s.storage.listRounds('fr')).toMatchObject([{ source: 'due', total: 2, correct: 2, drills: ['fr.listen'] }]));
    expect((await s.storage.listAttempts({ lang: 'fr' })).map((a) => a.typed)).toEqual(['', '']);
  });

  it('新題第一次沒聽懂：說明第一次不算，這一輪最後再問一次，那一題的聲音也自己出來', async () => {
    const s = services();
    await round(s);
    click('看答案');
    click('✗ 沒聽懂');
    expect(await screen.findByText('上一題是新題，第一次不算。這一輪的最後會再問一次。')).toBeTruthy();
    expect(document.querySelector('.round-count')?.textContent?.replace(/\s/g, '')).toBe('2／3');
    click('看答案');
    click('✓ 聽懂了');
    expect(await screen.findByText('剛剛的新題，再問一次。')).toBeTruthy();
    // 再問的那一題：聲音是引擎接著播的，畫面是聽過、還沒看答案的樣子。
    expect(screen.getByRole('button', { name: '▶ 再聽一次' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '看答案' })).toBeTruthy();
  });

  it('「答完念一次正解」關掉：題目的聲音照播，看答案時不再念', async () => {
    const s = services();
    await s.storage.patchSettings({ speakAnswer: false });
    await round(s);
    click('▶ 聽');
    click('看答案');
    expect(s.speech.spoken).toHaveLength(1);
    click('✓ 聽懂了');
    expect(s.speech.spoken).toHaveLength(2);
  });

  it('這台裝置沒有法文語音：說明聽不到，照樣可以按看答案用看的', async () => {
    const s = services({ voices: GERMAN_VOICES });
    await round(s);
    click('▶ 聽');
    expect(s.speech.spoken).toEqual([]);
    expect(await screen.findByText(/這台裝置沒有法文語音，所以聽不到這一題。.*在那之前按「看答案」用看的。/)).toBeTruthy();
    // 沒念出去就不寫「聽到了什麼？」，按鈕也還是「聽」。
    expect(screen.getByText('按「聽」，先不看字。')).toBeTruthy();
    expect(screen.queryByText('聽到了什麼？想好了再看答案。')).toBeNull();
    expect(screen.getByRole('button', { name: '▶ 聽' })).toBeTruthy();
    click('看答案');
    expect(document.querySelector('.listen-answer')).toBeTruthy();
    // 下一題也一樣：引擎沒有念出去，畫面不會當成播過了。
    click('✓ 聽懂了');
    expect(s.speech.spoken).toEqual([]);
    expect(screen.getByRole('button', { name: '▶ 聽' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '▶ 再聽一次' })).toBeNull();
    expect(screen.getByText('按「聽」，先不看字。')).toBeTruthy();
  });

  it('瀏覽器根本不能念：也要說明，不會寫「聽到了什麼？」', async () => {
    const mute = createMockSpeech(VOICES);
    const s = services({ overrides: { tts: createTts({ ...mute.env, synth: undefined, createUtterance: undefined }) } });
    await round(s);
    click('▶ 聽');
    expect(await screen.findByText('這個瀏覽器不能念出聲音，所以聽不到這一題。按「看答案」用看的。')).toBeTruthy();
    expect(screen.getByText('按「聽」，先不看字。')).toBeTruthy();
    expect(screen.queryByText(/這台裝置沒有法文語音/)).toBeNull();
    click('看答案');
    expect(document.querySelector('.listen-answer')).toBeTruthy();
  });

  it('做完最後一題進結算頁：不出聲', async () => {
    const s = services();
    await round(s);
    click('▶ 聽');
    click('看答案');
    click('✓ 聽懂了');
    click('看答案');
    const before = s.speech.spoken.length;
    click('✓ 聽懂了');
    expect(await screen.findByText('今天算數了。')).toBeTruthy();
    // 最後一題按完沒有下一題可以念。
    expect(s.speech.spoken).toHaveLength(before);
  });

  it('只重測錯題：新的一輪的第一題不會自己出聲，要自己按「聽」', async () => {
    const s = services();
    await round(s);
    // 第一題沒聽懂（新題，最後再問一次）→ 第二題聽懂 → 再問的那一題還是沒聽懂。
    click('看答案');
    click('✗ 沒聽懂');
    click('看答案');
    click('✓ 聽懂了');
    click('看答案');
    click('✗ 沒聽懂');
    const retest = await screen.findByRole('button', { name: /只重測錯題（1 題）/ });
    const before = s.speech.spoken.length;
    fireEvent.click(retest);
    // 重測的第一題：還沒聽過的樣子，聲音沒有自己出來。
    expect(await screen.findByRole('button', { name: '▶ 聽' })).toBeTruthy();
    expect(screen.getByText('按「聽」，先不看字。')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '▶ 再聽一次' })).toBeNull();
    expect(s.speech.spoken).toHaveLength(before);
    click('▶ 聽');
    expect(s.speech.spoken).toHaveLength(before + 1);
  });

  it('沒有計時、倒數，也沒有那幾個字', async () => {
    const s = services();
    await round(s);
    expect(document.querySelector('progress, meter, [role="timer"]')).toBeNull();
    expect(document.body.textContent ?? '').not.toMatch(/落後|逾期|補|秒|streak|XP/i);
  });
});

describe('法文的聽讀：前面有大意，都不用開口', () => {
  it('第一次：先讀大意，再聽、說大意、讀、再聽；走完記一筆', async () => {
    const s = services();
    renderWith(s, <TodayScreen lang="fr" />);
    expect(await screen.findByRole('heading', { name: '在咖啡館' })).toBeTruthy();
    expect(screen.getByText('第一次：先讀大意，再聽、讀、再聽。')).toBeTruthy();

    // 1. 先讀大意：三句都看得到，對話還看不到。
    expect(stepTitle()).toBe('1／5 先讀大意');
    expect(document.querySelectorAll('.tline')).toHaveLength(3);
    expect(document.querySelector('.tlines')?.textContent).toContain('Une cliente est dans un café.');
    expect(screen.queryByText(/Bonjour/)).toBeNull();
    // 點一個和英文長得像的字：註解提醒念法不一樣，可以單獨聽這個字。
    fireEvent.click(screen.getAllByRole('button', { name: 'cliente' })[0] as HTMLElement);
    expect(screen.getByText('un client／une cliente')).toBeTruthy();
    expect(screen.getByText(/像英文的 client，念法不一樣。/)).toBeTruthy();
    click('聽 cliente 怎麼念');
    expect(s.speech.spoken.at(-1)).toMatchObject({ text: 'cliente', lang: 'fr-FR' });
    // 每一句可以聽。
    click('播大意第 1 句');
    expect(s.speech.spoken.at(-1)?.text).toBe('Une cliente est dans un café.');
    click('讀好了，聽那一段');

    // 2. 聽：原文遮住。
    expect(stepTitle()).toBe('2／5 先聽一遍');
    expect(screen.queryByText(/Bonjour/)).toBeNull();
    const before = s.speech.spoken.length;
    click('▶ 聽一遍');
    expect(spokenTexts(s).slice(before)).toEqual(FR_TEXTS[0]?.lines.map((line) => line.text));
    click('下一步');

    // 3. 說說大意（用中文）。
    expect(stepTitle()).toBe('3／5 說說大意');
    click('說了，看原文');

    // 4. 讀：縮寫點得到註解，一段一段列出來；口語的說明在整句中文下面。
    expect(stepTitle()).toBe('4／5 讀一遍');
    fireEvent.click(screen.getByRole('button', { name: "j'ai" }));
    const gloss = document.querySelector('.tgloss') as HTMLElement;
    expect(Array.from(gloss.querySelectorAll('.hit')).map((hit) => hit.querySelector('.tpart')?.textContent)).toEqual(["j'", 'ai']);
    expect(Array.from(gloss.querySelectorAll('.lemma')).map((el) => el.textContent)).toEqual(['je', 'avoir']);
    expect(within(gloss).getByText("口語：j'ai 講快時黏在一起。")).toBeTruthy();
    expect(within(gloss).queryByText(/沒有個別的註解/)).toBeNull();
    // 有一段字表對不到（這一篇的新字）：說是哪一段，意思看那一行的備註。
    fireEvent.click(screen.getByRole('button', { name: "l'addition" }));
    const gloss2 = document.querySelector('.tgloss') as HTMLElement;
    expect(within(gloss2).getByText('「addition」沒有個別的註解，看整句的意思：')).toBeTruthy();
    expect(within(gloss2).getByText("備註：l'addition＝帳單。")).toBeTruthy();
    // 沒有要開口的東西。
    expect(screen.queryByText(/你來說|重述/)).toBeNull();
    click('讀完了，再聽一遍');

    // 5. 再聽。
    expect(stepTitle()).toBe('5／5 再聽一遍');
    click('聽完了');
    await waitFor(async () => expect(await logOf(s, 'tx001')).toEqual([{ day: TODAY, stage: 'first' }]));
  });

  it('第二次只聽：是對話也不接你來說', async () => {
    const s = services();
    await seen(s, 'tx001', [{ day: '2026-12-28', stage: 'first', out: true }]);
    renderWith(s, <TodayScreen lang="fr" />);
    expect(await screen.findByText('第二次：這次只聽。')).toBeTruthy();
    expect(stepTitle()).toBe('1／1 先聽一遍');
    click('▶ 聽一遍');
    click('聽完了');
    await waitFor(async () => expect((await logOf(s, 'tx001')).at(-1)).toEqual({ day: TODAY, stage: 'again' }));
    expect(screen.queryByText('你來說')).toBeNull();
  });

  it('第三次（一週後）：不看字再聽一遍、說說大意、對照原文；沒有重述', async () => {
    const s = services();
    // 兩篇都開過了，tx001 的第二次是八天前。
    await seen(s, 'tx001', [
      { day: '2026-12-18', stage: 'first', out: true },
      { day: '2026-12-22', stage: 'again', out: true },
    ]);
    await seen(s, 'tx002', [
      { day: '2026-12-24', stage: 'first', out: true },
      { day: '2026-12-26', stage: 'again', out: true },
    ]);
    renderWith(s, <TodayScreen lang="fr" />);
    expect(await screen.findByText('第三次：不看字再聽一遍，說說大意，再對照原文。')).toBeTruthy();
    expect(stepTitle()).toBe('1／3 先聽一遍');
    click('▶ 聽一遍');
    click('下一步');
    expect(stepTitle()).toBe('2／3 說說大意');
    click('說了，看原文');
    expect(stepTitle()).toBe('3／3 對照原文');
    expect(screen.getByText(/打開原文對照/)).toBeTruthy();
    expect(screen.queryByText(/關鍵字|用自己的話/)).toBeNull();
    click('對照完了');
    await waitFor(async () => expect((await logOf(s, 'tx001')).at(-1)).toEqual({ day: TODAY, stage: 'retell' }));
  });
});

describe('法文的第三步：去看一段', () => {
  it('有連結：先開影片，開過之後主要的按鈕換成「看了」；按了記在今天那一筆上', async () => {
    const s = services();
    await reviewed(s);
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first' }]);
    renderWith(s, <TodayScreen lang="fr" />);
    expect(await screen.findByRole('heading', { name: '去看一段' })).toBeTruthy();
    expect(screen.getByText('一支給初學者的短片（測試）')).toBeTruthy();
    expect(screen.getByText('看三到五分鐘。')).toBeTruthy();
    expect(screen.getByText('這一次：靠字幕看懂在講什麼，中文或英文的都可以。')).toBeTruthy();
    const link = screen.getByRole('link', { name: '開影片' });
    expect(link.getAttribute('href')).toBe('https://www.youtube.com/watch?v=test0000001');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(primary()).toEqual(['開影片']);
    const done = screen.getByRole('button', { name: '看了' });

    fireEvent.click(link);
    // 兩顆還是原本那兩顆、位置沒換，只是主要的變成「看了」。
    expect(primary()).toEqual(['看了']);
    expect(screen.getByRole('button', { name: '看了' })).toBe(done);
    expect(screen.getByRole('link', { name: '開影片' })).toBe(link);

    fireEvent.click(done);
    await waitFor(async () => expect(await logOf(s, 'tx001')).toEqual([{ day: TODAY, stage: 'first', out: true }]));
    // 三步都做完了：結束畫面只有回首頁。
    expect(await screen.findByRole('heading', { name: '今天做完了' })).toBeTruthy();
    expect(screen.getByText(/下一次，這一篇改成只聽。/)).toBeTruthy();
    expect(screen.getByRole('link', { name: '回首頁' })).toBeTruthy();
    // 沒有寫任何作答紀錄。
    expect(await s.storage.listAttempts({ lang: 'fr' })).toEqual([]);
  });

  it('不用真的開連結也按得了「看了」（在別的地方看了）', async () => {
    const s = services();
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first' }]);
    renderWith(s, <TodayScreen lang="fr" />);
    await screen.findByRole('heading', { name: '去看一段' });
    click('看了');
    await waitFor(async () => expect(await logOf(s, 'tx001')).toEqual([{ day: TODAY, stage: 'first', out: true }]));
    // 複習還沒做：結束畫面唯一的按鈕是去做複習。
    expect(await screen.findByText('今天這一篇聽讀完了，也去看了一段。')).toBeTruthy();
    expect(screen.getByRole('link', { name: '做今天的複習' }).getAttribute('href')).toBe('#/fr/round?src=due&path=1');
  });

  it('這一篇沒有配連結：用語言包寫的那一句，只有「看了」一顆', async () => {
    const s = services();
    // 第一篇的第二次是四天前，還沒到第三次。
    await seen(s, 'tx001', [
      { day: '2026-12-24', stage: 'first', out: true },
      { day: '2026-12-26', stage: 'again', out: true },
    ]);
    await seen(s, 'tx002', [{ day: TODAY, stage: 'first' }]);
    renderWith(s, <TodayScreen lang="fr" />);
    await screen.findByRole('heading', { name: '去看一段' });
    expect(screen.getByText('重看正在追的那一部，三到五分鐘。')).toBeTruthy();
    expect(screen.queryByRole('link', { name: '開影片' })).toBeNull();
    expect(primary()).toEqual(['看了']);
  });

  it('同一段第二次去看：提示換成只看法文字幕', async () => {
    const s = services();
    await seen(s, 'tx001', [
      { day: '2026-12-28', stage: 'first', out: true },
      { day: TODAY, stage: 'again' },
    ]);
    renderWith(s, <TodayScreen lang="fr" />);
    await screen.findByRole('heading', { name: '去看一段' });
    expect(screen.getByText('這一次：同一段，只看法文字幕。')).toBeTruthy();
  });

  it('看了之後再進來：不會再問一次', async () => {
    const s = services();
    await reviewed(s);
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first', out: true }]);
    renderWith(s, <TodayScreen lang="fr" />);
    expect(await screen.findByRole('heading', { name: '今天做完了' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '看了' })).toBeNull();
  });
});

describe('首頁：排到法文的那一天', () => {
  async function home(s: TestServices) {
    renderWith(s, <Home />);
    await screen.findByRole('heading', { name: /^今天：/ });
    await waitFor(() => expect(document.querySelector('.today-pending')).toBeNull());
  }
  /** 三步每一格：前面的記號（號碼，做完了是勾）、名字、給讀螢幕的人聽的那一句。 */
  const steps = () =>
    Array.from(document.querySelectorAll('.steps .step')).map((li) => {
      const [mark, label, heard] = Array.from(li.children).map((el) => el.textContent ?? '');
      return `${mark} ${label}${heard}`;
    });

  it('寫「今天：法文」；一顆「開始」；三步是複習、聽讀、去看', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'fr' } });
    await home(s);
    expect(screen.getByRole('heading', { name: '今天：法文' })).toBeTruthy();
    expect(steps()).toEqual(['① 複習 2 題（還沒做）', '② 聽讀〈在咖啡館〉（還沒做）', '③ 去看一段（還沒做）']);
    expect(document.querySelectorAll('.today .btn.pri')).toHaveLength(1);
    expect(screen.getByRole('link', { name: '開始' }).getAttribute('href')).toBe('#/fr/round?src=due&path=1');
    expect(screen.queryByText('舊頁面', { selector: '.today .pill' })).toBeNull();
  });

  it('到期的很多：第一步寫 12 題（法文一輪的上限），不是累計的數字', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'fr' } });
    for (const p of FR_PHRASES) await s.storage.setItemState(state(p.id, { lang: 'fr', axis: 'read', due: '2026-12-01' }));
    await home(s);
    expect(steps()[0]).toBe('① 複習 12 題（還沒做）');
    expect(document.body.textContent).not.toContain('16');
  });

  it('只做第一步也算一天；按鈕跟著進度換：接著聽今天這一篇 → 接著去看一段 → 今天做完了', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'fr' } });
    await reviewed(s);
    await home(s);
    expect(screen.getByText('今天算數了。')).toBeTruthy();
    expect(screen.getByRole('link', { name: '接著聽今天這一篇' }).getAttribute('href')).toBe('#/fr/today');

    await seen(s, 'tx001', [{ day: TODAY, stage: 'first' }]);
    expect((await screen.findByRole('link', { name: '接著去看一段' })).getAttribute('href')).toBe('#/fr/today');
    expect(screen.queryByRole('link', { name: '接著說一句' })).toBeNull();

    await seen(s, 'tx001', [{ day: TODAY, stage: 'first', out: true }]);
    expect(await screen.findByText('今天做完了。')).toBeTruthy();
    expect(document.querySelector('.today .btn')).toBeNull();
  });

  it('排到德文的那一天沒有變：第三步還是說一句', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '3': 'de' } });
    await home(s);
    expect(steps().map((t) => t.replace(/（.*$/, ''))).toEqual(['① 複習 3 題', '② 聽讀〈L1 · 從哪裡來〉', '③ 說一句']);
  });
});

describe('首頁：語言一個語言一列', () => {
  async function home(s: TestServices) {
    renderWith(s, <Home />);
    await screen.findByRole('heading', { name: /^今天：/ });
  }
  const chips = () => Array.from(document.querySelectorAll('.lang-row'));
  const names = () => chips().map((chip) => chip.querySelector('.lang-name')?.firstChild?.textContent);
  const TRIP = `${import.meta.env.BASE_URL}trip/ja/index.html`;

  it('週表排了德文和法文：五列照樣都在，法文連到法文首頁，日文開行前八天', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '2': 'de', '3': 'de', '5': 'fr', '0': 'fr' } });
    await home(s);
    expect(names()).toEqual(['德文', '法文', '英文', '日文', '西文']);
    expect(chips().map((chip) => chip.getAttribute('href'))).toEqual(['#/de', '#/fr', '#/en', TRIP, '#/settings']);
    expect(document.querySelector('.other-langs')).toBeNull();
  });

  it('一整週都排日文：還是五列；今天那張卡和日文那一列都開行前八天', async () => {
    const s = services();
    await s.storage.patchSettings({ schedule: { '0': 'ja', '1': 'ja', '2': 'ja', '3': 'ja', '4': 'ja', '5': 'ja', '6': 'ja' } });
    await home(s);
    expect(names()).toEqual(['德文', '法文', '英文', '日文', '西文']);
    expect(screen.getByRole('link', { name: '開行前八天' }).getAttribute('href')).toBe(TRIP);
    const ja = chips()[3] as Element;
    expect(ja.getAttribute('href')).toBe(TRIP);
    expect(ja.hasAttribute('target')).toBe(false);
    // 不是今天排到的語言也寫下一步：法文那一列照完整的三步算。
    await waitFor(() => expect(chips()[1]?.querySelector('.lang-next')?.textContent).toBe('下一步：複習 2 題'));
  });

  it('週表那七格寫的是法文的「法」；修改時點得到法文', async () => {
    const s = services();
    await home(s);
    click('改週表');
    // 週五從彈性點兩下：德文、法文。
    click(/^週五：彈性/);
    fireEvent.click(await screen.findByRole('button', { name: /^週五：德文/ }));
    await waitFor(async () => expect((await s.storage.getSettings()).schedule).toEqual({ '5': 'fr' }));
    click('改好了');
    await waitFor(() => expect(Array.from(document.querySelectorAll('.week-cell .week-slot')).map((el) => el.textContent)).toEqual(['彈', '彈', '彈', '彈', '法', '彈', '彈']));
    expect(names()).toEqual(['德文', '法文', '英文', '日文', '西文']);
  });
});

describe('法文的語言首頁、文章、設定', () => {
  it('語言首頁：今天可以做的三步（第三步是去看一段）；有文章；沒有句子庫那一塊；練習叫「聽懂」', async () => {
    const s = services();
    renderWith(s, <LangHome lang="fr" />);
    expect(await screen.findByRole('heading', { name: '法文' })).toBeTruthy();
    const today = screen.getByRole('region', { name: '今天可以做的' });
    expect(Array.from(today.querySelectorAll('.step-label')).map((el) => el.textContent)).toEqual(['複習 2 題', '聽讀〈在咖啡館〉', '去看一段']);
    expect(Array.from(today.querySelectorAll('.step-detail')).map((el) => el.textContent)).toEqual([
      '新的 2 題',
      '第一次：先讀大意，再聽、讀、再聽',
      '開一段站外的影片，看完回來按「看了」',
    ]);
    // 從語言首頁開始的：做完、離開回這一頁。
    expect(within(today).getByRole('link', { name: '開始' }).getAttribute('href')).toBe('#/fr/round?src=due&path=1&back=lang');
    expect(screen.getByRole('link', { name: '文章' }).getAttribute('href')).toBe('#/fr/texts');
    expect(screen.queryByRole('heading', { name: '看' })).toBeNull();
    expect(screen.getByRole('heading', { name: '聽懂' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /全部/ }).getAttribute('href')).toBe('#/fr/round?drill=fr.listen');
  });

  it('文章清單：兩篇都在，不標可理解度', async () => {
    const s = services();
    renderWith(s, <TextsScreen lang="fr" />);
    expect(await screen.findByText('在咖啡館')).toBeTruthy();
    expect(screen.getByText('問路')).toBeTruthy();
    // 等一下，確定不是還沒算好。
    await waitFor(() => expect(screen.queryByText(/標示是照你已經會的字估的/)).toBeNull());
    expect(screen.queryByText(/好讀|有一點新|偏難/)).toBeNull();
  });

  it('從清單打開一篇：讀的時候上面有收著的大意；配的站外影片不放在文章頁', async () => {
    const s = services();
    renderWith(s, <TextScreen lang="fr" id="tx001" query={{}} />);
    expect(await screen.findByRole('heading', { name: '在咖啡館' })).toBeTruthy();
    const intro = document.querySelector('details.scopes') as HTMLDetailsElement;
    expect(intro.querySelector('summary')?.textContent).toBe('大意3 句');
    expect(intro.open).toBe(false);
    expect(within(intro).getByText(/Une/)).toBeTruthy();
    // 每一篇最下面原本有一塊「這一篇配的站外影片」：拿掉了。
    expect(screen.queryByRole('region', { name: '去看' })).toBeNull();
    expect(screen.queryByText(/配的站外影片/)).toBeNull();
    expect(document.querySelector('a[href*="youtube.com"]')).toBeNull();
  });

  it.each(['read', 'listen', 'retell', 'speak'])('文章頁的 %s 模式：都沒有配的站外影片那一塊', async (mode) => {
    const s = services();
    renderWith(s, <TextScreen lang="fr" id="tx001" query={{ mode }} />);
    expect(await screen.findByRole('heading', { name: '在咖啡館' })).toBeTruthy();
    // 真的換到那個模式了（法文沒有角色扮演，speak 會退回「讀」）。
    const current = document.querySelector('.chip-link[aria-current="true"]')?.getAttribute('href') ?? '';
    expect(current).toContain(mode === 'speak' || mode === 'read' ? 'tx001' : `mode=${mode}`);
    expect(screen.queryByRole('region', { name: '去看' })).toBeNull();
    expect(screen.queryByText(/配的站外影片/)).toBeNull();
    expect(document.querySelector('a[href*="youtube.com"]')).toBeNull();
  });

  it('語言首頁的最下面有「網路上的資源」：這個語言的網站和頻道，加上每個單元配的影片', async () => {
    const s = services();
    renderWith(s, <LangHome lang="fr" />);
    const region = await screen.findByRole('region', { name: '網路上的資源' });
    expect(within(region).getByText('別人做的法文教材和節目，放在他們自己的網站上。點了會開新分頁。')).toBeTruthy();
    const channel = within(region).getByRole('link', { name: '一個給初學者的頻道（測試）' });
    expect(channel.getAttribute('href')).toBe('https://www.youtube.com/@test-channel');
    expect(channel.getAttribute('target')).toBe('_blank');
    expect(channel.getAttribute('rel')).toBe('noopener noreferrer');
    expect(within(region).getByText('慢速的對話，有字幕。')).toBeTruthy();
    // 每個單元配的影片收成一組，照單元的順序；沒有配連結的單元不列。
    const videos = region.querySelector('details') as HTMLDetailsElement;
    expect(videos.querySelector('summary')?.textContent).toBe('每個單元配的影片1 支');
    expect(within(videos).getByRole('link', { name: '一支給初學者的短片（測試）' }).getAttribute('href')).toBe('https://www.youtube.com/watch?v=test0000001');
    expect(within(videos).getByText('在咖啡館')).toBeTruthy();
    // 它排在最下面：練習的範圍之後。
    const main = document.querySelector('main') as HTMLElement;
    expect(main.lastElementChild).toBe(region);
  });

  it('語言首頁：文章載不到的時候照樣開得起來，只是少了每個單元配的影片', async () => {
    const real = bothContent();
    const broken: ContentService = {
      load: (lang) => real.load(lang),
      loadItems: (lang, type) => (lang === 'fr' && type === 'text' ? Promise.reject(new Error('載不到 content/fr/texts.json')) : real.loadItems(lang, type)),
    };
    const s = services({ overrides: { content: broken } });
    renderWith(s, <LangHome lang="fr" />);
    expect(await screen.findByRole('heading', { name: '法文' })).toBeTruthy();
    expect(screen.queryByText(/載不到/)).toBeNull();
    // 這一頁主要的東西都在：複習一輪的入口。
    expect(document.querySelector('a[href^="#/fr/round"]')).not.toBeNull();
    // 網站和頻道照樣列；每個單元配的影片那一組沒有。
    const region = await screen.findByRole('region', { name: '網路上的資源' });
    expect(within(region).getByRole('link', { name: '一個給初學者的頻道（測試）' })).toBeTruthy();
    expect(region.querySelector('details')).toBeNull();
  });

  it('德文的語言首頁：測試用的那一包沒有寫資源，就沒有那一區；文章只載一次（今天的三步要用）', async () => {
    const loads: string[] = [];
    const de = deContent();
    const spy: ContentService = { load: (lang) => de.load(lang), loadItems: (lang, type) => (loads.push(type), de.loadItems(lang, type)) };
    const s = services({ overrides: { content: bothContent(spy) } });
    renderWith(s, <LangHome lang="de" />);
    expect(await screen.findByRole('heading', { name: '德文' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: '網路上的資源' })).toBeNull();
    expect(loads.filter((type) => type === 'text')).toHaveLength(1);
  });

  it('設定：法文的聲音預設是照名字挑的 Thomas，不是機械聲；試聽念法文', async () => {
    const s = services();
    renderWith(s, <Settings />);
    await waitFor(async () => expect((await s.storage.getSettings()).voices.fr).toBe('uri:Thomas'));
    const selects = (await screen.findAllByRole('combobox')) as HTMLSelectElement[];
    // 有語言包的語言各一列：德文、法文、英文（這份假清單裡有一個英文的聲音）。
    expect(selects).toHaveLength(3);
    const french = selects[1] as HTMLSelectElement;
    await waitFor(() => expect(french.value).toBe('uri:Thomas'));
    // 清單裡人聲排在前面，那一組機械聲排到後面並標出來。
    expect(Array.from(french.options).map((o) => o.textContent)).toEqual([
      'Thomas（fr-FR）',
      'Amélie（fr-CA）',
      'Eddy (French (France))（fr-FR）（機械聲）',
      'Flo (French (France))（fr-FR）（機械聲）',
      'Grandma (French (France))（fr-FR）（機械聲）',
      'Grandpa (French (France))（fr-FR）（機械聲）',
      'Jacques（fr-FR）（機械聲）',
      'Rocko (French (France))（fr-FR）（機械聲）',
      'Sandy (French (France))（fr-FR）（機械聲）',
      'Shelley (French (France))（fr-FR）（機械聲）',
    ]);
    fireEvent.click(screen.getAllByRole('button', { name: /試聽/ })[1] as HTMLElement);
    expect(s.speech.spoken.at(-1)).toMatchObject({ lang: 'fr-FR', voice: 'Thomas' });
    // 德文的照舊。
    expect((await s.storage.getSettings()).voices.de).toBe('uri:Anna');
  });

  it('預設的聲音還沒存進設定就念：也是照名字挑的那一個', async () => {
    // 內容服務只給法文，直接開文章按播放：這時候設定裡可能還沒有 voices.fr。
    const s = makeServices({ voices: FRENCH_VOICES, overrides: { content: frContent() } });
    renderWith(s, <TextScreen lang="fr" id="tx002" query={{}} />);
    await screen.findByRole('heading', { name: '問路' });
    click('播第 1 句');
    expect(s.speech.spoken[0]).toMatchObject({ text: 'Le café est ici ?', voice: 'Thomas' });
  });
});
