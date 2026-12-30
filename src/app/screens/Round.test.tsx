import { fireEvent, screen, waitFor } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { TEST_NOUNS, rightAnswer, testContent, testPack } from '../../test/fixtures';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { RoundScreen } from './Round';

// 回合畫面的整個流程，用假的服務跑：記憶體儲存、假語音、固定時鐘。

function input(): HTMLInputElement {
  return screen.getByRole('textbox') as HTMLInputElement;
}

/** 現在這一題是哪個名詞（從畫面上的中文找回來）。 */
function currentNoun() {
  const zh = document.querySelector('.noun-zh')?.textContent;
  const noun = TEST_NOUNS.find((n) => n.zh === zh);
  if (!noun) throw new Error(`畫面上的題目對不到名詞：${String(zh)}`);
  return noun;
}

async function ready(): Promise<void> {
  await waitFor(() => expect(screen.queryByRole('textbox')).toBeTruthy());
}

function type(text: string): void {
  fireEvent.input(input(), { target: { value: text } });
}

function submit(): void {
  fireEvent.submit(input().form as HTMLFormElement);
}

function pressEnter(): void {
  fireEvent.keyDown(document.body, { key: 'Enter' });
}

/** 答一題再按下一題。回傳這一題的名詞。 */
async function answer(ok: boolean) {
  const noun = currentNoun();
  type(ok ? rightAnswer(noun) : 'der Quatsch');
  submit();
  await waitFor(() => expect(screen.getByRole('button', { name: /下一題|看結算/ })).toBeTruthy());
  return noun;
}

async function playRound(services: TestServices, oks: boolean[]) {
  renderWith(services, <RoundScreen lang="de" query={{ src: 'due' }} />);
  await ready();
  const nouns = [];
  for (const ok of oks) {
    nouns.push(await answer(ok));
    pressEnter();
  }
  return nouns;
}

