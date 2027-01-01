import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { OutStep } from './TextPath';

// 站外的那一步（去看一段）這一塊自己的樣子。整條路怎麼走到這一步，在 src/app/screens/French.test.tsx。

const OUT = { title: '一支短片（測試）', url: 'https://www.youtube.com/watch?v=test0000001', how: '看三到五分鐘。' };
const HINTS = ['這一次：靠字幕看懂在講什麼，中文或英文的都可以。', '這一次：同一段，只看法文字幕。', '這一次：同一段，先不看字幕；卡住的地方再看。'];
const notes = () => Array.from(document.querySelectorAll('.out-card .view-note')).map((p) => p.textContent);

describe('去看一段', () => {
  it('平常：這一篇自己寫的怎麼看，下面是站照第幾次換的那一行', () => {
    const stages = ['first', 'again', 'retell'] as const;
    stages.forEach((stage, i) => {
      const { unmount } = render(<OutStep out={OUT} stage={stage} langName="法文" onDone={() => undefined} />);
      expect(notes()).toEqual(['看三到五分鐘。', HINTS[i]]);
      unmount();
    });
  });

  it('寫了 hint: false（影片沒有字幕）：站的那一行不顯示，三次都只有這一篇自己寫的', () => {
    const out = { ...OUT, how: '這一支沒有字幕，看畫面就好。', hint: false as const };
    for (const stage of ['first', 'again', 'retell'] as const) {
      const { unmount } = render(<OutStep out={out} stage={stage} langName="法文" onDone={() => undefined} />);
      expect(notes()).toEqual(['這一支沒有字幕，看畫面就好。']);
      for (const hint of HINTS) expect(screen.queryByText(hint)).toBeNull();
      // 其他的都一樣：標題、開影片、看了。
      expect(screen.getByText('一支短片（測試）')).toBeTruthy();
      expect(screen.getByRole('link', { name: '開影片' }).getAttribute('href')).toBe(OUT.url);
      unmount();
    }
  });

  it('按「看了」會通知外面；不用先開影片', () => {
    const onDone = vi.fn();
    render(<OutStep out={{ ...OUT, hint: false }} stage="first" langName="法文" onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: '看了' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
