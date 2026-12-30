import { fireEvent, screen, waitFor } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { state } from '../../storage/contract';
import { VERBS } from '../../test/de-fixtures';
import { DE_DRILL_ITEMS, deContent, dePack } from '../../test/de-pack';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { RoundScreen } from './Round';

// 回合畫面，七個練習都在：句子的自評流程、換練習時的鍵盤焦點、一輪混合的題。

function services(): TestServices {
  return makeServices({ overrides: { content: deContent() } });
}

/** 沒有週計畫的語言包：今天的複習只出到期的題，題數好算。 */
function servicesWithoutPlan(): TestServices {
  return makeServices({ overrides: { content: deContent(dePack(DE_DRILL_ITEMS, null)) } });
}

/**
 * 把這幾題放成「練過、到期了」。
 * 沒有狀態的題是新題：第一次答錯不算弱，同一輪最後會再問一次（Round.test.tsx 有那一組測試）。
 * 這個檔測的是一般的流程，所以要答錯的題都先放成練過的。
 */
async function due(s: TestServices, ids: string[]): Promise<void> {
  for (const id of ids) await s.storage.setItemState(state(id, { due: '2026-12-01', status: 'weak', reps: 0 }));
}

/** 畫面上現在是哪一種練習。 */
function currentDrill(): string {
  const marks: [string, string][] = [
    ['.noun-zh', 'de.noun'],
    ['.verb-prompt', 'de.verb'],
    ['.case-sentence', 'de.case'],
    ['.order-zh', 'de.order'],
    ['.readout-display', 'de.readout'],
    ['.sentence-prompt', 'de.sentence'],
  ];
  const hit = marks.find(([selector]) => document.querySelector(selector));
  if (!hit) throw new Error('畫面上沒有題目');
  return hit[1];
}

const count = () => document.querySelector('.round-count')?.textContent;

async function ready(): Promise<void> {
  await waitFor(() => expect(document.querySelector('.round-count')).toBeTruthy());
}

/** 用錯的答案把現在這一題答掉，並走到下一題（或結算）。 */
function answerWrongAndAdvance(): void {
  if (currentDrill() === 'de.sentence') {
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✗ 錯' }));
    return;
  }
  fireEvent.click(screen.getByRole('button', { name: '不知道' }));
  fireEvent.click(screen.getByRole('button', { name: /下一題|看結算/ }));
}

describe('句子（自評）在回合裡', () => {
  it('按「看答案」：在同一個呼叫裡念出句子（iOS 的要求），下面出現「再念一次」', async () => {
    const s = services();
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.sentence', ids: 'tb001' }} />);
    await ready();
    await waitFor(async () => expect((await s.storage.getSettings()).voices.de).toBe('uri:Anna'));
    expect(screen.queryByRole('button', { name: '再念一次' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    // 這裡沒有 await：click 一回來就要已經念了。
    expect(s.speech.spoken).toEqual([{ text: 'Woher kommst du?', lang: 'de-DE', rate: 1, voice: 'Anna' }]);
    expect(s.tts.unlocked).toBe(true);
    expect(screen.getByRole('button', { name: '再念一次' })).toBeTruthy();
    // 還沒按對錯，所以還沒有任何紀錄。
    expect(await s.storage.listAttempts({ lang: 'de' })).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: '再念一次' }));
    expect(s.speech.spoken).toHaveLength(2);
  });

  it('按「對」：直接下一題，沒有回饋畫面，也不再念一次', async () => {
    const s = services();
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.sentence', ids: 'tb001,tb002' }} />);
    await ready();
    expect(count()).toBe('1／2');
    const first = document.querySelector('.sentence-prompt')?.textContent;

    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    const spokenAfterReveal = s.speech.spoken.length;
    fireEvent.click(screen.getByRole('button', { name: '✓ 對' }));

    await waitFor(() => expect(count()).toBe('2／2'));
    expect(document.querySelector('.sentence-prompt')?.textContent).not.toBe(first);
    expect(screen.queryByRole('button', { name: /下一題|看結算/ })).toBeNull();
    expect(screen.getByRole('button', { name: '看答案' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '再念一次' })).toBeNull();
    expect(s.speech.spoken).toHaveLength(spokenAfterReveal);
    await waitFor(async () => expect(await s.storage.listAttempts({ lang: 'de' })).toHaveLength(1));
    expect((await s.storage.listAttempts({ lang: 'de' }))[0]).toMatchObject({ drill: 'de.sentence', ok: true, typed: '' });
  });

  it('設定關掉「答完念一次正解」：看答案不念，按喇叭才念', async () => {
    const s = services();
    await s.storage.patchSettings({ speakAnswer: false });
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.sentence', ids: 'tb001' }} />);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(s.speech.spoken).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: '再念一次' }));
    expect(s.speech.spoken.map((x) => x.text)).toEqual(['Woher kommst du?']);
  });

  it('最後一題按完對錯直接結算；結算列出打的字，用說的那題不寫「沒有作答」', async () => {
    const s = services();
    await due(s, ['tb001', 'tb002']);
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.sentence', ids: 'tb001,tb002' }} />);
    await ready();

    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'Woher bist du' } });
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✗ 錯' }));
    await waitFor(() => expect(count()).toBe('2／2'));
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✗ 錯' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: '這一輪答對 0 題，共 2 題' })).toBeTruthy());
    expect(screen.getByText('你打的：Woher bist du')).toBeTruthy();
    expect(document.body.textContent).not.toContain('沒有作答');
    expect(screen.getByRole('button', { name: '只重測錯題（2 題）' })).toBeTruthy();
    expect(await s.storage.listRounds('de')).toHaveLength(1);
  });

  it('只重測錯題再出同一句：答案是蓋著的，「再念一次」要等按了「看答案」才出現', async () => {
    const s = services();
    await due(s, ['tb001']);
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.sentence', ids: 'tb001' }} />);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✗ 錯' }));
    fireEvent.click(await screen.findByRole('button', { name: '只重測錯題（1 題）' }));
    await waitFor(() => expect(count()).toBe('1／1'));
    expect(screen.getByRole('button', { name: '看答案' })).toBeTruthy();
    expect(screen.queryByText('Woher kommst du?')).toBeNull();
    expect(screen.queryByRole('button', { name: '再念一次' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(screen.getByRole('button', { name: '再念一次' })).toBeTruthy();
  });

  it('其他練習的「沒有作答」照舊', async () => {
    const s = services();
    await due(s, ['nm001']);
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.number', ids: 'nm001' }} />);
    await ready();
    answerWrongAndAdvance();
    await waitFor(() => expect(screen.getByRole('heading', { name: /這一輪答對/ })).toBeTruthy());
    expect(screen.getByText('你打的：（沒有作答）')).toBeTruthy();
  });
});

