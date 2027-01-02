import { fireEvent, render, screen, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import type { TextItem } from '../content/schema/shared';
import { TextPath } from './TextPath';
import { TextReader, type PlayHandlers, type ReaderCore } from './TextReader';
import { defaultRole } from './roleplay.logic';

// 「你來說」輪到自己時只給情境（行的 cue）、預設當哪一個說話者（文章的 role）、
// 聽完說大意用哪個語言說（gistIn）。三樣都是可以不寫的：沒寫的文章和原本一模一樣。
// 內容是編的。

const CUED: TextItem = {
  id: 'tx900',
  type: 'text',
  title: '上週的會議',
  kind: 'dialogue',
  level: 1,
  role: 'A',
  lines: [
    { text: 'So, how was your week?', zh: '這週過得怎麼樣？', speaker: 'A', cue: '開場：問學生這週過得怎麼樣。' },
    { text: 'It was busy. I had a big meeting.', zh: '很忙。我開了一個大會。', speaker: 'B' },
    { text: 'Oh, what was it about?', zh: '喔，是關於什麼的？', speaker: 'A', cue: '接住他說的，追問一句。' },
    { text: 'About the new project.', zh: '關於新的專案。', speaker: 'B' },
    { text: 'I see.', zh: '了解。', speaker: 'A' },
  ],
  keywords: ['how was your week', 'what was it about'],
  order: 900,
  addedOn: '2027-01-01',
  rev: 1,
};

/** 同一篇，但沒有寫情境和角色：要和原本的行為一樣。 */
const PLAIN: TextItem = { ...CUED, role: undefined, lines: CUED.lines.map(({ cue: _cue, ...line }) => line) };

function player(text: TextItem) {
  const log: string[] = [];
  const core: ReaderCore = {
    lang: 'en',
    text,
    gloss: () => [],
    onSpeak: (said) => void log.push(`speak:${said}`),
    onPlayAll: (texts: readonly string[], _on: PlayHandlers) => void log.push(`all:${texts.join(' | ')}`),
    onStop: () => undefined,
  };
  return { log, core };
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const mine = () => document.querySelector('.tline.mine .tbody') as HTMLElement;
const roleOf = () => screen.getByRole('group', { name: '我是哪個說話者' }).querySelector('[aria-pressed="true"]')?.textContent;

describe('預設當哪一個說話者', () => {
  it('文章有指定就是他；指定的人不在對話裡、或沒指定，照舊是第二個出現的', () => {
    const lines = [{ speaker: 'A' }, { speaker: 'B' }, { speaker: 'C' }];
    expect(defaultRole(lines, 'A')).toBe('A');
    expect(defaultRole(lines, 'C')).toBe('C');
    expect(defaultRole(lines, 'Z')).toBe('B');
    expect(defaultRole(lines, undefined)).toBe('B');
    expect(defaultRole(lines)).toBe('B');
  });

  it('「你來說」一進來選好的就是文章指定的那一個', () => {
    const { core } = player(CUED);
    render(<TextReader {...core} mode="speak" modeHref={() => '#'} />);
    expect(roleOf()).toBe('A');
  });

  it('沒有指定的文章照舊是第二個出現的', () => {
    const { core } = player(PLAIN);
    render(<TextReader {...core} mode="speak" modeHref={() => '#'} />);
    expect(roleOf()).toBe('B');
  });
});

describe('「你來說」輪到自己時只給情境', () => {
  it('有寫情境的文章，說明寫的是「只給情境」', () => {
    const { core } = player(CUED);
    render(<TextReader {...core} mode="speak" modeHref={() => '#'} />);
    expect(screen.getByText(/輪到自己時只給情境/)).toBeTruthy();
    expect(screen.queryByText(/輪到自己時只給中文/)).toBeNull();
  });

  it('輪到自己：看到的是情境，沒有那一句，也沒有中文翻譯', () => {
    const { core, log } = player(CUED);
    render(<TextReader {...core} mode="speak" modeHref={() => '#'} />);
    click('開始');
    // 我是 A，第一句就是我的：前面沒有要自動播的。
    expect(log).toEqual([]);
    expect(mine().textContent).toBe('開場：問學生這週過得怎麼樣。');
    expect(document.body.textContent).not.toContain('So, how was your week?');
    expect(document.body.textContent).not.toContain('這週過得怎麼樣？');
  });

  it('看答案：念出那一句，顯示那一句和中文；情境還在', () => {
    const { core, log } = player(CUED);
    render(<TextReader {...core} mode="speak" modeHref={() => '#'} />);
    click('開始');
    click('看答案');
    expect(log).toEqual(['speak:So, how was your week?']);
    expect(mine().querySelector('.ttext')?.textContent).toBe('So, how was your week?');
    expect(mine().querySelector('.tzh')?.textContent).toBe('這週過得怎麼樣？');
    expect(mine().textContent).toContain('開場：問學生這週過得怎麼樣。');
  });

  it('下一句：自動播對方的台詞，再停在我的下一句的情境', () => {
    const { core, log } = player(CUED);
    render(<TextReader {...core} mode="speak" modeHref={() => '#'} />);
    click('開始');
    click('看答案');
    click('下一句');
    expect(log.at(-1)).toBe('all:It was busy. I had a big meeting.');
    expect(mine().textContent).toBe('接住他說的，追問一句。');
  });

  it('同一篇裡沒有寫情境的那一行，照舊顯示中文，看答案時不重複顯示', () => {
    const { core } = player(CUED);
    render(<TextReader {...core} mode="speak" modeHref={() => '#'} />);
    click('開始');
    click('看答案');
    click('下一句');
    click('看答案');
    click('下一句');
    // 第五行（I see.）沒有寫情境。
    expect(mine().textContent).toBe('了解。');
    click('看答案');
    expect(mine().querySelector('.ttext')?.textContent).toBe('I see.');
    expect(mine().querySelectorAll('.tzh')).toHaveLength(0);
  });

  it('換成當對方（他的台詞沒有寫情境）：說明跟著換成「只給中文」，輪到自己顯示中文', () => {
    const { core } = player(CUED);
    render(<TextReader {...core} mode="speak" modeHref={() => '#'} />);
    expect(screen.getByText(/輪到自己時只給情境/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole('group', { name: '我是哪個說話者' })).getByRole('button', { name: 'B' }));
    expect(roleOf()).toBe('B');
    expect(screen.getByText(/輪到自己時只給中文/)).toBeTruthy();
    expect(screen.queryByText(/輪到自己時只給情境/)).toBeNull();
    click('開始');
    expect(mine().textContent).toBe('很忙。我開了一個大會。');
  });

  it('沒有寫情境的文章和原本一樣：說明是「只給中文」，輪到自己顯示中文', () => {
    const { core } = player(PLAIN);
    render(<TextReader {...core} mode="speak" modeHref={() => '#'} />);
    expect(screen.getByText('選自己是誰。對方的台詞會自動播出來；輪到自己時只給中文，先說出來，再按「看答案」。')).toBeTruthy();
    click('開始');
    // 我是 B：先播 A 的第一句，停在我的第一句。
    expect(mine().textContent).toBe('很忙。我開了一個大會。');
    click('看答案');
    expect(mine().querySelector('.ttext')?.textContent).toBe('It was busy. I had a big meeting.');
    expect(mine().querySelectorAll('.tzh')).toHaveLength(0);
  });
});

describe('聽完說大意，用哪個語言說', () => {
  const gistNote = () => Array.from(document.querySelectorAll('.view-note')).map((p) => p.textContent).find((t) => t?.includes('說說看'));

  function toGist(gistIn?: string) {
    const { core } = player(PLAIN);
    render(<TextPath {...core} stage="first" gistIn={gistIn} onDone={() => undefined} />);
    click('下一步');
  }

  it('沒有指定：用中文說，字和原本一模一樣', () => {
    toGist();
    expect(gistNote()).toBe('先不看字，用中文說說看：這一篇在講什麼？說不完整沒關係，說了再看原文。');
  });

  it('語言包開了「用這個語言說」：寫的是那個語言的名字', () => {
    toGist('英文');
    expect(gistNote()).toBe('先不看字，用英文說說看：這一篇在講什麼？說不完整沒關係，說了再看原文。');
  });
});
