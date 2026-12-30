import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import type { ItemState } from '../../../core/types';
import { DE_META, verb } from '../../../test/de-fixtures';
import { testRng } from '../../../test/fixtures';
import { PERSONS, type Person } from '../consts';
import { verbLogic } from './verb.logic';
import { verbDrill } from './verb.view';

const View = verbDrill.render;

/** 指定人稱的一題：只有這個人稱上次答錯，就一定出它。 */
function question(id: string, person: Person) {
  const variants = Object.fromEntries(PERSONS.map((p) => [p, { at: '2026-12-01', ok: p !== person }]));
  return verbLogic.build(verb(id), { rng: testRng(), pack: DE_META, state: { variants } as unknown as ItemState });
}

function input(): HTMLInputElement {
  return screen.getByRole('textbox') as HTMLInputElement;
}

describe('動詞反射的畫面', () => {
  it('作答：顯示人稱、原形、中文和種類，不顯示答案', () => {
    render(<View q={question('v001', 'er')} phase="ask" onAnswer={() => {}} />);
    expect(screen.getByText('er / sie / es + sein')).toBeTruthy();
    expect(screen.getByText('是 · 不規則')).toBeTruthy();
    expect(screen.queryByText(/\bist\b/)).toBeNull();
    expect(document.activeElement).toBe(input());
  });

  it('輸入框關掉自動修正、自動大寫、拼字檢查', () => {
    render(<View q={question('v001', 'du')} phase="ask" onAnswer={() => {}} />);
    const el = input();
    expect(el.getAttribute('autocorrect')).toBe('off');
    expect(el.getAttribute('autocapitalize')).toBe('off');
    expect(el.getAttribute('spellcheck')).toBe('false');
    expect(el.getAttribute('lang')).toBe('de');
  });

  it('打字後送出（Enter 或「檢查」），把打的內容原樣交出去', () => {
    const onAnswer = vi.fn();
    render(<View q={question('v001', 'du')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.input(input(), { target: { value: 'du bist' } });
    fireEvent.submit(input().form as HTMLFormElement);
    expect(onAnswer).toHaveBeenLastCalledWith('du bist');
    fireEvent.click(screen.getByRole('button', { name: '檢查' }));
    expect(onAnswer).toHaveBeenCalledTimes(2);
  });

  it('「不知道」交出空字串', () => {
    const onAnswer = vi.fn();
    render(<View q={question('v001', 'du')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: '不知道' }));
    expect(onAnswer).toHaveBeenCalledWith('');
  });

  it('回饋：對錯、帶主詞的正解、六個人稱（這一題的標出來）、備註', () => {
    const q = question('v001', 'du');
    const { container } = render(<View q={q} phase="feedback" verdict={verbLogic.judge(q, 'ist')} onAnswer={() => {}} />);
    expect(screen.getByText('✗ 應為')).toBeTruthy();
    expect(container.querySelector('.drill-answer')?.textContent).toBe('du bist');
    expect(container.querySelector('.drill-result')?.classList.contains('bad')).toBe(true);
    const forms = Array.from(container.querySelectorAll('.verb-forms span')).map((el) => el.textContent);
    expect(forms).toEqual(['ich bin', 'du bist', 'er ist', 'wir sind', 'ihr seid', 'sie sind']);
    expect(container.querySelector('.verb-forms .now')?.textContent).toBe('du bist');
    expect(screen.getByText('最不規則')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '檢查' })).toBeNull();
  });

  it('回饋：答對是綠的', () => {
    const q = question('v020', 'ich');
    const { container } = render(<View q={q} phase="feedback" verdict={verbLogic.judge(q, 'steige ein')} onAnswer={() => {}} />);
    expect(screen.getByText('✓ 正確')).toBeTruthy();
    expect(container.querySelector('.drill-result')?.classList.contains('ok')).toBe(true);
    expect(container.querySelector('.drill-answer')?.textContent).toBe('ich steige … ein');
  });

  it('換題：輸入框清空，而且是同一個輸入框（手機鍵盤才不會收起來）', () => {
    const q1 = question('v001', 'du');
    const { rerender } = render(<View q={q1} phase="ask" onAnswer={() => {}} />);
    const before = input();
    fireEvent.input(before, { target: { value: 'bist' } });
    rerender(<View q={q1} phase="feedback" verdict={verbLogic.judge(q1, 'bist')} onAnswer={() => {}} />);
    expect(input()).toBe(before);
    expect(input().value).toBe('bist');
    rerender(<View q={question('v003', 'ich')} phase="ask" onAnswer={() => {}} />);
    expect(input()).toBe(before);
    expect(input().value).toBe('');
    expect(screen.getByText('ich + können')).toBeTruthy();
  });

  it('畫面上沒有計時、倒數、秒數（舊頁面的「2 秒內答出」不做）', () => {
    const q = question('v001', 'du');
    const { container, rerender } = render(<View q={q} phase="ask" onAnswer={() => {}} />);
    expect(container.textContent).not.toMatch(/秒|計時|倒數|速度/);
    rerender(<View q={q} phase="feedback" verdict={verbLogic.judge(q, 'bist')} onAnswer={() => {}} />);
    expect(container.textContent).not.toMatch(/秒|計時|倒數|速度/);
    expect(container.querySelector('progress, meter, [role="timer"]')).toBeNull();
  });

  it('首頁依子集和種類列出範圍', () => {
    expect(verbDrill.browseBy).toEqual(['sets', 'kind']);
  });
});
