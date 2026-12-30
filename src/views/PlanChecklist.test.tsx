import { fireEvent, render, screen, within } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import type { Link } from '../content/schema/link';
import { DE_META, DE_PLAN } from '../test/de-fixtures';
import { PlanChecklist, type PlanChecklistProps } from './PlanChecklist';

function linkHref(link: Link): string {
  return 'drill' in link ? `#/de/round?drill=${link.drill}` : `#/de/${link.view}${link.family ? `?family=${link.family}` : ''}`;
}

function props(over: Partial<PlanChecklistProps> = {}): PlanChecklistProps {
  return {
    plan: DE_PLAN,
    done: {},
    dailyDone: [false],
    kindLabel: (kind) => DE_META.labels.planKind?.[kind] ?? kind,
    linkHref,
    onToggle: () => {},
    ...over,
  };
}

const segment = (n: number) => document.querySelectorAll('details.segment')[n - 1] as HTMLDetailsElement;
const box = (label: RegExp | string) => screen.getByRole('checkbox', { name: label }) as HTMLInputElement;

describe('週計畫', () => {
  it('分段列出；目前這一段是第一個驗收還沒勾的段，預設展開', () => {
    render(<PlanChecklist {...props()} />);
    expect(document.querySelectorAll('details.segment')).toHaveLength(3);
    expect(segment(1).open).toBe(true);
    expect(segment(1).classList.contains('now')).toBe(true);
    expect(within(segment(1)).getByText('目前')).toBeTruthy();
    expect(within(segment(1)).getByText('第 1 段')).toBeTruthy();
    expect(within(segment(1)).getByText('動詞衝刺')).toBeTruthy();
    expect(segment(2).open).toBe(false);
    expect(segment(3).open).toBe(false);
  });

  it('每一項：種類的顯示名、文字、去練或去看的連結', () => {
    render(<PlanChecklist {...props()} />);
    const first = box(/五個核心動詞$/).closest('.task') as HTMLElement;
    expect(within(first).getByText('動詞')).toBeTruthy();
    expect(within(first).getByRole('link', { name: '去練 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.verb');
    const output = box(/每天 3 句/).closest('.task') as HTMLElement;
    expect(within(output).queryByRole('link')).toBeNull();
    const view = box(/文法：動詞第 2 位/).closest('.task') as HTMLElement;
    expect(within(view).getByRole('link', { name: '去看 ›' }).getAttribute('href')).toBe('#/de/grammar?family=語序');
    expect(within(box(/文法：受格/).closest('.task') as HTMLElement).getByText('只看這一張')).toBeTruthy();
  });

  it('文字本身就以種類開頭的（「驗收：…」「名詞：…」）不再多標一次種類', () => {
    render(<PlanChecklist {...props()} />);
    const tags = (label: RegExp) => Array.from((box(label).closest('.task') as HTMLElement).querySelectorAll('.tag')).map((el) => el.textContent);
    expect(tags(/五個核心動詞$/)).toEqual(['動詞']);
    expect(tags(/每天 3 句/)).toEqual(['輸出']);
    expect(tags(/名詞：家具/)).toEqual([]);
    expect(tags(/驗收：五個核心動詞隨機人稱/)).toEqual([]);
    expect(box(/名詞：家具/).getAttribute('aria-label') ?? (box(/名詞：家具/).labels?.[0]?.textContent ?? '')).toBe('名詞：家具');
  });

  it('勾一項：把 id 和勾選狀態交出去', () => {
    const onToggle = vi.fn();
    render(<PlanChecklist {...props({ onToggle })} />);
    fireEvent.click(box(/五個核心動詞$/));
    expect(onToggle).toHaveBeenCalledWith('w1.v1', true);
  });

  it('已經勾的顯示成勾著；取消勾也交出去', () => {
    const onToggle = vi.fn();
    render(<PlanChecklist {...props({ done: { 'w1.v1': '2026-12-29' }, onToggle })} />);
    expect(box(/五個核心動詞$/).checked).toBe(true);
    expect(box(/名詞：家具/).checked).toBe(false);
    fireEvent.click(box(/五個核心動詞$/));
    expect(onToggle).toHaveBeenCalledWith('w1.v1', false);
  });

  it('驗收文字裡的「2 秒內答」原樣顯示，自己判斷後打勾；畫面上沒有計時的東西', () => {
    const { container } = render(<PlanChecklist {...props()} />);
    const check = box(/驗收：五個核心動詞隨機人稱 2 秒內答/);
    expect((check.closest('.task') as HTMLElement).classList.contains('check')).toBe(true);
    expect(check.disabled).toBe(false);
    expect(container.querySelector('progress, meter, [role="timer"]')).toBeNull();
    expect(container.textContent).not.toMatch(/計時|倒數|剩餘/);
  });

  it('驗收勾完才進下一段：只勾別的項目，還是在同一段', () => {
    render(<PlanChecklist {...props({ done: { 'w1.v1': '2026-12-29', 'w1.n1': '2026-12-29', 'w1.out1': '2026-12-29' } })} />);
    expect(segment(1).classList.contains('now')).toBe(true);
    expect(segment(2).classList.contains('now')).toBe(false);
  });

  it('驗收勾了：這一段標成驗收過了並收起來，下一段變成目前的並展開', () => {
    const { rerender } = render(<PlanChecklist {...props()} />);
    rerender(<PlanChecklist {...props({ done: { 'w1.check': '2026-12-30' } })} />);
    expect(segment(1).classList.contains('now')).toBe(false);
    expect(segment(1).open).toBe(false);
    expect(within(segment(1)).getByText('驗收過了')).toBeTruthy();
    expect(segment(2).classList.contains('now')).toBe(true);
    expect(segment(2).open).toBe(true);
    expect(within(segment(2)).getByText('文法：不教新的')).toBeTruthy();
  });

  it('之後的段只能看，不能先勾；之前的段沒勾完的項目還可以勾', () => {
    render(<PlanChecklist {...props({ done: { 'w1.check': '2026-12-30' } })} />);
    expect(box(/驗收：隨機抽一個情境/).disabled).toBe(true);
    expect(box(/名詞：家具/).disabled).toBe(false);
    expect(box(/驗收：排序 10 題/).disabled).toBe(false);
  });

  it('不顯示還有幾項沒做、落後這類字，也沒有日期', () => {
    const { container } = render(<PlanChecklist {...props({ done: { 'w1.check': '2026-12-30', 'w1.v1': '2026-12-01' } })} />);
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/還有 ?\d+ ?項|沒做|落後|逾期|補|欠|streak/i);
    expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}|\d+\/\d+/);
  });

  it('每一段的驗收都勾了：說一聲，每一段都標成過了', () => {
    render(<PlanChecklist {...props({ done: { 'w1.check': 'x', 'w2.check': 'x', 'w3.check': 'x' } })} />);
    expect(screen.getByText('每一段的驗收都勾了。')).toBeTruthy();
    expect(document.querySelectorAll('details.segment.now')).toHaveLength(0);
    expect(screen.getAllByText('驗收過了')).toHaveLength(3);
    expect(box(/驗收：隨機抽一個情境/).disabled).toBe(false);
  });

  it('每日加練：列出項目和去練；今天的回合對得到就標「今天做過」', () => {
    const { rerender } = render(<PlanChecklist {...props()} />);
    const daily = screen.getByRole('region', { name: '每日加練' });
    expect(within(daily).getByText('介詞+冠詞 10 題')).toBeTruthy();
    expect(within(daily).getByText('該縮和不該縮')).toBeTruthy();
    expect(within(daily).getByRole('link', { name: '去練 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.case');
    expect(within(daily).queryByText(/今天做過/)).toBeNull();
    rerender(<PlanChecklist {...props({ dailyDone: [true] })} />);
    expect(within(screen.getByRole('region', { name: '每日加練' })).getByText('今天做過 ✓')).toBeTruthy();
  });

  it('計畫的說明顯示在最下面', () => {
    render(<PlanChecklist {...props()} />);
    expect(screen.getByText('週計畫是打勾清單，照進度走，不看日期。')).toBeTruthy();
  });
});
