import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { DE_META, caseItem } from '../../../test/de-fixtures';
import { testRng } from '../../../test/fixtures';
import { caseLogic } from './case.logic';
import { caseDrill } from './case.view';

const View = caseDrill.render;

function question(id: string) {
  return caseLogic.build(caseItem(id), { rng: testRng(), pack: DE_META });
}

function input(): HTMLInputElement {
  return screen.getByRole('textbox') as HTMLInputElement;
}

describe('格填空的畫面', () => {
  it('作答：句子裡有空格，下面是中文；不顯示答案和為什麼', () => {
    const { container } = render(<View q={question('c001')} phase="ask" onAnswer={() => {}} />);
    expect(container.querySelector('.case-sentence')?.textContent?.replace(/\u00a0/g, '_')).toBe('Ich kaufe _ Tisch.');
    expect(screen.getByText('我買這張桌子。')).toBeTruthy();
    expect(screen.getByText('格填空 · 打冠詞')).toBeTruthy();
    expect(screen.queryByText(/受詞/)).toBeNull();
    expect(document.activeElement).toBe(input());
  });

  it('介詞＋冠詞題：說明要打整段', () => {
    render(<View q={question('c038')} phase="ask" onAnswer={() => {}} />);
    expect(screen.getByText('格填空 · 打介詞 + 冠詞')).toBeTruthy();
    expect(input().placeholder).toBe('介詞 + 冠詞');
  });

  it('打字後送出，把打的內容交出去；「不知道」交出空字串', () => {
    const onAnswer = vi.fn();
    render(<View q={question('c001')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.input(input(), { target: { value: 'den' } });
    fireEvent.submit(input().form as HTMLFormElement);
    expect(onAnswer).toHaveBeenLastCalledWith('den');
    fireEvent.click(screen.getByRole('button', { name: '不知道' }));
    expect(onAnswer).toHaveBeenLastCalledWith('');
  });

  it('「提示」：按了才列出選項，再按收起來；題目自己的選項優先', () => {
    render(<View q={question('c038')} phase="ask" onAnswer={() => {}} />);
    expect(screen.queryByLabelText('選項')).toBeNull();
    const hint = screen.getByRole('button', { name: '提示' });
    expect(hint.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(hint);
    expect(Array.from(screen.getByLabelText('選項').querySelectorAll('span')).map((el) => el.textContent)).toEqual(['im', 'ins', 'in der', 'in die', 'in den']);
    expect(hint.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(hint);
    expect(screen.queryByLabelText('選項')).toBeNull();
  });

  it('選項只是給看的，不能點來作答（不做選擇模式）', () => {
    const onAnswer = vi.fn();
    render(<View q={question('c001')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: '提示' }));
    const options = screen.getByLabelText('選項');
    expect(options.querySelector('button, input, a')).toBeNull();
    fireEvent.click(options.querySelector('span') as HTMLElement);
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('提示是跟著題目的：換題就收起來', () => {
    const { rerender } = render(<View q={question('c001')} phase="ask" onAnswer={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: '提示' }));
    expect(screen.getByLabelText('選項')).toBeTruthy();
    rerender(<View q={question('c013')} phase="ask" onAnswer={() => {}} />);
    expect(screen.queryByLabelText('選項')).toBeNull();
  });

  it('回饋：對錯、正解填進空格、為什麼是這個格、名詞的性別、備註', () => {
    const q = question('c001');
    const { container } = render(<View q={q} phase="feedback" verdict={caseLogic.judge(q, 'der')} onAnswer={() => {}} />);
    expect(screen.getByText('✗ 應為')).toBeTruthy();
    expect(container.querySelector('.drill-result')?.classList.contains('bad')).toBe(true);
    expect(container.querySelector('.case-sentence')?.textContent).toBe('Ich kaufe den Tisch.');
    expect(container.querySelector('.case-blank')?.classList.contains('filled')).toBe(true);
    expect(container.querySelector('.drill-answer')?.textContent).toBe('den');
    expect(screen.getByText('受格')).toBeTruthy();
    expect(screen.getByText(/kaufen 的受詞 → 受格/)).toBeTruthy();
    expect(Array.from(container.querySelectorAll('.drill-extra')).map((el) => el.textContent)).toContain('der Tisch（陽性）');
    expect(screen.getByText('陽性受格 der → den')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '提示' })).toBeNull();
  });

  it('回饋時不能再送出，輸入框的字也改不了', () => {
    const onAnswer = vi.fn();
    const q = question('c001');
    const { rerender } = render(<View q={q} phase="ask" onAnswer={onAnswer} />);
    fireEvent.input(input(), { target: { value: 'der' } });
    rerender(<View q={q} phase="feedback" verdict={caseLogic.judge(q, 'der')} onAnswer={onAnswer} />);
    fireEvent.input(input(), { target: { value: 'den' } });
    expect(input().value).toBe('der');
    fireEvent.submit(input().form as HTMLFormElement);
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('首頁依格和冠詞類型列出範圍', () => {
    expect(caseDrill.browseBy).toEqual(['caseType', 'artType']);
  });
});
