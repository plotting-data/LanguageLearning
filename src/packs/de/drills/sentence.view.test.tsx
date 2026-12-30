import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { DE_META, sentence } from '../../../test/de-fixtures';
import { testRng } from '../../../test/fixtures';
import { sentenceLogic } from './sentence.logic';
import { sentenceDrill } from './sentence.view';

const View = sentenceDrill.render;

function question(id: string) {
  return sentenceLogic.build(sentence(id), { rng: testRng(), pack: DE_META });
}

function input(): HTMLInputElement {
  return screen.getByRole('textbox') as HTMLInputElement;
}

describe('句子的畫面（自評）', () => {
  it('作答：顯示中文句意和來源，不顯示德文；只有「看答案」', () => {
    render(<View q={question('tb001')} phase="ask" onAnswer={() => {}} />);
    expect(screen.getByText('你從哪裡來？')).toBeTruthy();
    expect(screen.getByText('課本 L1')).toBeTruthy();
    expect(screen.queryByText('Woher kommst du?')).toBeNull();
    expect(screen.getByRole('button', { name: '看答案' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /對|錯/ })).toBeNull();
    expect(document.activeElement).toBe(input());
  });

  it('有情境提示就用它當題目；看答案之後才顯示中文句意', () => {
    render(<View q={question('tb010')} phase="ask" onAnswer={() => {}} />);
    expect(screen.getByText('你在月台上講電話，車來了')).toBeTruthy();
    expect(screen.queryByText('我現在要上地鐵。')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(screen.getByText('我現在要上地鐵。')).toBeTruthy();
  });

  it('按「看答案」：在同一個呼叫裡通知引擎（onReveal），顯示德文，出現「錯」「對」', () => {
    const onReveal = vi.fn();
    const onAnswer = vi.fn();
    render(<View q={question('tb001')} phase="ask" onAnswer={onAnswer} onReveal={onReveal} />);
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    // 這裡沒有 await：按下去的那個呼叫回來時就要已經通知了，引擎才能在同一個點擊裡念。
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Woher kommst du?')).toBeTruthy();
    expect(screen.getByRole('button', { name: '✗ 錯' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '✓ 對' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '看答案' })).toBeNull();
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('在輸入框按 Enter 也是看答案；看過之後再按不會重複通知', () => {
    const onReveal = vi.fn();
    render(<View q={question('tb001')} phase="ask" onAnswer={() => {}} onReveal={onReveal} />);
    fireEvent.submit(input().form as HTMLFormElement);
    expect(onReveal).toHaveBeenCalledTimes(1);
    fireEvent.submit(input().form as HTMLFormElement);
    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('按「對」或「錯」：交出自己判的對錯，和打的字', () => {
    const onAnswer = vi.fn();
    render(<View q={question('tb001')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.input(input(), { target: { value: 'Woher bist du' } });
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✗ 錯' }));
    expect(onAnswer).toHaveBeenLastCalledWith({ typed: 'Woher bist du', ok: false });
    fireEvent.click(screen.getByRole('button', { name: '✓ 對' }));
    expect(onAnswer).toHaveBeenLastCalledWith({ typed: 'Woher bist du', ok: true });
  });

  it('用說的、沒打字：typed 是空字串', () => {
    const onAnswer = vi.fn();
    render(<View q={question('tb001')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✓ 對' }));
    expect(onAnswer).toHaveBeenCalledWith({ typed: '', ok: true });
  });

  it('看答案之後：自己打的字列在正解下面對照，而且不能再改', () => {
    const { container } = render(<View q={question('tb001')} phase="ask" onAnswer={() => {}} />);
    fireEvent.input(input(), { target: { value: 'Woher bist du' } });
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(container.querySelector('.drill-result')?.textContent).toContain('你打的：Woher bist du');
    expect(container.textContent).not.toContain('和答案一樣');
    fireEvent.input(input(), { target: { value: 'Woher kommst du?' } });
    expect(input().value).toBe('Woher bist du');
    expect(input().getAttribute('aria-readonly')).toBe('true');
  });

  it('打的和答案一樣會提醒，但對錯還是自己按', () => {
    const onAnswer = vi.fn();
    const { container } = render(<View q={question('tb001')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.input(input(), { target: { value: 'woher kommst du' } });
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(container.textContent).toContain('和答案一樣');
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('我寫的句子：看答案之後顯示原本怎麼寫、為什麼改', () => {
    const { container } = render(<View q={question('s001')} phase="ask" onAnswer={() => {}} />);
    expect(container.textContent).not.toContain('Ich habe ein Tisch.');
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(screen.getByText('Ich habe ein Tisch.')).toBeTruthy();
    expect(screen.getByText('為什麼改：陽性受格 ein → einen')).toBeTruthy();
  });

  it('換題：答案蓋回去，輸入框清空，而且是同一個輸入框', () => {
    const { rerender } = render(<View q={question('tb001')} phase="ask" onAnswer={() => {}} />);
    const before = input();
    fireEvent.input(before, { target: { value: 'Woher' } });
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    rerender(<View q={question('tb002')} phase="ask" onAnswer={() => {}} />);
    expect(input()).toBe(before);
    expect(input().value).toBe('');
    expect(screen.queryByText('Ich komme aus Österreich.')).toBeNull();
    expect(screen.getByRole('button', { name: '看答案' })).toBeTruthy();
    expect(document.activeElement).toBe(input());
  });

  it('畫面自己不碰語音：沒有喇叭鈕（再念一次是引擎放的）', () => {
    render(<View q={question('tb001')} phase="ask" onAnswer={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(screen.queryByRole('button', { name: /念|播/ })).toBeNull();
  });

  it('首頁依來源和課列出範圍', () => {
    expect(sentenceDrill.browseBy).toEqual(['source', 'lesson']);
  });
});
