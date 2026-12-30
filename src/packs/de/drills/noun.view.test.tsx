import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { TEST_META, TEST_NOUNS } from '../../../test/fixtures';
import { testRng } from '../../../test/fixtures';
import { nounLogic } from './noun.logic';
import { nounDrill } from './noun.view';

const View = nounDrill.render;

function question(id: string) {
  const noun = TEST_NOUNS.find((n) => n.id === id);
  if (!noun) throw new Error(id);
  return nounLogic.build(noun, { rng: testRng(), pack: TEST_META });
}

function input(): HTMLInputElement {
  return screen.getByRole('textbox') as HTMLInputElement;
}

describe('名詞性別的畫面', () => {
  it('作答：顯示中文和主題，不顯示答案', () => {
    render(<View q={question('n001')} phase="ask" onAnswer={() => {}} />);
    expect(screen.getByText('桌子')).toBeTruthy();
    expect(screen.getByText('家具')).toBeTruthy();
    expect(screen.queryByText(/Tisch$/)).toBeNull();
    expect(input().placeholder).toBe('der Tisch, Tische');
  });

  it('輸入框關掉自動修正、自動大寫、拼字檢查', () => {
    render(<View q={question('n001')} phase="ask" onAnswer={() => {}} />);
    const el = input();
    expect(el.getAttribute('autocorrect')).toBe('off');
    expect(el.getAttribute('autocapitalize')).toBe('off');
    expect(el.getAttribute('autocomplete')).toBe('off');
    expect(el.getAttribute('spellcheck')).toBe('false');
    expect(el.getAttribute('lang')).toBe('de');
  });

  it('打字後送出，把打的內容原樣交出去', () => {
    const onAnswer = vi.fn();
    render(<View q={question('n001')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.input(input(), { target: { value: 'der Tisch, Tische' } });
    fireEvent.submit(input().form as HTMLFormElement);
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onAnswer).toHaveBeenCalledWith('der Tisch, Tische');
  });

  it('按「檢查」也是送出', () => {
    const onAnswer = vi.fn();
    render(<View q={question('n001')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.input(input(), { target: { value: 'die Tisch' } });
    fireEvent.click(screen.getByRole('button', { name: '檢查' }));
    expect(onAnswer).toHaveBeenCalledWith('die Tisch');
  });

  it('「不知道」交出空字串', () => {
    const onAnswer = vi.fn();
    render(<View q={question('n001')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.input(input(), { target: { value: 'der' } });
    fireEvent.click(screen.getByRole('button', { name: '不知道' }));
    expect(onAnswer).toHaveBeenCalledWith('');
  });

  it('輸入法選字用的 Enter 不會送出', () => {
    render(<View q={question('n001')} phase="ask" onAnswer={() => {}} />);
    const composing = new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true });
    input().dispatchEvent(composing);
    expect(composing.defaultPrevented).toBe(true);

    const plain = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    input().dispatchEvent(plain);
    expect(plain.defaultPrevented).toBe(false);
  });

  it('回饋：逐項對錯、完整正解、冠詞帶性別色、音標、備註', () => {
    const q = question('n002');
    const verdict = nounLogic.judge(q, 'die Stuhl, Stuhle');
    const { container } = render(<View q={q} phase="feedback" verdict={verdict} onAnswer={() => {}} />);
    expect(screen.getByText('性別 ✗')).toBeTruthy();
    expect(screen.getByText('單字 ✓')).toBeTruthy();
    expect(screen.getByText('複數 ✗')).toBeTruthy();
    const article = container.querySelector('.noun-article');
    expect(article?.textContent).toBe('der');
    expect(article?.classList.contains('g-m')).toBe(true);
    expect(container.querySelector('.noun-answer')?.textContent).toBe('der Stuhl, die Stühle');
    expect(screen.getByText('複數變音 ü')).toBeTruthy();
    expect(container.querySelector('.noun-result')?.classList.contains('bad')).toBe(true);
    expect(screen.queryByRole('button', { name: '檢查' })).toBeNull();
  });

  it('回饋：答對是綠的；有女性形的職業會列出女性形', () => {
    const q = question('n013');
    const { container } = render(<View q={q} phase="feedback" verdict={nounLogic.judge(q, 'die Lehrerin')} onAnswer={() => {}} />);
    expect(container.querySelector('.noun-result')?.classList.contains('ok')).toBe(true);
    expect(screen.getByText('die Lehrerin')).toBeTruthy();
  });

  it('回饋時不能再送出，輸入框的字也改不了', () => {
    const onAnswer = vi.fn();
    const q = question('n001');
    const { rerender } = render(<View q={q} phase="ask" onAnswer={onAnswer} />);
    fireEvent.input(input(), { target: { value: 'der Tisch' } });
    rerender(<View q={q} phase="feedback" verdict={nounLogic.judge(q, 'der Tisch')} onAnswer={onAnswer} />);
    expect(input().value).toBe('der Tisch');

    fireEvent.input(input(), { target: { value: 'der Tisch und mehr' } });
    expect(input().value).toBe('der Tisch');
    fireEvent.submit(input().form as HTMLFormElement);
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('換題：輸入框清空，而且是同一個輸入框（手機鍵盤才不會收起來）', () => {
    const q1 = question('n001');
    const { rerender } = render(<View q={q1} phase="ask" onAnswer={() => {}} />);
    const before = input();
    fireEvent.input(before, { target: { value: 'der Tisch' } });
    rerender(<View q={q1} phase="feedback" verdict={nounLogic.judge(q1, 'der Tisch')} onAnswer={() => {}} />);
    expect(input()).toBe(before);
    rerender(<View q={question('n003')} phase="ask" onAnswer={() => {}} />);
    expect(input()).toBe(before);
    expect(input().value).toBe('');
    expect(screen.getByText('燈')).toBeTruthy();
  });

  it('作答時游標自動在輸入框裡', () => {
    render(<View q={question('n001')} phase="ask" onAnswer={() => {}} />);
    expect(document.activeElement).toBe(input());
  });
});