describe('回合畫面', () => {
  it('開始：顯示第一題和進度，沒有答案', async () => {
    const services = makeServices();
    renderWith(services, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();
    expect(screen.getByText('今天的複習')).toBeTruthy();
    expect(screen.getByText('1／6')).toBeTruthy();
    expect(screen.getByRole('button', { name: '檢查' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '下一題' })).toBeNull();
  });

  it('答完：顯示回饋與「下一題」，馬上寫入作答紀錄', async () => {
    const services = makeServices();
    renderWith(services, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();
    const noun = await answer(true);
    expect(screen.getByText('單字 ✓')).toBeTruthy();
    await waitFor(async () => expect(await services.storage.listAttempts({ lang: 'de' })).toHaveLength(1));
    expect((await services.storage.listAttempts({ lang: 'de' }))[0]).toMatchObject({ itemId: noun.id, ok: true });
  });

  it('回饋時按 Enter 就是下一題；輸入框清空，進度往前', async () => {
    const services = makeServices();
    renderWith(services, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();
    const first = await answer(false);
    pressEnter();
    await waitFor(() => expect(screen.getByText('2／6')).toBeTruthy());
    expect(currentNoun().id).not.toBe(first.id);
    expect(input().value).toBe('');
    expect(screen.getByRole('button', { name: '檢查' })).toBeTruthy();
  });

  it('作答中按 Enter 不會跳題（那是送出答案）', async () => {
    const services = makeServices();
    renderWith(services, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();
    pressEnter();
    expect(screen.getByText('1／6')).toBeTruthy();
    expect(screen.getByRole('button', { name: '檢查' })).toBeTruthy();
  });

  it('答完念一次正解：在送出的同一個呼叫裡就發聲（iOS 的要求）', async () => {
    const services = makeServices();
    renderWith(services, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();
    await waitFor(async () => expect((await services.storage.getSettings()).voices.de).toBe('uri:Anna'));
    const noun = currentNoun();
    type('der Quatsch');
    expect(services.speech.spoken).toEqual([]);
    submit();
    // 這裡沒有 await：submit() 一回來就要已經念了。
    expect(services.speech.spoken).toHaveLength(1);
    expect(services.speech.spoken[0]).toMatchObject({ lang: 'de-DE', rate: 1, voice: 'Anna' });
    expect(services.speech.spoken[0]?.text.startsWith(rightAnswer(noun))).toBe(true);
    expect(services.tts.unlocked).toBe(true);
  });

  it('設定關掉「答完念一次正解」就不念；按喇叭才念', async () => {
    const services = makeServices();
    await services.storage.patchSettings({ speakAnswer: false, rate: 0.75 });
    renderWith(services, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();
    const noun = await answer(true);
    expect(services.speech.spoken).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: '再念一次' }));
    expect(services.speech.spoken).toHaveLength(1);
    expect(services.speech.spoken[0]).toMatchObject({ rate: 0.75 });
    expect(services.speech.spoken[0]?.text.startsWith(rightAnswer(noun))).toBe(true);
  });

  it('這台裝置沒有德文語音：顯示提示，不報錯，照樣能繼續', async () => {
    const services = makeServices({ voices: [{ name: 'Samantha', lang: 'en-US' }] });
    renderWith(services, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();
    await answer(true);
    expect(services.speech.spoken).toEqual([]);
    await waitFor(() => expect(screen.getByText(/這台裝置沒有德文語音/)).toBeTruthy());
    pressEnter();
    await waitFor(() => expect(screen.getByText('2／6')).toBeTruthy());
  });

  it('答完最後一題：結算顯示分數、每一題、我打的內容', async () => {
    const services = makeServices();
    const nouns = await playRound(services, [true, false, true, true, false, true]);
    await waitFor(() => expect(screen.getByRole('heading', { name: '這一輪答對 4 題，共 6 題' })).toBeTruthy());
    for (const noun of nouns) expect(screen.getByText(noun.zh)).toBeTruthy();
    expect(screen.getAllByText('你打的：der Quatsch')).toHaveLength(2);
    expect(screen.getByRole('button', { name: '只重測錯題（2 題）' })).toBeTruthy();
    expect(await services.storage.listRounds('de')).toHaveLength(1);
  });

  it('結算頁標會、標弱：分數、重測題數、儲存的狀態都跟著變', async () => {
    const services = makeServices();
    const nouns = await playRound(services, [false, true, true, true, true, true]);
    await waitFor(() => expect(screen.getByRole('heading', { name: '這一輪答對 5 題，共 6 題' })).toBeTruthy());

    const first = nouns[0]!;
    const group = screen.getByRole('group', { name: `${first.zh} 的標記` });
    const [weak, known] = Array.from(group.querySelectorAll('button')) as [HTMLButtonElement, HTMLButtonElement];
    expect(weak.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(known);

    await waitFor(() => expect(screen.getByRole('heading', { name: '這一輪答對 6 題，共 6 題' })).toBeTruthy());
    expect(screen.queryByRole('button', { name: /只重測錯題/ })).toBeNull();
    await waitFor(async () => {
      const state = (await services.storage.getItemStates('de')).find((s) => s.itemId === first.id);
      expect(state?.status).toBe('known');
    });
    expect((await services.storage.listAttempts({ lang: 'de', itemId: first.id }))[0]?.overridden).toBe('known');
  });

  it('只重測錯題：只出錯的那幾題，標題寫重測', async () => {
    const services = makeServices();
    const nouns = await playRound(services, [true, false, true, false, true, true]);
    const wrong = [nouns[1]!.id, nouns[3]!.id];
    fireEvent.click(await screen.findByRole('button', { name: '只重測錯題（2 題）' }));
    await waitFor(() => expect(screen.getByText('1／2')).toBeTruthy());
    expect(screen.getByText('重測 · 今天的複習')).toBeTruthy();
    expect(wrong).toContain(currentNoun().id);
  });

  it('回合進行中擋住版本重載；結算後放行', async () => {
    const services = makeServices();
    await playRound(services, [true, true, true, true, true, true]);
    await waitFor(() => expect(screen.getByRole('heading', { name: /這一輪答對/ })).toBeTruthy());
    expect(services.busyLog).toContain(true);
    await waitFor(() => expect(services.busyLog.at(-1)).toBe(false));
  });

  it('沒有題目可出：說明原因，給一條回去的路', async () => {
    const pack = testPack([], undefined);
    const services = makeServices({ overrides: { content: testContent(pack) } });
    renderWith(services, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await waitFor(() => expect(screen.getByText(/今天沒有到期的題目/)).toBeTruthy());
    expect(screen.getByRole('link', { name: '回德文' }).getAttribute('href')).toBe('#/de');
  });

  it('指定範圍：只出那個範圍', async () => {
    const services = makeServices();
    renderWith(services, <RoundScreen lang="de" query={{ drill: 'de.noun', theme: 'jobs' }} />);
    await ready();
    expect(screen.getByText('名詞性別 · 職業')).toBeTruthy();
    expect(screen.getByText('1／2')).toBeTruthy();
    expect(currentNoun().theme).toBe('jobs');
  });

  it('看不懂的網址：顯示錯誤，不是空白頁', async () => {
    const services = makeServices();
    renderWith(services, <RoundScreen lang="de" query={{ src: 'nonsense' }} />);
    await waitFor(() => expect(screen.getByText(/看不懂網址/)).toBeTruthy());
  });

  it('畫面上沒有計時器、倒數、速度這類東西', async () => {
    const services = makeServices();
    renderWith(services, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();
    await answer(true);
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/秒|計時|倒數|速度|剩餘時間|\d+:\d\d/);
    expect(document.querySelector('progress, meter, [role="timer"]')).toBeNull();
  });
});
