import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { DE_META, NUMBERS, TIMES } from '../../../test/de-fixtures';
import { testRng } from '../../../test/fixtures';
import { numberLogic, timeLogic } from './readout.logic';
import { numberDrill, timeDrill } from './readout.view';

const TimeView = timeDrill.render;
const NumberView = numberDrill.render;

function time(id: string) {
  const item = TIMES.find((t) => t.id === id);
  if (!item) throw new Error(id);
  return timeLogic.build(item, { rng: testRng(), pack: DE_META });
}

function number(id: string) {
  const item = NUMBERS.find((n) => n.id === id);
  if (!item) throw new Error(id);
  return numberLogic.build(item, { rng: testRng(), pack: DE_META });
}

function input(): HTMLInputElement {
  return screen.getByRole('textbox') as HTMLInputElement;
}

describe('時間的畫面', () => {
  it('作答：大大的時間，下面是口語或正式的提示；不顯示答案', () => {
    const { container } = render(<TimeView q={time('tm005')} phase="ask" onAnswer={() => {}} />);
    expect(container.querySelector('.readout-display')?.textContent).toBe('5:30');
    expect(screen.getByText('口語')).toBeTruthy();
    expect(screen.getByText('時間 · 打德文說法')).toBeTruthy();
    expect(screen.queryByText('halb sechs')).toBeNull();
    expect(input().placeholder).toBe('halb sechs');
    expect(document.activeElement).toBe(input());
  });

  it('打字後送出，把打的內容交出去；「不知道」交出空字串', () => {
    const onAnswer = vi.fn();
    render(<TimeView q={time('tm005')} phase="ask" onAnswer={onAnswer} />);
    fireEvent.input(input(), { target: { value: 'halb sechs' } });
    fireEvent.submit(input().form as HTMLFormElement);
    expect(onAnswer).toHaveBeenLastCalledWith('halb sechs');
    fireEvent.click(screen.getByRole('button', { name: '不知道' }));
    expect(onAnswer).toHaveBeenLastCalledWith('');
  });

  it('回饋：對錯、正解、其他也對的說法、備註', () => {
    const q = time('tm001');
    const { container } = render(<TimeView q={q} phase="feedback" verdict={timeLogic.judge(q, 'vier Uhr')} onAnswer={() => {}} />);
    expect(screen.getByText('✗ 應為')).toBeTruthy();
    expect(container.querySelector('.drill-answer')?.textContent).toBe('drei Uhr');
    expect(screen.getByText('drei')).toBeTruthy();
    expect(screen.getByText('整點：數字 + Uhr')).toBeTruthy();
    expect(container.querySelector('.drill-result')?.classList.contains('bad')).toBe(true);
  });

  it('題目裡的「5:30」是內容，不是計時器：畫面上沒有計時的元件', () => {
    const { container } = render(<TimeView q={time('tm005')} phase="ask" onAnswer={() => {}} />);
    expect(container.querySelector('progress, meter, [role="timer"], time')).toBeNull();
    expect(container.textContent).not.toMatch(/計時|倒數|速度|剩餘/);
  });
});

describe('數字的畫面', () => {
  it('作答：大大的數字；沒有提示那一行', () => {
    const { container } = render(<NumberView q={number('nm008')} phase="ask" onAnswer={() => {}} />);
    expect(container.querySelector('.readout-display')?.textContent).toBe('30');
    expect(screen.getByText('數字 · 打德文')).toBeTruthy();
    expect(container.querySelector('.drill-sub')).toBeNull();
    expect(input().placeholder).toBe('zweiundfünfzig');
  });

  it('回饋：答對是綠的；沒有其他說法就不列', () => {
    const q = number('nm008');
    const { container } = render(<NumberView q={q} phase="feedback" verdict={numberLogic.judge(q, 'dreissig')} onAnswer={() => {}} />);
    expect(screen.getByText('✓ 正確')).toBeTruthy();
    expect(container.querySelector('.drill-result')?.classList.contains('ok')).toBe(true);
    expect(container.textContent).not.toContain('也可以');
  });

  it('換題：輸入框清空，而且是同一個輸入框', () => {
    const q1 = number('nm001');
    const { rerender } = render(<NumberView q={q1} phase="ask" onAnswer={() => {}} />);
    const before = input();
    fireEvent.input(before, { target: { value: 'eins' } });
    rerender(<NumberView q={q1} phase="feedback" verdict={numberLogic.judge(q1, 'eins')} onAnswer={() => {}} />);
    rerender(<NumberView q={number('nm020')} phase="ask" onAnswer={() => {}} />);
    expect(input()).toBe(before);
    expect(input().value).toBe('');
  });
});
