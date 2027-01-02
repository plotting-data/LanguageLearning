import { fireEvent, screen, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { dePack } from '../../packs/de/index';
import { GERMAN_VOICES } from '../../speech/mock';
import { attempt, state } from '../../storage/contract';
import { MemoryStorage } from '../../storage/memory';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { App, applyTheme } from '../App';
import { ensureDefaultVoice } from '../services/speech';
import { Settings } from './Settings';

async function shown(services: TestServices) {
  renderWith(services, <Settings />);
  await waitFor(() => expect(screen.getByRole('checkbox', { name: '答完念一次正解' })).toBeTruthy());
}

/** 在「匯入…」選一個檔。 */
function pickFile(text: string, name = 'langapp-2026-12-30.json'): void {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([text], name, { type: 'application/json' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  fireEvent.change(input);
}

async function exportedFrom(seed: (s: MemoryStorage) => Promise<void>): Promise<string> {
  const source = new MemoryStorage();
  await seed(source);
  return JSON.stringify(await source.exportAll({ appVersion: 'test', now: '2026-12-29T12:00:00.000Z' }));
}

describe('設定：語音', () => {
  it('列出這台裝置的德文 voice，預設用名字猜的那個', async () => {
    const services = makeServices();
    await shown(services);
    const select = (await screen.findByRole('combobox', { name: '德文的聲音' })) as HTMLSelectElement;
    await waitFor(() => expect(select.value).toBe('uri:Anna'));
    // 機械聲排到最後，名字後面標出來。
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual([
      'Anna（de-DE）',
      'Markus（de-DE）',
      'Leonie（de-AT）',
      'Eddy (Deutsch (Deutschland))（de-DE）（機械聲）',
    ]);
    expect(screen.queryByText(/現在選的是機械聲/)).toBeNull();
    // 沒有「還沒選」那一項：選單顯示的永遠是按試聽會聽到的那一個。
    expect(Array.from(select.options).map((o) => o.value)).not.toContain('');
  });

  const EDDY = 'uri:Eddy (Deutsch (Deutschland))';
  /** 只屬於這台裝置的那一筆：使用者自己選的是哪一個。 */
  const chosenHere = (services: TestServices) => services.storage.getLocal('voiceChosen');

  it('存著的是機械聲（不是在這台裝置自己選的）：打開設定頁就換成人聲', async () => {
    const services = makeServices();
    await services.storage.patchSettings({ voices: { de: EDDY } });
    await shown(services);
    const select = (await screen.findByRole('combobox', { name: '德文的聲音' })) as HTMLSelectElement;
    await waitFor(() => expect(select.value).toBe('uri:Anna'));
    expect((await services.storage.getSettings()).voices.de).toBe('uri:Anna');
    expect(await chosenHere(services)).toBeUndefined();
  });

  it('自己選了機械聲：有一行說明；站之後不會把它換掉（聲音的清單再來一次也一樣）', async () => {
    const services = makeServices();
    await shown(services);
    const select = (await screen.findByRole('combobox', { name: '德文的聲音' })) as HTMLSelectElement;
    // 新的裝置：剛挑完預設（Anna），使用者當場自己選了機械聲。
    await waitFor(async () => expect((await services.storage.getSettings()).voices.de).toBe('uri:Anna'));
    fireEvent.change(select, { target: { value: EDDY } });
    expect(await screen.findByText('現在選的是機械聲。清單裡沒有標「機械聲」的是人聲，換一個再按試聽。')).toBeTruthy();
    await waitFor(async () => expect(await chosenHere(services)).toEqual({ de: EDDY }));
    expect((await services.storage.getSettings()).voices.de).toBe(EDDY);

    // 清單變了（設定頁、文章、回合都會在這時候再挑一次）：自己選的還在。
    services.speech.setVoices([...GERMAN_VOICES, { name: 'Petra', lang: 'de-DE' }], true);
    await waitFor(() => expect(Array.from(select.options).map((o) => o.value)).toContain('uri:Petra'));
    // 再挑一次是排在清單變動觸發的那一次後面的：等它做完才看，才知道前面那一次真的沒有動到設定。
    expect(await ensureDefaultVoice(services.storage, services.tts, 'de', dePack.speech)).toBe(EDDY);
    expect((await services.storage.getSettings()).voices.de).toBe(EDDY);
    expect(select.value).toBe(EDDY);
  });

  it('這台裝置上德文只有機械聲：選單顯示現在用的那一個，說明要到手機的設定下載；機械聲不會被存成預設', async () => {
    const robots = [{ name: 'Eddy (Deutsch (Deutschland))', lang: 'de-DE' }, { name: 'Flo (Deutsch (Deutschland))', lang: 'de-DE' }];
    const services = makeServices({ voices: robots });
    await shown(services);
    expect(
      await screen.findByText(
        '這台裝置上德文只有機械聲。要聽到人聲，先到手機的「設定」>「輔助使用」>「閱讀與朗讀」（舊一點的系統叫「語音內容」）>「聲音」下載德文的聲音，再回來選。',
      ),
    ).toBeTruthy();
    const select = screen.getByRole('combobox', { name: '德文的聲音' }) as HTMLSelectElement;
    expect(select.value).toBe(EDDY);
    expect((await services.storage.getSettings()).voices).toEqual({});

    // 下載了人聲之後回來：站自己換過去並存下來。
    services.speech.setVoices([...robots, { name: 'Anna', lang: 'de-DE' }], true);
    await waitFor(async () => expect((await services.storage.getSettings()).voices.de).toBe('uri:Anna'));
    await waitFor(() => expect(select.value).toBe('uri:Anna'));
    expect(screen.queryByText(/只有機械聲/)).toBeNull();
  });

  it('有語言用的是裝置內建的一般版本：語音那一塊多一行收著的說明，寫明是哪幾個語言、到哪裡下載', async () => {
    const compact = { name: 'Anna', lang: 'de-DE', voiceURI: 'com.apple.voice.compact.de-DE.Anna' };
    const enhanced = { name: 'Anna（比較好的）', lang: 'de-DE', voiceURI: 'com.apple.voice.enhanced.de-DE.Anna' };
    const thomas = { name: 'Thomas', lang: 'fr-FR', voiceURI: 'com.apple.voice.compact.fr-FR.Thomas' };
    const services = makeServices({ voices: [compact, thomas] });
    await shown(services);
    const tip = () => document.querySelector('details.tip') as HTMLDetailsElement | null;
    await waitFor(() => expect(tip()).not.toBeNull());
    // 平常收著：設定頁只多一行。兩個語言共用一段，不是每個語言各寫一次。
    expect(document.querySelectorAll('details.tip')).toHaveLength(1);
    expect(tip()?.open).toBe(false);
    expect(tip()?.querySelector('summary')?.textContent).toBe('想要更自然的聲音？');
    expect(tip()?.querySelector('p')?.textContent).toBe(
      '德文、法文現在用的是手機內建的一般版本。到手機的「設定」>「輔助使用」>「閱讀與朗讀」（舊一點的系統叫「語音內容」）>「聲音」，可以下載品質比較高的版本；下載好之後回到這裡，清單裡就會有。',
    );

    // 德文下載好了：站挑的預設自己換過去，那一段只剩法文。
    services.speech.setVoices([compact, enhanced, thomas], true);
    await waitFor(async () => expect((await services.storage.getSettings()).voices.de).toBe(enhanced.voiceURI));
    await waitFor(() => expect(tip()?.querySelector('p')?.textContent).toMatch(/^法文現在用的是手機內建的一般版本。/));

    // 法文也下載好了：那一行不見了。
    services.speech.setVoices([compact, enhanced, thomas, { name: 'Thomas（比較好的）', lang: 'fr-FR', voiceURI: 'com.apple.voice.premium.fr-FR.Thomas' }], true);
    await waitFor(() => expect(tip()).toBeNull());
  });

  it('這個語言只有機械聲的時候，不說「內建的一般版本」：那是另一行說明', async () => {
    const services = makeServices({ voices: [{ name: 'Eddy (Deutsch (Deutschland))', lang: 'de-DE' }] });
    await shown(services);
    expect(await screen.findByText(/只有機械聲/)).toBeTruthy();
    expect(document.querySelector('details.tip')).toBeNull();
  });

  it('存著的聲音現在不在這台裝置上：選單顯示站先用的那一個，存著的不蓋掉', async () => {
    const services = makeServices();
    await services.storage.patchSettings({ voices: { de: 'uri:別台的' } });
    await shown(services);
    const select = (await screen.findByRole('combobox', { name: '德文的聲音' })) as HTMLSelectElement;
    await waitFor(() => expect(select.value).toBe('uri:Anna'));
    // 第一顆「試聽」是德文那一列的。
    fireEvent.click(screen.getAllByRole('button', { name: /試聽/ })[0] as HTMLElement);
    expect(services.speech.spoken.at(-1)).toMatchObject({ voice: 'Anna' });
    expect((await services.storage.getSettings()).voices.de).toBe('uri:別台的');
  });

  it('自己選的會記住，也記下是在這台裝置選的', async () => {
    const services = makeServices();
    await shown(services);
    const select = (await screen.findByRole('combobox', { name: '德文的聲音' })) as HTMLSelectElement;
    await waitFor(() => expect(select.value).toBe('uri:Anna'));
    fireEvent.change(select, { target: { value: 'uri:Markus' } });
    await waitFor(async () => expect((await services.storage.getSettings()).voices.de).toBe('uri:Markus'));
    await waitFor(async () => expect(await chosenHere(services)).toEqual({ de: 'uri:Markus' }));
  });

  it('試聽：用選定的 voice 和語速念一句', async () => {
    const services = makeServices();
    await services.storage.patchSettings({ rate: 1.25 });
    await shown(services);
    await waitFor(async () => expect((await services.storage.getSettings()).voices.de).toBe('uri:Anna'));
    await waitFor(() => expect((screen.getByRole('combobox', { name: '德文的聲音' }) as HTMLSelectElement).value).toBe('uri:Anna'));
    fireEvent.click(screen.getAllByRole('button', { name: /試聽/ })[0] as HTMLElement);
    expect(services.speech.spoken).toEqual([{ text: dePack.speech.sample, lang: 'de-DE', rate: 1.25, voice: 'Anna' }]);
  });

  it('沒有德文語音：顯示提示，不報錯', async () => {
    const services = makeServices({ voices: [{ name: 'Samantha', lang: 'en-US' }] });
    await shown(services);
    expect(await screen.findByText(/這台裝置沒有德文語音/)).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: '德文的聲音' })).toBeNull();
  });

  it('voice 清單晚一點才來：來了就出現', async () => {
    const services = makeServices({ voices: [] });
    await shown(services);
    // 有語言包的語言各一列（德文、法文、英文），都還在等清單。
    expect(await screen.findAllByText(/正在讀取這台裝置的語音/)).toHaveLength(3);
    services.speech.setVoices([{ name: 'Anna', lang: 'de-DE' }], true);
    // 只有德文的語音：德文那一列出現選單，法文、英文那兩列說這台裝置沒有那個語言的語音。
    await waitFor(() => expect(screen.getByRole('combobox')).toBeTruthy());
    expect(await screen.findByText(/這台裝置沒有法文語音/)).toBeTruthy();
    expect(await screen.findByText(/這台裝置沒有英文語音/)).toBeTruthy();
    await waitFor(async () => expect((await services.storage.getSettings()).voices.de).toBe('uri:Anna'));
  });

  it('語速只有 0.75／1／1.25 三段', async () => {
    const services = makeServices();
    await shown(services);
    const group = screen.getByRole('group', { name: '語速' });
    expect(Array.from(group.querySelectorAll('button')).map((b) => b.textContent)).toEqual(['0.75', '1', '1.25']);
    fireEvent.click(screen.getByRole('button', { name: '0.75' }));
    await waitFor(async () => expect((await services.storage.getSettings()).rate).toBe(0.75));
    await waitFor(() => expect(screen.getByRole('button', { name: '0.75' }).getAttribute('aria-pressed')).toBe('true'));
  });

  it('「答完念一次正解」開關', async () => {
    const services = makeServices();
    await shown(services);
    const box = screen.getByRole('checkbox', { name: '答完念一次正解' }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    await waitFor(async () => expect((await services.storage.getSettings()).speakAnswer).toBe(false));
  });
});

describe('設定：匯入', () => {
  it('選檔後先看到筆數，選「合併」才匯入', async () => {
    const services = makeServices();
    await services.storage.recordAnswer({ attempt: attempt('local-1', { itemId: 'n009' }), state: state('n009') });
    const text = await exportedFrom(async (s) => {
      await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
      await s.recordAnswer({ attempt: attempt('a2', { itemId: 'n002' }), state: state('n002') });
    });
    await shown(services);
    pickFile(text);

    expect(await screen.findByText('langapp-2026-12-30.json')).toBeTruthy();
    expect(screen.getByText(/題目狀態 2 · 作答紀錄 2/)).toBeTruthy();
    expect(screen.getByText(/格式版本 2/)).toBeTruthy();
    // 還沒按之前什麼都沒動。
    expect(await services.storage.getItemStates('de')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: '合併' }));
    expect(await screen.findByText(/合併完成/)).toBeTruthy();
    expect((await services.storage.getItemStates('de')).map((s) => s.itemId).sort()).toEqual(['n001', 'n002', 'n009']);
    expect(screen.getByText(/題目狀態 3 · 作答紀錄 3/)).toBeTruthy();
  });

  it('「覆蓋」要再確認一次；確認後原本的資料換掉', async () => {
    const services = makeServices();
    await services.storage.recordAnswer({ attempt: attempt('local-1', { itemId: 'n009' }), state: state('n009') });
    const text = await exportedFrom(async (s) => {
      await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
    });
    await shown(services);
    pickFile(text);
    fireEvent.click(await screen.findByRole('button', { name: '覆蓋…' }));
    expect(await screen.findByText(/不能復原/)).toBeTruthy();
    expect(await services.storage.getItemStates('de')).toHaveLength(1);
    expect((await services.storage.getItemStates('de'))[0]?.itemId).toBe('n009');

    fireEvent.click(screen.getByRole('button', { name: '確定覆蓋' }));
    expect(await screen.findByText(/覆蓋完成/)).toBeTruthy();
    expect((await services.storage.getItemStates('de')).map((s) => s.itemId)).toEqual(['n001']);
  });

  it('可以取消，什麼都不動', async () => {
    const services = makeServices();
    const text = await exportedFrom(async (s) => {
      await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
    });
    await shown(services);
    pickFile(text);
    fireEvent.click(await screen.findByRole('button', { name: '取消' }));
    await waitFor(() => expect(screen.queryByText('langapp-2026-12-30.json')).toBeNull());
    expect(await services.storage.getItemStates('de')).toEqual([]);
  });

  it('不是這個站的匯出檔：說明原因，不匯入', async () => {
    const services = makeServices();
    await shown(services);
    pickFile('{"statuses":{"n001":"weak"}}');
    expect(await screen.findByText(/不是這個站的匯出檔/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: '合併' })).toBeNull();
  });

  it('版本比站新：請使用者先更新', async () => {
    const services = makeServices();
    const text = await exportedFrom(async () => {});
    await shown(services);
    pickFile(JSON.stringify({ ...(JSON.parse(text) as object), version: 99 }));
    expect(await screen.findByText(/請先更新這個站再匯入/)).toBeTruthy();
  });
});

