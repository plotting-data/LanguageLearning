import { render, screen, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { ERRORS, GRAMMAR } from '../test/de-fixtures';
import { ErrorPatterns, groupErrorRows, type ErrorPatternsProps, type ErrorRow } from './ErrorPatterns';

const pattern = (id: string) => {
  const found = ERRORS.find((e) => e.id === id);
  if (!found) throw new Error(id);
  return found;
};

const ROWS: ErrorRow[] = [
  {
    pattern: pattern('e01'),
    chat: 2,
    practice: 3,
    recent: [
      { typed: 'der', expected: 'den', day: '2026-12-30' },
      { typed: '', expected: 'einen', day: '2026-12-29' },
    ],
    practiceHref: '#/de/round?drill=de.case&caseType=akk&gender=m',
  },
  { pattern: pattern('e04'), chat: 1, practice: 0, recent: [], practiceHref: '#/de/round?drill=de.noun' },
  { pattern: pattern('e17'), chat: 3, practice: undefined, recent: [] },
];

function props(over: Partial<ErrorPatternsProps> = {}): ErrorPatternsProps {
  return {
    lang: 'de',
    rows: ROWS,
    unmatched: [{ label: '動詞反射', count: 4, recent: [{ typed: 'bisst', expected: 'du bist', day: '2026-12-30' }], href: '#/de/round?drill=de.verb' }],
    grammarTitle: (id) => GRAMMAR.find((g) => g.id === id)?.title,
    grammarHref: (ids) => `#/de/grammar?ids=${ids.join(',')}`,
    ...over,
  };
}

function cells(label: string): (string | null)[] {
  const row = screen.getByText(label).closest('tr') as HTMLTableRowElement;
  return Array.from(row.querySelectorAll('td.num')).map((td) => td.textContent);
}

describe('錯誤模式', () => {
  it('同一張表：每個模式在對話批改錯幾次、在練習錯幾次', () => {
    render(<ErrorPatterns {...props()} />);
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['模式', '對話批改', '練習']);
    expect(cells('陽性受格漏變')).toEqual(['2', '3']);
    expect(cells('性別記錯')).toEqual(['1', '0']);
  });

  it('沒有比對規則的模式（拼字）：練習那一欄是「—」，不是 0', () => {
    render(<ErrorPatterns {...props()} />);
    expect(cells('拼字')).toEqual(['3', '—']);
    const cell = (screen.getByText('拼字').closest('tr') as HTMLElement).querySelectorAll('td.num')[1] as HTMLElement;
    expect(cell.getAttribute('aria-label')).toBe('沒有對應的練習');
  });

  it('合計：兩欄各加起來', () => {
    render(<ErrorPatterns {...props()} />);
    const foot = screen.getByRole('table').querySelector('tfoot') as HTMLElement;
    expect(Array.from(foot.querySelectorAll('td')).map((td) => td.textContent)).toEqual(['6', '3']);
  });

  it('依家族分組', () => {
    render(<ErrorPatterns {...props()} />);
    expect(Array.from(document.querySelectorAll('tr.family th')).map((th) => th.textContent)).toEqual(['冠詞變格', '名詞性別', '拼寫']);
  });

  it('展開一個模式：規則、提醒、對話批改的例子、練習裡最近錯的、文法卡、去練', () => {
    render(<ErrorPatterns {...props()} />);
    const row = screen.getByText('陽性受格漏變').closest('tr') as HTMLElement;
    expect(within(row).getByText('陽性名詞當受詞，冠詞加 -en。')).toBeTruthy();
    expect(within(row).getByText('造句時多看一眼：這個名詞是陽性嗎？')).toBeTruthy();
    expect(within(row).getByText('Ich habe ein Tisch').classList.contains('struck')).toBe(true);
    expect(within(row).getByText('Ich habe einen Tisch')).toBeTruthy();
    expect(within(row).getByText('練習裡最近錯的')).toBeTruthy();
    expect(within(row).getByText('der').classList.contains('struck')).toBe(true);
    expect(within(row).getByText('（沒有作答）')).toBeTruthy();
    expect(within(row).getByRole('link', { name: '文法卡：受格只有陽性會變 ›' }).getAttribute('href')).toBe('#/de/grammar?ids=g09');
    expect(within(row).getByRole('link', { name: '去練這一類 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.case&caseType=akk&gender=m');
  });

  it('沒有比對規則的模式沒有「去練」，也沒有練習的錯題', () => {
    render(<ErrorPatterns {...props()} />);
    const row = screen.getByText('拼字').closest('tr') as HTMLElement;
    expect(within(row).queryByRole('link', { name: /去練/ })).toBeNull();
    expect(within(row).queryByText('練習裡最近錯的')).toBeNull();
  });

  it('歸不到模式的練習錯題，依練習另外列', () => {
    render(<ErrorPatterns {...props()} />);
    const section = screen.getByRole('region', { name: '歸不到模式的練習錯題' });
    expect(within(section).getByText(/動詞反射\s+4 次/)).toBeTruthy();
    expect(within(section).getByText('bisst')).toBeTruthy();
    expect(within(section).getByText('du bist')).toBeTruthy();
    expect(within(section).getByRole('link', { name: '去練 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.verb');
  });

  it('沒有歸不到的：說目前沒有', () => {
    render(<ErrorPatterns {...props({ unmatched: [] })} />);
    expect(within(screen.getByRole('region', { name: '歸不到模式的練習錯題' })).getByText('目前沒有。')).toBeTruthy();
  });

  it('groupErrorRows：家族照內容的順序，組裡次數多的在前', () => {
    const more: ErrorRow[] = [
      { pattern: { ...pattern('e01'), id: 'e02', label: '混用', order: 2 }, chat: 3, practice: 4, recent: [] },
      ...ROWS,
    ];
    expect(groupErrorRows(more).map((g) => [g.family, g.rows.map((r) => r.pattern.id)])).toEqual([
      ['冠詞變格', ['e02', 'e01']],
      ['名詞性別', ['e04']],
      ['拼寫', ['e17']],
    ]);
  });

  it('只統計，不出題：沒有輸入框；用字不責備', () => {
    const { container } = render(<ErrorPatterns {...props()} />);
    expect(container.querySelector('input, textarea')).toBeNull();
    expect(container.textContent).not.toMatch(/落後|逾期|欠|streak/i);
  });
});