describe('新的句子：第一次按錯，最後再問同一句', () => {
  it('再問的時候答案是蓋著的、輸入框是空的；按對之後直接結算，不算進分數', async () => {
    const s = services();
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.sentence', ids: 'tb001' }} />);
    await ready();
    expect(count()).toBe('1／1');
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'Woher bist du' } });
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✗ 錯' }));

    await waitFor(() => expect(count()).toBe('2／2'));
    expect(screen.getByText('剛剛的新題，再問一次。')).toBeTruthy();
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('');
    expect(screen.getByRole('button', { name: '看答案' })).toBeTruthy();
    expect(screen.queryByText('Woher kommst du?')).toBeNull();
    expect(screen.queryByRole('button', { name: '再念一次' })).toBeNull();
    expect(await s.storage.getItemStates('de')).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✓ 對' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: '這一輪都是新題，共 1 題' })).toBeTruthy());
    expect(document.querySelectorAll('.summary-row')).toHaveLength(1);
    await waitFor(async () => expect((await s.storage.getItemStates('de'))[0]).toMatchObject({ itemId: 'tb001', status: 'known', reps: 0 }));
  });
});

describe('新的句子按錯：沒有回饋畫面，說明放在下一題上面', () => {
  it('第一句按「錯」：下一題上面寫上一題是新題、最後再問；答完這一題說明就不見', async () => {
    const s = services();
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.sentence', ids: 'tb001,tb002' }} />);
    await ready();
    expect(count()).toBe('1／2');
    expect(screen.queryByText(/上一題是新題/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✗ 錯' }));
    await waitFor(() => expect(count()).toBe('2／3'));
    expect(screen.getByText('上一題是新題，第一次不算。這一輪的最後會再問一次。')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✓ 對' }));
    await waitFor(() => expect(count()).toBe('3／3'));
    expect(screen.queryByText(/上一題是新題/)).toBeNull();
    expect(screen.getByText('剛剛的新題，再問一次。')).toBeTruthy();
  });

  it('練過的句子按錯：不是新題，沒有這行說明，題數也不會變多', async () => {
    const s = services();
    await due(s, ['tb001', 'tb002']);
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.sentence', ids: 'tb001,tb002' }} />);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✗ 錯' }));
    await waitFor(() => expect(count()).toBe('2／2'));
    expect(screen.queryByText(/上一題是新題/)).toBeNull();
  });

  it('要打字的練習已經在回饋畫面說明過：下一題上面不再說一次', async () => {
    const s = services();
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.number', ids: 'nm001,nm008' }} />);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: '不知道' }));
    expect(screen.getByText(/這是新題，第一次不算/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '下一題' }));
    await waitFor(() => expect(count()).toBe('2／3'));
    expect(screen.queryByText(/新題，第一次不算/)).toBeNull();
  });
});

