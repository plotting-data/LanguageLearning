import { act, fireEvent, screen, waitFor } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import type { TextItem } from '../../content/schema/shared';
import { readTextLog } from '../../core/reading';
import { DE_DRILL_ITEMS, DE_VIEW_ITEMS, deContent, dePack } from '../../test/de-pack';
import { textItem } from '../../test/de-fixtures';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { TodayScreen } from './Today';

// 今天的路的第二、三步：聽讀今天這一篇、說一句、結束畫面。
// 固定的時鐘是 2026-12-30（週三）。測試語言包有三篇文章：tx001（對話）、tx010、tx012（短文）。

const TODAY = '2026-12-30';

function services(): TestServices {
  return makeServices({ overrides: { content: deContent() } });
}

async function seen(s: TestServices, id: string, entries: unknown[]) {
  await s.storage.setPackState({ lang: 'de', kind: 'text', id, value: { seen: entries }, updatedAt: `${TODAY}T08:30:00.000Z` });
}

async function logOf(s: TestServices, id: string) {
  return readTextLog((await s.storage.getPackState('de', 'text', id))?.value).seen;
}

/** 現在是第幾個小步驟、叫什麼：「1／4 先聽一遍」。 */
const stepTitle = () => {
  const el = document.querySelector('.path-step');
  const count = el?.querySelector('.path-count')?.textContent?.trim() ?? '';
  return `${count} ${(el?.textContent ?? '').replace(count, '').trim()}`;
};
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('今天這一篇：第一次（聽、讀、再聽）', () => {
  it('照順序走四個小步驟；每一步一顆主要的按鈕；走完記一筆，接著是說一句', async () => {
    const s = services();
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByRole('heading', { name: 'L1 · 從哪裡來' })).toBeTruthy();
    expect(screen.getByText('第一次：聽、讀、再聽。')).toBeTruthy();

    // 1. 聽：原文遮住。按了才開始念（在同一個點擊裡），然後主要的按鈕變成下一步。
    expect(stepTitle()).toBe('1／4 先聽一遍');
    expect(screen.queryByText('Hallo! Woher kommst du?')).toBeNull();
    const mainButtons = () => Array.from(document.querySelectorAll('main .row > .btn')).map((b) => `${b.textContent?.trim()}${b.classList.contains('pri') ? '*' : ''}`);
    expect(mainButtons()).toEqual(['▶ 聽一遍*', '下一步']);
    expect(s.speech.spoken).toEqual([]);
    const play = screen.getByRole('button', { name: '▶ 聽一遍' });
    const next = screen.getByRole('button', { name: '下一步' });
    click('▶ 聽一遍');
    expect(s.speech.spoken[0]?.text).toBe('Hallo! Woher kommst du?');
    expect(s.speech.spoken).toHaveLength(textItem('tx001').lines.length);
    // 兩顆按鈕還是原本那兩顆、位置沒換，只是主要的變成「下一步」：連點兩下不會把這一步跳過。
    expect(mainButtons()).toEqual(['▶ 聽一遍', '■ 停止', '下一步*']);
    expect(screen.getByRole('button', { name: '▶ 聽一遍' })).toBe(play);
    expect(screen.getByRole('button', { name: '下一步' })).toBe(next);
    click('下一步');

    // 2. 說說大意：文章也要有提取。
    expect(stepTitle()).toBe('2／4 說說大意');
    click('說了，看原文');

    // 3. 讀：看得到字，可以點字。
    expect(stepTitle()).toBe('3／4 讀一遍');
    expect(document.querySelectorAll('.tline')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Tisch' }));
    expect(screen.getByText('der Tisch')).toBeTruthy();
    click('讀完了，再聽一遍');

    // 4. 再聽：原文又遮住。
    expect(stepTitle()).toBe('4／4 再聽一遍');
    expect(screen.queryByRole('button', { name: 'Tisch' })).toBeNull();
    expect(await logOf(s, 'tx001')).toEqual([]);
    click('聽完了');

    // 記了一筆，也算今天碰過。
    await waitFor(async () => expect(await logOf(s, 'tx001')).toEqual([{ day: TODAY, stage: 'first' }]));
    expect(await s.storage.listTouches('de')).toMatchObject([{ day: TODAY, how: 'open' }]);

    // 第三步：說一句。沒寫 say 就用第一行。
    expect(await screen.findByRole('heading', { name: '說一句' })).toBeTruthy();
    expect(screen.getByText('Hallo! Woher kommst du?')).toBeTruthy();
    const before = s.speech.spoken.length;
    click('▶ 聽這一句');
    expect(s.speech.spoken[before]?.text).toBe('Hallo! Woher kommst du?');
    click('說了');
    await waitFor(async () => expect(await logOf(s, 'tx001')).toEqual([{ day: TODAY, stage: 'first', said: true }]));
  });

  it('文章有寫 say：用那一行，顯示提示', async () => {
    const withSay: TextItem = { ...textItem('tx001'), say: { line: 2, hint: '換成你自己的國家' } };
    const s = makeServices({ overrides: { content: deContent(dePack(), { ...DE_VIEW_ITEMS, text: [withSay] }) } });
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first' }]);
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByRole('heading', { name: '說一句' })).toBeTruthy();
    expect(screen.getByText('Ich komme aus Österreich.')).toBeTruthy();
    expect(screen.getByText('提示：換成你自己的國家')).toBeTruthy();
  });
});

