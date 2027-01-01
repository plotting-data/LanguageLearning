import { fireEvent, render, screen, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import type { TextItem } from '../content/schema/shared';
import { SayStep, TextPath } from './TextPath';
import { TextReader, type PlayHandlers, type ReaderCore } from './TextReader';
import { spokenText } from './textpath.logic';

// 念法另外寫（say）：合成語音照原文念不對的那一行，交給語音的是 say，畫面上顯示的、查字用的還是原文。
// 每一個會念出一行的地方都要用到它；漏掉一個，那裡聽到的就是念錯的那一句。
// 內容是編的。

const N = '\u00a0';

const TEXT: TextItem = {
  id: 'tx900',
  type: 'text',
  title: '麵包店',
  kind: 'dialogue',
  level: 1,
  intro: [
    { text: 'Il y a une boulangerie.', zh: '有一家麵包店。' },
    { text: 'Il y en a plus.', zh: '沒有了。', say: 'Il y en a plu.' },
  ],
  lines: [
    { text: `Un croissant${N}?`, zh: '一個可頌？', speaker: 'A' },
    { text: 'Y en a plus.', zh: '沒有了。', speaker: 'B', say: 'Y en a plu.' },
    { text: 'Bon. Un café, alors.', zh: '好吧。那來一杯咖啡。', speaker: 'A' },
  ],
  say: { line: 2 },
  order: 900,
  addedOn: '2027-01-01',
  rev: 1,
};

function player() {
  const log: string[] = [];
  const core: ReaderCore = {
    lang: 'fr',
    text: TEXT,
    gloss: () => [],
    onSpeak: (text) => void log.push(`speak:${text}`),
    onPlayAll: (texts: readonly string[], _on: PlayHandlers) => void log.push(`all:${texts.join(' | ')}`),
    onStop: () => undefined,
  };
  return { log, core };
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const shown = () => Array.from(document.querySelectorAll('.ttext')).map((p) => p.textContent);

describe('法文的標點：前面那個不換行的空白跟著字走', () => {
  it('? ! 和它前面的不換行空白，和前面那個字包在同一組裡，不會自己掉到下一行', () => {
    const { core } = player();
    render(<TextReader {...core} mode="read" modeHref={(mode) => `#/fr/text/tx900?mode=${mode}`} />);
    const first = document.querySelectorAll('.tlines:not([aria-label]) .ttext')[0] as HTMLElement;
    expect(first.textContent).toBe(`Un croissant${N}?`);
    expect(Array.from(first.querySelectorAll('.tgroup')).map((group) => group.textContent)).toEqual(['Un', `croissant${N}?`]);
    // 一組外面沒有落單的標點，也沒有落單的不換行空白：只剩字和字之間的一般空白。
    const loose = Array.from(first.childNodes).filter((node) => node.nodeType === 3).map((node) => node.textContent ?? '');
    expect(loose.join('')).toBe(' ');
    // 點的還是那個字，標點不在按鈕裡。
    expect(screen.getAllByRole('button', { name: 'croissant' })[0]?.textContent).toBe('croissant');
  });

  it('窄的不換行空白（U+202F）也一樣；字和字之間單獨的不換行空白不動', () => {
    const { core } = player();
    const text: TextItem = { ...TEXT, intro: undefined, lines: [{ text: 'Ça va\u202f! À 20\u00a0heures.', zh: '好！八點。', speaker: 'A' }, { text: 'Oui.', zh: '好。', speaker: 'B' }] };
    render(<TextReader {...core} text={text} mode="read" modeHref={() => '#'} />);
    const first = document.querySelectorAll('.tlines .ttext')[0] as HTMLElement;
    expect(first.textContent).toBe('Ça va\u202f! À 20\u00a0heures.');
    expect(Array.from(first.querySelectorAll('.tgroup')).map((group) => group.textContent)).toEqual(['Ça', 'va\u202f!', 'À', '20', 'heures.']);
  });
});

describe('念法另外寫（say）', () => {
  it('有寫就念它，沒寫就念原文', () => {
    expect(spokenText({ text: 'Y en a plus.', say: 'Y en a plu.' })).toBe('Y en a plu.');
    expect(spokenText({ text: 'Bon.' })).toBe('Bon.');
    expect(spokenText({ text: 'Bon.', say: undefined })).toBe('Bon.');
  });

  it('今天的路：大意、聽、讀、再聽，每一步念的都是 say；畫面上的字還是原文', () => {
    const { log, core } = player();
    render(<TextPath {...core} stage="first" produce={false} onDone={() => undefined} />);

    // 先讀大意。
    click('播大意第 2 句');
    click('播大意第 1 句');
    expect(log).toEqual(['speak:Il y en a plu.', 'speak:Il y a une boulangerie.']);
    expect(shown()).toEqual(['Il y a une boulangerie.', 'Il y en a plus.']);

    // 聽：連播和單句。
    click('讀好了，聽那一段');
    click('▶ 聽一遍');
    expect(log.at(-1)).toBe(`all:Un croissant${N}? | Y en a plu. | Bon. Un café, alors.`);
    click('播第 2 句');
    expect(log.at(-1)).toBe('speak:Y en a plu.');

    // 說說大意 → 讀。
    click('下一步');
    click('說了，看原文');
    expect(shown()).toEqual([`Un croissant${N}?`, 'Y en a plus.', 'Bon. Un café, alors.']);
    click('播第 2 句');
    expect(log.at(-1)).toBe('speak:Y en a plu.');
    // 點字查的是原文的字。
    expect(screen.getByRole('button', { name: 'plus' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'plu' })).toBeNull();

    // 再聽一遍。
    click('讀完了，再聽一遍');
    click('▶ 再聽一遍');
    expect(log.at(-1)).toBe(`all:Un croissant${N}? | Y en a plu. | Bon. Un café, alors.`);
  });

  it('今天的路：對照原文的那一步也一樣', () => {
    const { log, core } = player();
    render(<TextPath {...core} stage="retell" produce={false} onDone={() => undefined} />);
    click('▶ 聽一遍');
    expect(log.at(-1)).toContain('Y en a plu.');
    click('下一步');
    click('說了，看原文');
    click('播第 2 句');
    expect(log.at(-1)).toBe('speak:Y en a plu.');
    expect(shown()).toContain('Y en a plus.');
  });

  it('第三步「說一句」：顯示原文，念的是 say', () => {
    const log: string[] = [];
    render(<SayStep lang="fr" text={TEXT} onSpeak={(text) => void log.push(text)} onDone={() => undefined} />);
    expect(shown()).toEqual(['Y en a plus.']);
    click('▶ 聽這一句');
    expect(log).toEqual(['Y en a plu.']);
  });

  it('文章：讀（連播、單句、大意）和聽', () => {
    const { log, core } = player();
    const view = render(<TextReader {...core} mode="read" modeHref={(mode) => `#/fr/text/tx900?mode=${mode}`} />);
    click('▶ 連播');
    expect(log.at(-1)).toBe(`all:Un croissant${N}? | Y en a plu. | Bon. Un café, alors.`);
    click('播第 2 句');
    expect(log.at(-1)).toBe('speak:Y en a plu.');
    // 大意收著，打開之後每一句可以聽。
    const intro = screen.getByRole('list', { name: '大意', hidden: true });
    fireEvent.click(within(intro).getByRole('button', { name: '播大意第 2 句', hidden: true }));
    expect(log.at(-1)).toBe('speak:Il y en a plu.');
    expect(shown()).toContain('Y en a plus.');
    expect(shown()).not.toContain('Y en a plu.');

    view.rerender(<TextReader {...core} mode="listen" modeHref={(mode) => `#/fr/text/tx900?mode=${mode}`} />);
    click('▶ 連播');
    expect(log.at(-1)).toBe(`all:Un croissant${N}? | Y en a plu. | Bon. Un café, alors.`);
    click('播第 2 句');
    expect(log.at(-1)).toBe('speak:Y en a plu.');
  });

  it('文章：你來說。自動播對方的台詞、看答案念我的台詞，都是 say', () => {
    const { log, core } = player();
    render(<TextReader {...core} mode="speak" modeHref={(mode) => `#/fr/text/tx900?mode=${mode}`} />);
    // 預設當 B：對方先講，輪到我的是有另外寫念法的那一句。
    click('開始');
    expect(log).toEqual([`all:Un croissant${N}?`]);
    click('看答案');
    expect(log.at(-1)).toBe('speak:Y en a plu.');
    expect(shown().at(-1)).toBe('Y en a plus.');

    // 換成當 A：對方的那一句是自動播的。
    click('重來');
    fireEvent.click(within(screen.getByRole('group', { name: '我是哪個說話者' })).getByRole('button', { name: 'A' }));
    click('開始');
    click('看答案');
    expect(log.at(-1)).toBe(`speak:Un croissant${N}?`);
    click('下一句');
    expect(log.at(-1)).toBe('all:Y en a plu.');
    expect(shown()).toContain('Y en a plus.');
  });
});
