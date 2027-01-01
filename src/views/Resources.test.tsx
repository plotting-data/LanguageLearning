import { render, screen, within } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { Resources } from './Resources';

// 網路上的資源：只是連結。檢視不分語言，也不記錄任何東西。

const LINKS = [
  { title: '一個課程（測試）', url: 'https://example.org/course', note: '從頭開始的影片課程。' },
  { title: '一個頻道（測試）', url: 'https://www.youtube.com/@test' },
];
const VIDEOS = [
  { unit: '打招呼', title: '一支短片（測試）', url: 'https://www.youtube.com/watch?v=test0000001' },
  { unit: '在咖啡館', title: '另一支短片（測試）', url: 'https://www.youtube.com/watch?v=test0000002' },
];

describe('網路上的資源', () => {
  it('列出網站和頻道：連結開新分頁，下面一行說明', () => {
    render(<Resources langName="德文" videos={[]} links={LINKS} />);
    const region = screen.getByRole('region', { name: '網路上的資源' });
    expect(within(region).getByText('別人做的德文教材和節目，放在他們自己的網站上。點了會開新分頁。')).toBeTruthy();
    const links = within(region).getAllByRole('link');
    expect(links.map((a) => [a.textContent, a.getAttribute('href'), a.getAttribute('target'), a.getAttribute('rel')])).toEqual([
      ['一個課程（測試）', 'https://example.org/course', '_blank', 'noopener noreferrer'],
      ['一個頻道（測試）', 'https://www.youtube.com/@test', '_blank', 'noopener noreferrer'],
    ]);
    expect(within(region).getByText('從頭開始的影片課程。')).toBeTruthy();
    // 沒有單元的影片就沒有那一組。
    expect(region.querySelector('details')).toBeNull();
  });

  it('每個單元配的影片收成一組，照傳進來的順序', () => {
    render(<Resources langName="法文" videos={VIDEOS} links={[]} />);
    const group = screen.getByRole('region', { name: '網路上的資源' }).querySelector('details') as HTMLDetailsElement;
    expect(group.open).toBe(false);
    expect(group.querySelector('summary')?.textContent).toBe('每個單元配的影片2 支');
    expect(Array.from(group.querySelectorAll('li')).map((li) => li.textContent)).toEqual(['打招呼一支短片（測試）', '在咖啡館另一支短片（測試）']);
  });

  it('兩個單元配同一支影片：兩列都在', () => {
    const same = 'https://www.youtube.com/watch?v=test0000001';
    render(<Resources langName="法文" videos={[{ unit: '打招呼', title: '同一支（測試）', url: same }, { unit: '道別', title: '同一支（測試）', url: same }]} links={[]} />);
    expect(Array.from(document.querySelectorAll('details li')).map((li) => li.textContent)).toEqual(['打招呼同一支（測試）', '道別同一支（測試）']);
  });

  it('連結的字只有名字；說明和單元的名字在連結外面（整列都按得到是靠樣式，見 views.css）', () => {
    render(<Resources langName="法文" videos={VIDEOS} links={LINKS} />);
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['一個課程（測試）', '一個頻道（測試）', '一支短片（測試）', '另一支短片（測試）']);
    // 每一列一個連結，列本身是連結鋪滿的範圍。
    for (const row of Array.from(document.querySelectorAll('.res-row'))) expect(row.querySelectorAll('a.res-link')).toHaveLength(1);
  });

  it('什麼都沒有：整區不出現', () => {
    render(<Resources langName="德文" videos={[]} links={[]} />);
    expect(screen.queryByRole('region', { name: '網路上的資源' })).toBeNull();
    expect(document.body.textContent).toBe('');
  });

  it('不是 https 的連結不列（內容檢查本來就擋，這裡是第二層）', () => {
    render(
      <Resources
        langName="德文"
        videos={[{ unit: '甲', title: '壞的', url: 'javascript:alert(1)' }]}
        links={[{ title: '壞的', url: 'http://example.org/x' }, { title: '好的', url: 'https://example.org/ok' }]}
      />,
    );
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['好的']);
    expect(document.querySelector('details')).toBeNull();
  });

  it('沒有按鈕、沒有輸入：只是連結', () => {
    render(<Resources langName="法文" videos={VIDEOS} links={LINKS} />);
    expect(document.querySelector('button, input, select, textarea')).toBeNull();
  });
});