describe('今天這一篇：第二次、重述', () => {
  it('第二次只聽；是對話就接你來說，說完一輪才算做完', async () => {
    const s = services();
    await seen(s, 'tx001', [{ day: '2026-12-29', stage: 'first', said: true }]);
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByText('第二次：這次只聽。')).toBeTruthy();
    expect(stepTitle()).toBe('1／2 先聽一遍');
    click('▶ 聽一遍');
    click('下一步');
    expect(stepTitle()).toBe('2／2 你來說');
    click('開始');
    // 我是 B：兩句台詞，各按「看答案」再「下一句」。
    click('看答案');
    click('下一句');
    click('看答案');
    click('下一句');
    expect(screen.getByText('這一輪說完了。')).toBeTruthy();
    click('做完了');
    await waitFor(async () =>
      expect(await logOf(s, 'tx001')).toEqual([
        { day: '2026-12-29', stage: 'first', said: true },
        { day: TODAY, stage: 'again' },
      ]),
    );
    expect(await screen.findByRole('heading', { name: '說一句' })).toBeTruthy();
  });

  it('短文的第二次只有聽', async () => {
    const s = makeServices({ overrides: { content: deContent(dePack(), { ...DE_VIEW_ITEMS, text: [textItem('tx010')] }) } });
    await seen(s, 'tx010', [{ day: '2026-12-29', stage: 'first' }]);
    renderWith(s, <TodayScreen lang="de" />);
    await screen.findByText('第二次：這次只聽。');
    expect(stepTitle()).toBe('1／1 先聽一遍');
    click('▶ 聽一遍');
    click('聽完了');
    await waitFor(async () => expect((await logOf(s, 'tx010')).at(-1)).toEqual({ day: TODAY, stage: 'again' }));
  });

  it('到了該重述的那一篇排在前面：先重述上次那一篇，再開今天這一篇', async () => {
    const s = services();
    await seen(s, 'tx001', [
      { day: '2026-12-22', stage: 'first' },
      { day: '2026-12-23', stage: 'again' },
    ]);
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByRole('heading', { name: 'L1 · 從哪裡來' })).toBeTruthy();
    expect(screen.getByText('先把上次那一篇重述一次，再開今天這一篇。')).toBeTruthy();
    expect(stepTitle()).toBe('1／1 重述');
    // 只給關鍵字，原文要自己打開。
    expect(screen.getByText('kommen aus')).toBeTruthy();
    expect(screen.queryByText('Ich komme aus Österreich.')).toBeNull();
    click('說完了');
    await waitFor(async () => expect((await logOf(s, 'tx001')).at(-1)).toEqual({ day: TODAY, stage: 'retell' }));

    // 接著是今天這一篇：下一篇還沒開過的。
    expect(await screen.findByRole('heading', { name: 'L2 · 搭車' })).toBeTruthy();
    expect(stepTitle()).toBe('1／4 先聽一遍');
  });
});

describe('今天這一篇：結束與例外', () => {
  it('三步走完、今天的複習也做了：結束畫面只有回首頁', async () => {
    const s = services();
    await s.storage.saveRound({
      id: 'r1',
      lang: 'de',
      at: `${TODAY}T08:00:00.000Z`,
      day: TODAY,
      source: 'due',
      scopeLabel: '今天的複習',
      drills: [],
      total: 3,
      correct: 3,
      itemIds: [],
    });
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByRole('heading', { name: '今天做完了' })).toBeTruthy();
    expect(screen.getByText(/聽讀的是「L1 · 從哪裡來」。下一次，這一篇改成只聽。/)).toBeTruthy();
    const buttons = Array.from(document.querySelectorAll('main .btn'));
    expect(buttons.map((b) => [b.textContent?.trim(), b.getAttribute('href')])).toEqual([['回首頁', '#/']]);
  });

  it('直接進來、今天的複習還沒做：唯一的按鈕是去做複習', async () => {
    const s = services();
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByRole('heading', { name: '聽讀做完了' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '做今天的複習' }).getAttribute('href')).toBe('#/de/round?src=due&path=1');
  });

  it('中途離開再回來：接在還沒做的那一步', async () => {
    const s = services();
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first' }]);
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByRole('heading', { name: '說一句' })).toBeTruthy();
  });

  it('這個語言沒有文章：說明，給一條回去的路', async () => {
    const s = makeServices({ overrides: { content: deContent(dePack(DE_DRILL_ITEMS), { ...DE_VIEW_ITEMS, text: [] }) } });
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByText('德文還沒有可以聽讀的文章。')).toBeTruthy();
    expect(screen.getByRole('link', { name: '回首頁' }).getAttribute('href')).toBe('#/');
  });

  it('換小步驟的時候正在播的會停；畫面上沒有計時、倒數這類東西', async () => {
    const s = services();
    renderWith(s, <TodayScreen lang="de" />);
    await screen.findByRole('heading', { name: 'L1 · 從哪裡來' });
    click('▶ 聽一遍');
    s.speech.begin();
    const cancels = s.speech.cancels;
    click('下一步');
    expect(s.speech.cancels).toBeGreaterThan(cancels);
    expect(document.body.textContent).not.toMatch(/秒|計時|倒數|速度|剩餘時間/);
    expect(document.querySelector('progress, meter, [role="timer"]')).toBeNull();
  });
});

