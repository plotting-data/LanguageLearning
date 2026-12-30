import { fireEvent, render, screen, within } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { DE_META, ERRORS, SENTENCES } from '../test/de-fixtures';
import { SentenceLibrary, type SentenceLibraryProps } from './SentenceLibrary';

function props(over: Partial<SentenceLibraryProps> = {}): SentenceLibraryProps {
  return {
    lang: 'de',
    sentences: SENTENCES,
    source: 'all',
    sourceHref: (source) => `#/de/sentences?source=${source}`,
    sourceLabel: (source) => DE_META.labels.source?.[source] ?? source,
    tagLabel: (tag) => DE_META.tags[tag] ?? tag,
    errorLabel: (id) => ERRORS.find((e) => e.id === id)?.label,
    practiceHref: (where) => `#/de/round?drill=de.sentence&${new URLSearchParams(where as Record<string, string>).toString()}`,
    onSpeak: () => {},
    ...over,
  };
}

describe('句子庫', () => {
  it('分成我寫的和課本各課，每組有句數和「去練」', () => {
    render(<SentenceLibrary {...props()} />);
    const own = screen.getByRole('region', { name: '我寫的' });
    expect(within(own).getByText('2 句')).toBeTruthy();
    expect(within(own).getByRole('link', { name: '去練 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.sentence&source=own');
    const l1 = screen.getByRole('region', { name: '課本 L1' });
    expect(within(l1).getByText('Woher kommst du?')).toBeTruthy();
    expect(within(l1).getByRole('link', { name: '去練 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.sentence&source=textbook&lesson=L1');
    expect(screen.getByRole('region', { name: '課本 L2' })).toBeTruthy();
  });

  it('每句顯示德文、中文、標籤的顯示名', () => {
    render(<SentenceLibrary {...props()} />);
    expect(screen.getByText('Ich habe einen Tisch.')).toBeTruthy();
    expect(screen.getByText('我有一張桌子。')).toBeTruthy();
    expect(screen.getAllByText('陽性受格').length).toBeGreaterThan(0);
    // pack.json 沒有顯示名的標籤原樣顯示。
    expect(screen.getByText('separable')).toBeTruthy();
  });

  it('我寫的句子：標出有修正和錯誤分類；展開看原句、為什麼改', () => {
    render(<SentenceLibrary {...props({ source: 'own' })} />);
    const entry = screen.getByText('Ich habe einen Tisch.').closest('li') as HTMLElement;
    expect(within(entry).getByText('有修正')).toBeTruthy();
    expect(within(entry).getByText('陽性受格漏變')).toBeTruthy();
    const details = entry.querySelector('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(within(details).getByText('原句與說明')).toBeTruthy();
    expect(within(details).getByText('Ich habe ein Tisch.').classList.contains('struck')).toBe(true);
    expect(within(details).getByText('陽性受格 ein → einen')).toBeTruthy();
    expect(within(details).getByText('2026-09-02')).toBeTruthy();
  });

  it('課本的句子：有備註才有展開', () => {
    render(<SentenceLibrary {...props({ source: 'textbook' })} />);
    const withNote = screen.getByText('Woher kommst du?').closest('li') as HTMLElement;
    expect(within(withNote).getByText('Woher 配 kommen')).toBeTruthy();
    const plain = screen.getByText('Ich komme aus Österreich.').closest('li') as HTMLElement;
    expect(plain.querySelector('details')).toBeNull();
  });

  it('可播音：按喇叭把這一句交給 onSpeak（在同一個點擊裡）', () => {
    const onSpeak = vi.fn();
    render(<SentenceLibrary {...props({ onSpeak })} />);
    fireEvent.click(screen.getByRole('button', { name: '念：Woher kommst du?' }));
    expect(onSpeak).toHaveBeenCalledTimes(1);
    expect(onSpeak).toHaveBeenCalledWith('Woher kommst du?');
  });

  it('來源的篩選是連結，標出目前的，帶句數', () => {
    render(<SentenceLibrary {...props({ source: 'own' })} />);
    const nav = screen.getByRole('navigation', { name: '來源' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(['全部 5', '我寫的 2', '課本 3']);
    expect(links.map((a) => a.getAttribute('aria-current'))).toEqual([null, 'true', null]);
    expect(links[2]?.getAttribute('href')).toBe('#/de/sentences?source=textbook');
    expect(screen.queryByText('Woher kommst du?')).toBeNull();
  });

  it('搜尋：打字就篩；沒有符合的會說', () => {
    render(<SentenceLibrary {...props()} />);
    const search = screen.getByRole('searchbox', { name: '搜尋句子' });
    fireEvent.input(search, { target: { value: 'müde' } });
    expect(screen.getByText('Heute bin ich müde.')).toBeTruthy();
    expect(screen.queryByText('Woher kommst du?')).toBeNull();
    fireEvent.input(search, { target: { value: 'zzz' } });
    expect(screen.getByText('沒有符合的句子。')).toBeTruthy();
  });

  it('只看、只聽：沒有作答的輸入框，也沒有對錯', () => {
    const { container } = render(<SentenceLibrary {...props()} />);
    expect(container.querySelectorAll('input:not([type="search"])')).toHaveLength(0);
    expect(container.textContent).not.toMatch(/檢查|答對|答錯|秒/);
  });
});