describe('外觀', () => {
  beforeEach(() => {
    document.head.innerHTML =
      '<meta name="theme-color" content="#F3F4F6" media="(prefers-color-scheme: light)">' +
      '<meta name="theme-color" content="#141821" media="(prefers-color-scheme: dark)">';
    delete document.documentElement.dataset.theme;
  });

  const colors = () => Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')).map((m) => m.content);

  it('applyTheme：強制深色或淺色；跟系統時不設', () => {
    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(colors()).toEqual(['#141821', '#141821']);
    applyTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(colors()).toEqual(['#F3F4F6', '#F3F4F6']);
    applyTheme('auto');
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(colors()).toEqual(['#F3F4F6', '#141821']);
  });

  it('在設定頁選深色，整個站跟著變', async () => {
    const services = makeServices();
    window.location.hash = '#/settings';
    renderWith(services, <App />);
    fireEvent.click(await screen.findByRole('button', { name: '深色' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    expect((await services.storage.getSettings()).theme).toBe('dark');
  });
});

describe('設定：首頁', () => {
  it('自己寫的那一句：打完離開那一格才存，前後的空白拿掉', async () => {
    const services = makeServices();
    await shown(services);
    const field = screen.getByPlaceholderText(/早上咖啡之後做三步/) as HTMLInputElement;
    expect(field.value).toBe('');
    fireEvent.change(field, { target: { value: '  睡前刷牙之後做三步 ' } });
    await waitFor(async () => expect((await services.storage.getSettings()).anchor).toBe('睡前刷牙之後做三步'));
  });

  it('舊頁面的網址：還在舊頁面練的語言各一格（現在只有西文）；https 開頭才存', async () => {
    const services = makeServices();
    await shown(services);
    expect(screen.getByLabelText('西文的舊頁面')).toBeTruthy();
    // 有語言包的語言沒有這一格。
    for (const label of ['德文的舊頁面', '法文的舊頁面', '英文的舊頁面']) expect(screen.queryByLabelText(label)).toBeNull();

    fireEvent.change(screen.getByLabelText('西文的舊頁面'), { target: { value: 'javascript:alert(1)' } });
    expect(await screen.findByText(/網址要以 https:\/\/ 開頭/)).toBeTruthy();
    // 不合格的沒有存，但打的字留在格子裡讓人改。
    expect((screen.getByLabelText('西文的舊頁面') as HTMLInputElement).value).toBe('javascript:alert(1)');
    expect(screen.getByLabelText('西文的舊頁面').getAttribute('aria-invalid')).toBe('true');
    fireEvent.change(screen.getByLabelText('西文的舊頁面'), { target: { value: 'http://example.com/es' } });
    expect((await services.storage.getSettings()).oldPages).toEqual({});

    // 改對了：存起來（前後的空白不算），錯誤訊息消失。
    fireEvent.change(screen.getByLabelText('西文的舊頁面'), { target: { value: ' https://example.com/es ' } });
    await waitFor(async () => expect((await services.storage.getSettings()).oldPages).toEqual({ es: 'https://example.com/es' }));
    expect(screen.queryByText(/網址要以 https:\/\/ 開頭/)).toBeNull();
    expect(screen.getByLabelText('西文的舊頁面').getAttribute('aria-invalid')).toBe('false');
  });

  it('把網址清空就是拿掉；其他語言的不動（英文進站之前貼的網址留著，雖然已經沒有那一格）', async () => {
    const services = makeServices();
    await services.storage.patchSettings({ oldPages: { en: 'https://example.com/en', es: 'https://example.com/es' } });
    await shown(services);
    expect(screen.queryByLabelText('英文的舊頁面')).toBeNull();
    expect((screen.getByLabelText('西文的舊頁面') as HTMLInputElement).value).toBe('https://example.com/es');
    fireEvent.change(screen.getByLabelText('西文的舊頁面'), { target: { value: '' } });
    await waitFor(async () => expect((await services.storage.getSettings()).oldPages).toEqual({ en: 'https://example.com/en' }));
  });

  // 日文在站裡有一頁「行前八天」（docs/ARCHITECTURE.md 第 19 節）：首頁開的是它，貼網址用不到。
  it('日文沒有舊頁面那一格，只有一行說明', async () => {
    const services = makeServices();
    await shown(services);
    expect(screen.queryByLabelText('日文的舊頁面')).toBeNull();
    expect(document.querySelector('[name="old-ja"]')).toBeNull();
    const note = screen.getByText(/日文不用貼/);
    expect(note.textContent).toBe('日文不用貼：首頁直接開站裡的「行前八天」。');
    expect(screen.queryByRole('link', { name: '日文的舊頁面' })).toBeNull();
  });

  it('之前存的日文網址不動：說明裡多一個連結開得到，改別的格子也不會把它弄掉', async () => {
    const services = makeServices();
    await services.storage.patchSettings({ oldPages: { es: 'https://example.com/es', ja: 'https://example.com/ja' } });
    await shown(services);
    expect(screen.queryByLabelText('日文的舊頁面')).toBeNull();
    expect(screen.getByText(/日文不用貼/).textContent).toBe('日文不用貼：首頁直接開站裡的「行前八天」。之前貼的網址還留著，從這裡開：日文的舊頁面');
    // 貼的舊頁面是別的站，照舊開新分頁。
    const old = screen.getByRole('link', { name: '日文的舊頁面' });
    expect(old.getAttribute('href')).toBe('https://example.com/ja');
    expect(old.getAttribute('target')).toBe('_blank');
    expect(old.getAttribute('rel')).toBe('noopener noreferrer');
    expect((await services.storage.getSettings()).oldPages).toEqual({ es: 'https://example.com/es', ja: 'https://example.com/ja' });

    fireEvent.change(screen.getByLabelText('西文的舊頁面'), { target: { value: '' } });
    await waitFor(async () => expect((await services.storage.getSettings()).oldPages).toEqual({ ja: 'https://example.com/ja' }));
    fireEvent.change(screen.getByLabelText('西文的舊頁面'), { target: { value: 'https://example.com/es' } });
    await waitFor(async () =>
      expect((await services.storage.getSettings()).oldPages).toEqual({ ja: 'https://example.com/ja', es: 'https://example.com/es' }),
    );
  });
});

describe('路由', () => {
  it('首頁寫今天是哪個語言；開始按鈕直接進今天的路的第一步；不寫累計的到期數', async () => {
    const services = makeServices();
    await services.storage.setItemState(state('n001', { due: '2026-12-30' }));
    window.location.hash = '#/';
    renderWith(services, <App />);
    expect(await screen.findByRole('heading', { name: '今天：德文' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '開始' }).getAttribute('href')).toBe('#/de/round?src=due&path=1');
    expect(document.body.textContent).not.toMatch(/到期 ?\d/);
  });

  it('#/de/today 是今天這一篇；這個測試語言包沒有文章，所以說明並給回去的路', async () => {
    const services = makeServices();
    window.location.hash = '#/de/today';
    renderWith(services, <App />);
    expect(await screen.findByText('德文還沒有可以聽讀的文章。')).toBeTruthy();
    expect(screen.getByRole('link', { name: '回首頁' })).toBeTruthy();
  });

  it('德文首頁列出各主題與練過的題數', async () => {
    const services = makeServices();
    await services.storage.setItemState(state('n001', { status: 'weak', reps: 0, due: '2026-12-31' }));
    window.location.hash = '#/de';
    renderWith(services, <App />);
    const row = (await screen.findByText('家具')).closest('a');
    expect(row?.getAttribute('href')).toBe('#/de/round?drill=de.noun&theme=furniture');
    expect(row?.textContent).toContain('弱 1');
    expect(row?.textContent).toContain('1／6');
    expect(screen.getByText('到期 0')).toBeTruthy();
  });

  it('沒有這一頁：給一條回首頁的路', async () => {
    const services = makeServices();
    window.location.hash = '#/nope/whatever';
    renderWith(services, <App />);
    expect(await screen.findByText('沒有這一頁。')).toBeTruthy();
  });

  it('介面上不出現「落後」「補」「streak」這類字', async () => {
    const services = makeServices();
    await services.storage.setItemState(state('n001', { due: '2026-11-01', status: 'weak', reps: 0 }));
    for (const hash of ['#/', '#/de', '#/settings']) {
      window.location.hash = hash;
      const view = renderWith(services, <App />);
      await waitFor(() => expect(document.querySelector('.topbar')).toBeTruthy());
      await waitFor(() => expect(document.body.textContent).not.toContain('載入中'));
      expect(document.body.textContent).not.toMatch(/落後|逾期|補|欠|streak|XP|連續 ?\d+ ?天|排行/i);
      view.unmount();
    }
  });
});
