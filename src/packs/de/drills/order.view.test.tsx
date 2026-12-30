import { fireEvent, render, screen, within } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { DE_META, orderItem } from '../../../test/de-fixtures';
import { testRng } from '../../../test/fixtures';
import { orderLogic } from './order.logic';
import { orderDrill } from './order.view';

const View = orderDrill.render;

function question(id: string) {
  return orderLogic.build(orderItem(id), { rng: testRng(), pack: DE_META });
}

const pool = () => screen.getByRole('group', { name: '字塊' });
const built = () => screen.getByRole('group', { name: '排好的句子' });
const builtText = () => Array.from(built().querySelectorAll('button')).map((el) => el.textContent);

/** 點下面的某個字塊。 */
function pick(token: string): void {
  fireEvent.click(within(pool()).getByRole('button', { name: token }));
}

describe('語序的畫面', () => {
  it('作答：顯示中文和洗過的字塊，上面是空的；沒有輸入框（不用鍵盤）', () => {
    render(<View q={question('o001')} phase="ask" onAnswer={() => {}} />);
    expect(screen.getByText('我學德文。')).toBeTruthy();
    expect(Array.from(pool().querySelectorAll('button')).map((el) => el.textContent).sort()).toEqual(['Deutsch.', 'Ich', 'lerne']);
    expect(screen.getByText('點下面的字塊')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('有提示（hint）就顯示在題目下面', () => {
    render(<View q={question('o022')} phase="ask" onAnswer={() => {}} />);
    expect(screen.getByText('時間 → 方式 → 地點')).toBeTruthy();
  });

  it('點字塊排上去，照點的順序；用過的不能再點', () => {
    render(<View q={question('o001')} phase="ask" onAnswer={() => {}} />);
    pick('lerne');
    pick('Ich');
    expect(builtText()).toEqual(['lerne', 'Ich']);
    expect((within(pool()).getByRole('button', { name: 'lerne' }) as HTMLButtonElement).disabled).toBe(true);
    expect((within(pool()).getByRole('button', { name: 'Deutsch.' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('點上面的字塊拿回去；「清除」全部拿回去', () => {
    render(<View q={question('o001')} phase="ask" onAnswer={() => {}} />);
    pick('lerne');
    pick('Ich');
    fireEvent.click(within(built()).getByRole('button', { name: '拿掉 lerne' }));
    expect(builtText()).toEqual(['Ich']);
    expect((within(pool()).getByRole('button', { name: 'lerne' }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: '清除' }));
    expect(builtText()).toEqual([]);
  });

  it('排完才能按「檢查」；交出去的是排好的字塊', () => {
    const onAnswer = vi.fn();
    render(<View q={question('o001')} phase="ask" onAnswer={onAnswer} />);
    const check = screen.getByRole('button', { name: '檢查' }) as HTMLButtonElement;
    expect(check.disabled).toBe(true);
    pick('Ich');
    pick('lerne');
    expect(check.disabled).toBe(true);
    pick('Deutsch.');
    expect(check.disabled).toBe(false);
    fireEvent.click(check);
    expect(onAnswer).toHaveBeenCalledWith(['Ich', 'lerne', 'Deutsch.']);
  });

  it('「不知道」交出目前排的（沒排就是空的）', () => {
    const onAnswer = vi.fn();
    render(<View q={question('o001')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: '不知道' }));
    expect(onAnswer).toHaveBeenLastCalledWith([]);
    pick('Ich');
    fireEvent.click(screen.getByRole('button', { name: '不知道' }));
    expect(onAnswer).toHaveBeenLastCalledWith(['Ich']);
  });

  it('兩個一樣的字塊是分開的兩塊', () => {
    const q = { ...question('o001'), payload: { zh: '是、是', tokens: ['ja', 'ja', 'nein'], answer: 'ja ja nein', alt: [] } };
    render(<View q={q} phase="ask" onAnswer={() => {}} />);
    const [first, second] = within(pool()).getAllByRole('button', { name: 'ja' }) as [HTMLButtonElement, HTMLButtonElement];
    fireEvent.click(first);
    expect(first.disabled).toBe(true);
    expect(second.disabled).toBe(false);
    expect(builtText()).toEqual(['ja']);
  });

  it('回饋：對錯、正解、其他也對的排法、備註；字塊不能再動', () => {
    const q = question('o008');
    const { container, rerender } = render(<View q={q} phase="ask" onAnswer={() => {}} />);
    for (const token of ['bin', 'ich', 'Heute', 'müde.']) pick(token);
    rerender(<View q={q} phase="feedback" verdict={orderLogic.judge(q, ['bin', 'ich', 'Heute', 'müde.'])} onAnswer={() => {}} />);
    expect(screen.getByText('✗ 正確是')).toBeTruthy();
    expect(container.querySelector('.drill-answer')?.textContent).toBe('Heute bin ich müde.');
    expect(screen.getByText('Ich bin heute müde.')).toBeTruthy();
    expect(screen.getByText('兩種都對')).toBeTruthy();
    expect(builtText()).toEqual(['bin', 'ich', 'Heute', 'müde.']);
    expect(built().classList.contains('bad')).toBe(true);
    expect(Array.from(built().querySelectorAll('button')).every((el) => (el as HTMLButtonElement).disabled)).toBe(true);
    expect(screen.queryByRole('group', { name: '字塊' })).toBeNull();
    expect(screen.queryByRole('button', { name: '檢查' })).toBeNull();
  });

  it('換題：排好的清空', () => {
    const { rerender } = render(<View q={question('o001')} phase="ask" onAnswer={() => {}} />);
    pick('Ich');
    rerender(<View q={question('o026')} phase="ask" onAnswer={() => {}} />);
    expect(builtText()).toEqual([]);
    expect(screen.getByText('你有床嗎？')).toBeTruthy();
  });
});
