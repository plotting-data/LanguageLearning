import { fireEvent, render, screen, within } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import type { Link } from '../content/schema/link';
import { ERRORS, GRAMMAR } from '../test/de-fixtures';
import { GrammarCards, filterGrammar, grammarFamilies, type GrammarCardsProps } from './GrammarCards';

function linkHref(link: Link): string {
  return 'drill' in link ? `#/de/round?drill=${link.drill}` : `#/de/${link.view}`;
}

function props(over: Partial<GrammarCardsProps> = {}): GrammarCardsProps {
  return {
    lang: 'de',
    cards: GRAMMAR,
    familyHref: (family) => (family === undefined ? '#/de/grammar' : `#/de/grammar?family=${family}`),
    linkHref,
    errorOf: (id) => {
      const e = ERRORS.find((x) => x.id === id);
      return e ? { label: e.label, count: e.examples.length } : undefined;
    },
    onSpeak: () => {},
    ...over,
  };
}

describe('grammarFamilies、filterGrammar', () => {
  it('家族照內容裡出現的順序，各有幾張', () => {
    expect(grammarFamilies(GRAMMAR)).toEqual([
      { family: '語序', count: 1 },
      { family: '冠詞與格', count: 1 },
      { family: '名詞', count: 1 },
    ]);
  });

  it('依家族篩；指定 ids 的話 ids 優先', () => {
    expect(filterGrammar(GRAMMAR).map((g) => g.id)).toEqual(['g01', 'g09', 'g34']);
    expect(filterGrammar(GRAMMAR, '語序').map((g) => g.id)).toEqual(['g01']);
    expect(filterGrammar(GRAMMAR, '語序', ['g09', 'g34']).map((g) => g.id)).toEqual(['g09', 'g34']);
    expect(filterGrammar(GRAMMAR, '沒有這個家族')).toEqual([]);
  });
});

describe('文法卡', () => {
  it('依家族分組；規則不用展開就看得到', () => {
    render(<GrammarCards {...props()} />);
    const order = screen.getByRole('region', { name: '語序' });
    expect(within(order).getByRole('heading', { name: '動詞永遠在第 2 位' })).toBeTruthy();
    expect(within(order).getByText('不管句首放什麼，動詞卡在第 2 位。')).toBeTruthy();
    expect(screen.getByRole('region', { name: '冠詞與格' })).toBeTruthy();
    expect(screen.getByRole('region', { name: '名詞' })).toBeTruthy();
  });

  it('家族的篩選是連結，標出目前的，帶張數', () => {
    render(<GrammarCards {...props({ family: '語序' })} />);
    const links = within(screen.getByRole('navigation', { name: '家族' })).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(['全部 3', '語序 1', '冠詞與格 1', '名詞 1']);
    expect(links.map((a) => a.getAttribute('aria-current'))).toEqual([null, 'true', null, null]);
    expect(links[2]?.getAttribute('href')).toBe('#/de/grammar?family=冠詞與格');
    expect(screen.queryByRole('region', { name: '冠詞與格' })).toBeNull();
  });

  it('有連結的卡有「去練」，連到那個練習的範圍', () => {
    render(<GrammarCards {...props()} />);
    const card = screen.getByRole('heading', { name: '受格只有陽性會變' }).closest('li') as HTMLElement;
    expect(within(card).getByRole('link', { name: '去練 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.case');
    const noLink = screen.getByRole('heading', { name: '性別線索' }).closest('li') as HTMLElement;
    expect(within(noLink).queryByRole('link')).toBeNull();
  });

  it('展開：說明（保留換行）、例句、相關的錯誤模式', () => {
    render(<GrammarCards {...props()} />);
    const card = screen.getByRole('heading', { name: '動詞永遠在第 2 位' }).closest('li') as HTMLElement;
    const details = card.querySelector('details') as HTMLDetailsElement;
    expect(details.querySelector('.pre')?.textContent).toBe('句首可以是主詞、時間、受詞。\n動詞位置不動。');
    expect(within(details).getByText('Oft lerne ich Deutsch.')).toBeTruthy();
    expect(within(details).getByText('我常學德文。（倒裝）')).toBeTruthy();

    const withError = screen.getByRole('heading', { name: '受格只有陽性會變' }).closest('li') as HTMLElement;
    expect(within(withError).getByText('錯過 2 次')).toBeTruthy();
    expect(within(withError).getByText('陽性受格漏變 ×2')).toBeTruthy();
  });

  it('例句可播音', () => {
    const onSpeak = vi.fn();
    render(<GrammarCards {...props({ onSpeak })} />);
    fireEvent.click(screen.getByRole('button', { name: '念：Oft lerne ich Deutsch.' }));
    expect(onSpeak).toHaveBeenCalledWith('Oft lerne ich Deutsch.');
  });

  it('指定幾張（從週計畫連過來）：只顯示那幾張，給一條看全部的路', () => {
    render(<GrammarCards {...props({ ids: ['g09'] })} />);
    expect(screen.getByText(/只顯示指定的 1 張/)).toBeTruthy();
    expect(screen.getByRole('link', { name: '看全部' }).getAttribute('href')).toBe('#/de/grammar');
    expect(screen.getByRole('heading', { name: '受格只有陽性會變' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: '動詞永遠在第 2 位' })).toBeNull();
    expect(screen.queryByRole('navigation', { name: '家族' })).toBeNull();
  });

  it('沒有符合的卡', () => {
    render(<GrammarCards {...props({ family: '沒有這個家族' })} />);
    expect(screen.getByText('沒有符合的文法卡。')).toBeTruthy();
  });
});