describe('不同練習交替出現時的鍵盤', () => {
  it('換到另一種要打字的練習：先把焦點交給看不見的輸入框，再由新的輸入框接走；排字塊就不接', async () => {
    const s = services();
    await due(s, ['n001', 'n002', 'v001', 'v003', 'c001', 'c013', 'o001', 'tm001', 'nm001', 's001']);
    renderWith(s, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();

    const keeper = document.querySelector('.round-keeper') as HTMLInputElement;
    expect(keeper).toBeTruthy();
    expect(keeper.getAttribute('aria-hidden')).toBe('true');
    expect(keeper.tabIndex).toBe(-1);
    const held = vi.spyOn(keeper, 'focus');

    let typingToTyping = 0;
    let toArrange = 0;
    for (let i = 1; i < 10; i++) {
      const before = currentDrill();
      held.mockClear();
      answerWrongAndAdvance();
      await waitFor(() => expect(count()).toBe(`${i + 1}／10`));
      const after = currentDrill();
      expect(after).not.toBe(before); // 類型輪流出

      if (after === 'de.order') {
        // 下一題不用鍵盤：不去接焦點，讓鍵盤收起來。
        expect(held, `第 ${i + 1} 題`).not.toHaveBeenCalled();
        expect(screen.queryByRole('textbox')).toBeNull();
        toArrange++;
      } else {
        // 下一題要打字：在按鈕的那個呼叫裡先接住焦點，新的輸入框出現後再接走。
        expect(held, `第 ${i + 1} 題`).toHaveBeenCalledTimes(1);
        expect(document.activeElement, `第 ${i + 1} 題`).toBe(screen.getByRole('textbox'));
        typingToTyping++;
      }
    }
    expect(toArrange).toBe(1);
    expect(typingToTyping).toBe(8);
  });

  it('同一種練習連著出：沿用同一個輸入框，不用另外接焦點', async () => {
    const s = services();
    await due(s, VERBS.filter((v) => v.kind === 'separable').map((v) => v.id));
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.verb', kind: 'separable' }} />);
    await ready();
    const keeper = document.querySelector('.round-keeper') as HTMLInputElement;
    const held = vi.spyOn(keeper, 'focus');
    const before = screen.getByRole('textbox');
    answerWrongAndAdvance();
    await waitFor(() => expect(count()).toBe('2／2'));
    expect(screen.getByRole('textbox')).toBe(before);
    expect(held).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(before);
  });

  it('句子接句子也是同一個輸入框', async () => {
    const s = services();
    await due(s, ['s001', 's002']);
    renderWith(s, <RoundScreen lang="de" query={{ drill: 'de.sentence', source: 'own' }} />);
    await ready();
    const before = screen.getByRole('textbox');
    answerWrongAndAdvance();
    await waitFor(() => expect(count()).toBe('2／2'));
    expect(screen.getByRole('textbox')).toBe(before);
    expect(document.activeElement).toBe(before);
  });
});

describe('一輪混合的題', () => {
  it('從頭答到結算：每種練習的題都留下紀錄，結算列出每一題', async () => {
    const s = servicesWithoutPlan();
    await due(s, ['n001', 'v001', 'c001', 'o001', 'tm001', 'nm001', 's001']);
    renderWith(s, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();
    expect(count()).toBe('1／7');
    for (let i = 1; i <= 7; i++) {
      answerWrongAndAdvance();
      if (i < 7) await waitFor(() => expect(count()).toBe(`${i + 1}／7`));
    }
    await waitFor(() => expect(screen.getByRole('heading', { name: '這一輪答對 0 題，共 7 題' })).toBeTruthy());
    await waitFor(async () => expect(await s.storage.listAttempts({ lang: 'de' })).toHaveLength(7));
    const drills = (await s.storage.listAttempts({ lang: 'de' })).map((a) => a.drill).sort();
    expect(drills).toEqual(['de.case', 'de.noun', 'de.number', 'de.order', 'de.sentence', 'de.time', 'de.verb']);
    expect(document.querySelectorAll('.summary-row')).toHaveLength(7);
    expect((await s.storage.listRounds('de'))[0]).toMatchObject({ total: 7, correct: 0 });
  });

  it('回饋時按 Enter 是下一題，換到別種練習也一樣', async () => {
    const s = servicesWithoutPlan();
    await due(s, ['n001', 'v001']);
    renderWith(s, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();
    const before = currentDrill();
    fireEvent.click(screen.getByRole('button', { name: '不知道' }));
    fireEvent.keyDown(document.body, { key: 'Enter' });
    await waitFor(() => expect(count()).toBe('2／2'));
    expect(currentDrill()).not.toBe(before);
    expect(document.activeElement).toBe(screen.getByRole('textbox'));
  });

  it('畫面上沒有計時器、倒數、速度這類東西（時間題顯示的鐘點是題目）', async () => {
    const s = servicesWithoutPlan();
    await due(s, ['v001', 'c001', 'o001', 's001']);
    renderWith(s, <RoundScreen lang="de" query={{ src: 'due' }} />);
    await ready();
    for (let i = 1; i <= 4; i++) {
      expect(document.body.textContent).not.toMatch(/秒|計時|倒數|速度|剩餘時間/);
      expect(document.querySelector('progress, meter, [role="timer"]')).toBeNull();
      answerWrongAndAdvance();
      if (i < 4) await waitFor(() => expect(count()).toBe(`${i + 1}／4`));
    }
  });
});