describe('今天這一篇：跨過半夜', () => {
  it('聽讀完之後過了半夜才按「說了」：記在原本那一天，接著是結束畫面，不是隔天的下一次', async () => {
    const s = services();
    s.clock.set('2026-12-30T23:58:00');
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first' }]);
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByRole('heading', { name: '說一句' })).toBeTruthy();

    // 過了半夜。畫面一直開著，沒有回到前景的事件。
    s.clock.set('2026-12-31T00:01:00');
    click('說了');
    await waitFor(async () => expect(await logOf(s, 'tx001')).toEqual([{ day: TODAY, stage: 'first', said: true }]));
    expect(await screen.findByRole('heading', { name: /做完了/ })).toBeTruthy();
    expect(screen.queryByText('第二次：這次只聽。')).toBeNull();
  });

  it('做到一半過了半夜才走完：整篇記在開始的那一天', async () => {
    const s = services();
    s.clock.set('2026-12-30T23:58:00');
    await seen(s, 'tx001', [{ day: '2026-12-29', stage: 'first' }]);
    renderWith(s, <TodayScreen lang="de" />);
    await screen.findByText('第二次：這次只聽。');
    click('▶ 聽一遍');
    s.clock.set('2026-12-31T00:02:00');
    click('下一步');
    click('開始');
    click('看答案');
    click('下一句');
    click('看答案');
    click('下一句');
    click('做完了');
    await waitFor(async () => expect((await logOf(s, 'tx001')).at(-1)).toEqual({ day: TODAY, stage: 'again' }));
    expect(await screen.findByRole('heading', { name: '說一句' })).toBeTruthy();
  });

  it('回到前景時才換成新的一天：隔天叫回來，接的是這一篇的下一次', async () => {
    const s = services();
    await seen(s, 'tx001', [{ day: TODAY, stage: 'first', said: true }]);
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByRole('heading', { name: /做完了/ })).toBeTruthy();

    s.clock.advanceDays(1);
    act(() => {
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(await screen.findByText('第二次：這次只聽。')).toBeTruthy();
  });
});


describe('今天這一篇：點字紀錄', () => {
  const clicked = async (s: TestServices) => ((await s.storage.getPackState('de', 'gloss', 'main'))?.value as { clicked?: Record<string, string> } | undefined)?.clicked;

  it('讀的那一步點開一個字會記一筆，記在進來這個畫面的那一天', async () => {
    const s = services();
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByRole('heading', { name: 'L1 · 從哪裡來' })).toBeTruthy();
    click('▶ 聽一遍');
    click('下一步');
    click('說了，看原文');
    expect(stepTitle()).toBe('3／4 讀一遍');
    // 做到一半過了半夜：還是記在開始的那一天，和讀聽紀錄同一天。
    s.clock.set('2026-12-31T00:05:00');
    fireEvent.click(screen.getByRole('button', { name: 'Tisch' }));
    await waitFor(async () => expect(await clicked(s)).toEqual({ n001: TODAY }));
  });

  it('先重述上一篇的時候，打開原文點字也會記', async () => {
    const s = services();
    // tx001 第一次、第二次都做過，離第二次滿六天：今天先重述它，再開下一篇。
    await seen(s, 'tx001', [
      { day: '2026-12-20', stage: 'first' },
      { day: '2026-12-22', stage: 'again' },
    ]);
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByText('先把上次那一篇重述一次，再開今天這一篇。')).toBeTruthy();
    click('顯示原文');
    fireEvent.click(screen.getByRole('button', { name: 'Tisch' }));
    await waitFor(async () => expect(await clicked(s)).toEqual({ n001: TODAY }));
  });

  it('只聽的那一步打開一行、點字不會記（那裡點字沒有作用）', async () => {
    const s = services();
    renderWith(s, <TodayScreen lang="de" />);
    expect(await screen.findByRole('heading', { name: 'L1 · 從哪裡來' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '顯示第 3 句' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tisch' }));
    await act(async () => {});
    expect(await clicked(s)).toBeUndefined();
    expect(document.querySelector('.tgloss')).toBeNull();
  });
});
