import { act, fireEvent, render, screen, within } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { buildGlossIndex, lookupAt, type TextToken } from '../core/gloss';
import type { ItemBase } from '../core/types';
import { deLexicon } from '../packs/de/lexicon.logic';
import { NOUNS, TEXTS, VERBS, textItem } from '../test/de-fixtures';
import { COVERAGE_LABEL, TextList, type TextBadge } from './TextList';
import { TextReader, canRoleplay, isTextMode, type PlayHandlers, type TextReaderProps } from './TextReader';

// 檢視碰不到語言包；測試裡自己把德文的詞條接進來，和實際的畫面做的事一樣。
const index = buildGlossIndex(deLexicon((type): readonly ItemBase[] => (type === 'noun' ? NOUNS : type === 'verb' ? VERBS : [])));
const gloss = (tokens: readonly TextToken[], at: number) => lookupAt(index, tokens, at);

/** 假的播音：記下被要求念什麼，並留著連播的通知，測試自己觸發。 */
function player() {
  const log: string[] = [];
  let handlers: PlayHandlers | undefined;
  return {
    log,
    onSpeak: vi.fn((text: string) => void log.push(`speak:${text}`)),
    onPlayAll: vi.fn((texts: readonly string[], on: PlayHandlers) => {
      log.push(`all:${texts.join(' | ')}`);
      handlers = on;
    }),
    onStop: vi.fn(() => void log.push('stop')),
    // 語音事件是在點擊之外才來的，所以包在 act 裡讓畫面跟上。
    line: (i: number) => void act(() => handlers?.line(i)),
    done: () => void act(() => handlers?.done()),
  };
}

function props(id: string, over: Partial<TextReaderProps> = {}): TextReaderProps {
  return {
    lang: 'de',
    text: textItem(id),
    mode: 'read',
    modeHref: (mode) => `#/de/text/${id}?mode=${mode}`,
    gloss,
    onSpeak: () => {},
    onPlayAll: () => {},
    onStop: () => {},
    ...over,
  };
}

const lines = () => Array.from(document.querySelectorAll('.tlines > li')) as HTMLElement[];
const word = (text: string) => screen.getByRole('button', { name: text });

describe('文章：排版', () => {
  it('字後面緊跟著的標點和它綁在一起，不會只有一個句號掉到下一行；整行的字不變', () => {
    render(<TextReader {...props('tx001')} />);
    const first = lines()[0] as HTMLElement;
    const text = first.querySelector('.ttext') as HTMLElement;
    expect(text.textContent).toBe('Hallo! Woher kommst du?');
    expect(Array.from(text.querySelectorAll('.tgroup')).map((g) => g.textContent)).toEqual(['Hallo!', 'Woher', 'kommst', 'du?']);
    // 標點不在按鈕裡：點的還是那個字。
    expect(within(first).getByRole('button', { name: 'Hallo' })).toBeTruthy();
    expect(within(first).getByRole('button', { name: 'du' })).toBeTruthy();
  });

  it('逗號、連字號也一樣', () => {
    render(<TextReader {...props('tx010')} />);
    const text = (lines()[0] as HTMLElement).querySelector('.ttext') as HTMLElement;
    expect(text.textContent).toBe('Ich steige jetzt in die U-Bahn ein.');
    expect(Array.from(text.querySelectorAll('.tgroup')).map((g) => g.textContent)).toEqual(['Ich', 'steige', 'jetzt', 'in', 'die', 'U-Bahn', 'ein.']);
  });
});

describe('文章：讀完了、聽完了', () => {
  it('沒給 onDone 就沒有那顆按鈕', () => {
    render(<TextReader {...props('tx010')} />);
    expect(screen.queryByRole('button', { name: '讀完了' })).toBeNull();
  });

  it('讀：最下面有「讀完了」，按了才通知外面；聽的那一顆是「聽完了」', () => {
    const onDone = vi.fn();
    const view = render(<TextReader {...props('tx010', { onDone })} />);
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '讀完了' }));
    expect(onDone).toHaveBeenCalledWith('read');

    view.rerender(<TextReader {...props('tx010', { onDone, mode: 'listen' })} />);
    expect(screen.queryByRole('button', { name: '讀完了' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '聽完了' }));
    expect(onDone).toHaveBeenLastCalledWith('listen');
  });

  it('今天記過了：按鈕換成一行字；另一種模式的還在', () => {
    const view = render(<TextReader {...props('tx010', { onDone: () => {}, doneToday: ['read'] })} />);
    expect(screen.getByText('今天讀過這一篇了。')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '讀完了' })).toBeNull();
    view.rerender(<TextReader {...props('tx010', { onDone: () => {}, doneToday: ['read'], mode: 'listen' })} />);
    expect(screen.getByRole('button', { name: '聽完了' })).toBeTruthy();
  });

  it('重述和你來說沒有這顆按鈕（那兩種不算讀到）', () => {
    const view = render(<TextReader {...props('tx001', { onDone: () => {}, mode: 'retell' })} />);
    expect(screen.queryByRole('button', { name: /完了$/ })).toBeNull();
    view.rerender(<TextReader {...props('tx001', { onDone: () => {}, mode: 'speak' })} />);
    expect(screen.queryByRole('button', { name: /完了$/ })).toBeNull();
  });
});

describe('文章：模式', () => {
  it('對話有四種模式；短文沒有「你來說」', () => {
    const { unmount } = render(<TextReader {...props('tx001')} />);
    const modes = () => within(screen.getByRole('navigation', { name: '模式' })).getAllByRole('link');
    expect(modes().map((a) => a.textContent)).toEqual(['讀', '聽', '重述', '你來說']);
    expect(modes().map((a) => a.getAttribute('aria-current'))).toEqual(['true', null, null, null]);
    expect(modes()[1]?.getAttribute('href')).toBe('#/de/text/tx001?mode=listen');
    unmount();
    render(<TextReader {...props('tx010')} />);
    expect(modes().map((a) => a.textContent)).toEqual(['讀', '聽', '重述']);
  });

  it('網址指定「你來說」但這篇不是對話：當成讀', () => {
    render(<TextReader {...props('tx010', { mode: 'speak' })} />);
    expect(screen.getByRole('button', { name: '▶ 連播' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '開始' })).toBeNull();
  });

  it('canRoleplay、isTextMode', () => {
    expect(canRoleplay(textItem('tx001'))).toBe(true);
    expect(canRoleplay(textItem('tx010'))).toBe(false);
    expect(isTextMode('listen')).toBe(true);
    expect(isTextMode('quiz')).toBe(false);
  });
});

describe('文章：讀', () => {
  it('每行顯示原文，對話標出誰講的；中文先不顯示', () => {
    render(<TextReader {...props('tx001')} />);
    expect(lines()).toHaveLength(5);
    expect(lines()[0]?.querySelector('.ttext')?.textContent).toBe('Hallo! Woher kommst du?');
    expect(lines().map((li) => li.querySelector('.tspeaker')?.textContent ?? null)).toEqual(['A', 'B', null, 'A', 'B']);
    expect(screen.queryByText('哈囉！你從哪裡來？')).toBeNull();
  });

  it('每行可播：把那一行交給 onSpeak（在同一個點擊裡）', () => {
    const p = player();
    render(<TextReader {...props('tx001', p)} />);
    fireEvent.click(screen.getByRole('button', { name: '播第 2 句' }));
    expect(p.log).toEqual(['speak:Ich komme aus Österreich.']);
  });

  it('連播：整篇照順序交給 onPlayAll；念到哪一行就標出來，念完就不標', () => {
    const p = player();
    render(<TextReader {...props('tx001', p)} />);
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    expect(p.log).toEqual(['all:Hallo! Woher kommst du? | Ich komme aus Österreich. | Der Tisch ist schön. | Hast du Lampen? | Ja, ich bin Lehrerin.']);
    expect(document.querySelector('.tline.playing')).toBeNull();
    p.line(0);
    expect(lines().map((li) => li.classList.contains('playing'))).toEqual([true, false, false, false, false]);
    p.line(3);
    expect(lines()[3]?.getAttribute('aria-current')).toBe('true');
    expect(lines()[0]?.classList.contains('playing')).toBe(false);
    p.done();
    expect(document.querySelector('.tline.playing')).toBeNull();
  });

  it('停止：通知外面停，並拿掉標記', () => {
    const p = player();
    render(<TextReader {...props('tx001', p)} />);
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    p.line(1);
    fireEvent.click(screen.getByRole('button', { name: '■ 停止' }));
    expect(p.onStop).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.tline.playing')).toBeNull();
  });

  it('點一個字：題庫對得到的名詞帶出原形和中文，下面是整句中文與備註', () => {
    render(<TextReader {...props('tx001')} />);
    fireEvent.click(word('Tisch'));
    const panel = lines()[2]?.querySelector('.tgloss') as HTMLElement;
    expect(within(panel).getByText('der Tisch')).toBeTruthy();
    expect(panel.textContent).toContain('桌子');
    expect(within(panel).getByText('這張桌子很漂亮。')).toBeTruthy();
    expect(word('Tisch').getAttribute('aria-pressed')).toBe('true');
  });

  it('點動詞的詞形：帶出原形、中文、是哪個人稱；複數、女性形也會說明', () => {
    render(<TextReader {...props('tx001')} />);
    fireEvent.click(word('kommst'));
    // kommen 不在測試的題庫裡，換一個在的。
    fireEvent.click(word('bin'));
    const panel = lines()[4]?.querySelector('.tgloss') as HTMLElement;
    expect(within(panel).getByText('sein')).toBeTruthy();
    expect(panel.textContent).toContain('是');
    expect(panel.textContent).toContain('（ich）');
    fireEvent.click(word('Lehrerin'));
    expect((lines()[4]?.querySelector('.tgloss') as HTMLElement).textContent).toContain('女性形');
    fireEvent.click(word('Lampen'));
    expect((lines()[3]?.querySelector('.tgloss') as HTMLElement).textContent).toContain('複數');
  });

  it('題庫對不到的字：只顯示整句中文與備註', () => {
    render(<TextReader {...props('tx001')} />);
    fireEvent.click(word('Woher'));
    const panel = lines()[0]?.querySelector('.tgloss') as HTMLElement;
    expect(panel.querySelector('.hit')).toBeNull();
    expect(panel.textContent).toContain('「Woher」沒有個別的註解');
    expect(within(panel).getByText('哈囉！你從哪裡來？')).toBeTruthy();
    expect(within(panel).getByText('備註：Woher 配 kommen')).toBeTruthy();
  });

  it('可分動詞：點動詞或句尾的前綴都查得到原形', () => {
    render(<TextReader {...props('tx010')} />);
    fireEvent.click(word('steige'));
    expect((lines()[0]?.querySelector('.tgloss') as HTMLElement).textContent).toContain('einsteigen');
    fireEvent.click(word('ein'));
    expect((lines()[0]?.querySelector('.tgloss') as HTMLElement).textContent).toContain('上車');
    fireEvent.click(word('U-Bahn'));
    expect((lines()[0]?.querySelector('.tgloss') as HTMLElement).textContent).toContain('地鐵');
  });

  it('點開一個字會通知外面是哪一行的第幾個字；收起來不通知；檢視自己不存', () => {
    const looked: string[] = [];
    render(<TextReader {...props('tx001', { onLookup: (tokens, at) => void looked.push(`${tokens.map((t) => t.text).join('')}@${tokens[at]?.text}`) })} />);
    fireEvent.click(word('Tisch'));
    expect(looked).toEqual(['Der Tisch ist schön.@Tisch']);
    // 再點一次是收起來，不算查。
    fireEvent.click(word('Tisch'));
    expect(looked).toHaveLength(1);
    // 換一個字：又通知一次。
    fireEvent.click(word('Lampen'));
    expect(looked).toEqual(['Der Tisch ist schön.@Tisch', 'Hast du Lampen?@Lampen']);
  });

  it('沒有接 onLookup 也照樣可以點字', () => {
    render(<TextReader {...props('tx001')} />);
    fireEvent.click(word('Tisch'));
    expect(document.querySelector('.tgloss')?.textContent).toContain('桌子');
  });

  it('一次只開一個字；再點一次同一個字就收起來', () => {
    render(<TextReader {...props('tx001')} />);
    fireEvent.click(word('Tisch'));
    fireEvent.click(word('Lampen'));
    expect(document.querySelectorAll('.tgloss')).toHaveLength(1);
    expect(word('Tisch').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(word('Lampen'));
    expect(document.querySelector('.tgloss')).toBeNull();
  });

  it('「顯示中文」：每行下面都列出中文', () => {
    render(<TextReader {...props('tx001')} />);
    const toggle = screen.getByRole('button', { name: '顯示中文' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(screen.getByText('哈囉！你從哪裡來？')).toBeTruthy();
    expect(screen.getByText('我來自奧地利。')).toBeTruthy();
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('文章：聽', () => {
  it('原文先遮住，照樣可以連播和單句播', () => {
    const p = player();
    render(<TextReader {...props('tx001', { mode: 'listen', ...p })} />);
    expect(document.querySelectorAll('.ttext')).toHaveLength(0);
    expect(screen.getAllByRole('button', { name: /顯示第 \d 句/ })).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: '播第 1 句' }));
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    expect(p.log[0]).toBe('speak:Hallo! Woher kommst du?');
    expect(p.log[1]?.startsWith('all:Hallo! Woher kommst du? | ')).toBe(true);
    p.line(2);
    expect(lines()[2]?.classList.contains('playing')).toBe(true);
  });

  it('可以一行一行打開；打開之後一樣可以點字', () => {
    render(<TextReader {...props('tx001', { mode: 'listen' })} />);
    fireEvent.click(screen.getByRole('button', { name: '顯示第 3 句' }));
    expect(lines()[2]?.querySelector('.ttext')?.textContent).toBe('Der Tisch ist schön.');
    expect(document.querySelectorAll('.ttext')).toHaveLength(1);
    fireEvent.click(word('Tisch'));
    expect(document.querySelector('.tgloss')?.textContent).toContain('桌子');
  });

  it('「顯示原文」：全部打開', () => {
    render(<TextReader {...props('tx001', { mode: 'listen' })} />);
    fireEvent.click(screen.getByRole('button', { name: '顯示原文' }));
    expect(document.querySelectorAll('.ttext')).toHaveLength(5);
  });
});

describe('文章：重述', () => {
  it('隱藏原文，只給關鍵字和行數', () => {
    render(<TextReader {...props('tx001', { mode: 'retell' })} />);
    expect(Array.from(screen.getByLabelText('關鍵字').querySelectorAll('span')).map((el) => el.textContent)).toEqual(['Woher?', 'kommen aus', 'der Tisch']);
    expect(screen.getByText('這一篇有 5 行。')).toBeTruthy();
    expect(document.querySelector('.tlines')).toBeNull();
    expect(screen.queryByText('Ich komme aus Österreich.')).toBeNull();
  });

  it('說完再打開原文對照；可以再蓋回去', () => {
    render(<TextReader {...props('tx001', { mode: 'retell' })} />);
    fireEvent.click(screen.getByRole('button', { name: '顯示原文' }));
    expect(lines()).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: '把原文蓋回去' }));
    expect(document.querySelector('.tlines')).toBeNull();
  });

  it('沒有關鍵字的文章：說一聲，照樣可以重述', () => {
    render(<TextReader {...props('tx010', { mode: 'retell' })} />);
    expect(screen.getByText(/還沒有關鍵字/)).toBeTruthy();
    expect(screen.getByRole('button', { name: '顯示原文' })).toBeTruthy();
  });

  it('不批改、不計時：沒有輸入框，也沒有分數或秒數', () => {
    const { container } = render(<TextReader {...props('tx001', { mode: 'retell' })} />);
    expect(container.querySelector('input, textarea, progress, meter, [role="timer"]')).toBeNull();
    expect(container.textContent).not.toMatch(/秒|計時|倒數|分數/);
  });
});

describe('文章：你來說', () => {
  function start(me?: string) {
    const p = player();
    render(<TextReader {...props('tx001', { mode: 'speak', ...p })} />);
    if (me) fireEvent.click(within(screen.getByRole('group', { name: '我是哪個說話者' })).getByRole('button', { name: me }));
    return p;
  }

  it('先選自己是誰；預設是第二個開口的人', () => {
    start();
    const buttons = within(screen.getByRole('group', { name: '我是哪個說話者' })).getAllByRole('button');
    expect(buttons.map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
      ['A', 'false'],
      ['B', 'true'],
    ]);
    expect(document.querySelector('.tlines')).toBeNull();
  });

  it('開始：對方的台詞自動播並顯示；我的台詞只給中文', () => {
    const p = start();
    fireEvent.click(screen.getByRole('button', { name: '開始' }));
    // 這裡沒有 await：按下去的那個呼叫裡就要把對方的台詞排去念。
    expect(p.log).toEqual(['all:Hallo! Woher kommst du?']);
    expect(lines()).toHaveLength(2);
    expect(lines()[0]?.textContent).toContain('Hallo! Woher kommst du?');
    const mine = lines()[1] as HTMLElement;
    expect(mine.classList.contains('mine')).toBe(true);
    expect(mine.textContent).toContain('我來自奧地利。');
    expect(mine.textContent).not.toContain('Ich komme aus Österreich.');
    expect(screen.getByRole('button', { name: '看答案' })).toBeTruthy();
  });

  it('看答案：顯示並念出我的台詞；再按下一句', () => {
    const p = start();
    fireEvent.click(screen.getByRole('button', { name: '開始' }));
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(p.log.at(-1)).toBe('speak:Ich komme aus Österreich.');
    expect(lines()[1]?.textContent).toContain('Ich komme aus Österreich.');
    expect(screen.queryByRole('button', { name: '看答案' })).toBeNull();
    expect(screen.getByRole('button', { name: '下一句' })).toBeTruthy();
  });

  it('下一句：把旁白和對方接下來的台詞一起播，停在我的下一句', () => {
    const p = start();
    fireEvent.click(screen.getByRole('button', { name: '開始' }));
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '下一句' }));
    expect(p.log.at(-1)).toBe('all:Der Tisch ist schön. | Hast du Lampen?');
    expect(lines()).toHaveLength(5);
    expect(lines()[4]?.textContent).toContain('有，我是老師。');
    expect(lines()[4]?.textContent).not.toContain('Lehrerin');
    // 連播念到哪就標哪一行（位置是整篇裡的第幾行）。
    p.line(1);
    expect(lines()[3]?.classList.contains('playing')).toBe(true);
  });

  it('最後一句說完：說一聲，可以再一次或換角色', () => {
    const p = start();
    fireEvent.click(screen.getByRole('button', { name: '開始' }));
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '下一句' }));
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '下一句' }));
    expect(screen.getByText('這一輪說完了。')).toBeTruthy();
    expect(lines()).toHaveLength(5);
    expect(document.querySelector('.tline.mine')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '換一個角色' }));
    expect(p.onStop).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '開始' })).toBeTruthy();
  });

  it('當 A：我先開口，一開始沒有東西要播', () => {
    const p = start('A');
    fireEvent.click(screen.getByRole('button', { name: '開始' }));
    expect(p.onPlayAll).not.toHaveBeenCalled();
    expect(lines()).toHaveLength(1);
    expect(lines()[0]?.textContent).toContain('哈囉！你從哪裡來？');
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '下一句' }));
    expect(p.log.at(-1)).toBe('all:Ich komme aus Österreich. | Der Tisch ist schön.');
  });

  it('「重來」回到選角色', () => {
    start();
    fireEvent.click(screen.getByRole('button', { name: '開始' }));
    fireEvent.click(screen.getByRole('button', { name: '重來' }));
    expect(screen.getByRole('button', { name: '開始' })).toBeTruthy();
  });
});

describe('文章：正在播的那一塊從畫面上拿掉就停', () => {
  // 換模式時整個畫面不會卸載，所以要由檢視自己通知外面停，不然聲音會把整篇念完。
  it('讀的時候連播到一半，換到重述：通知外面停（重述畫面上沒有停止鍵）', () => {
    const p = player();
    const { rerender } = render(<TextReader {...props('tx001', p)} />);
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    p.line(1);
    expect(p.onStop).not.toHaveBeenCalled();
    rerender(<TextReader {...props('tx001', { mode: 'retell', ...p })} />);
    expect(p.onStop).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: '■ 停止' })).toBeNull();
  });

  it('讀和聽之間切換也會停，新的畫面上沒有殘留的標示', () => {
    const p = player();
    const { rerender } = render(<TextReader {...props('tx001', p)} />);
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    p.line(2);
    rerender(<TextReader {...props('tx001', { mode: 'listen', ...p })} />);
    expect(p.onStop).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.tline.playing')).toBeNull();
  });

  it('重述：打開原文連播，再把原文蓋回去，就停', () => {
    const p = player();
    render(<TextReader {...props('tx001', { mode: 'retell', ...p })} />);
    fireEvent.click(screen.getByRole('button', { name: '顯示原文' }));
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    expect(p.onStop).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '把原文蓋回去' }));
    expect(p.onStop).toHaveBeenCalledTimes(1);
  });

  it('你來說：對方的台詞自動播到一半，換到別的模式就停', () => {
    const p = player();
    const { rerender } = render(<TextReader {...props('tx001', { mode: 'speak', ...p })} />);
    fireEvent.click(screen.getByRole('button', { name: '開始' }));
    expect(p.onPlayAll).toHaveBeenCalledTimes(1);
    rerender(<TextReader {...props('tx001', { mode: 'read', ...p })} />);
    expect(p.onStop).toHaveBeenCalledTimes(1);
  });

  it('換一篇文章、或整個檢視拿掉，也會停', () => {
    const p = player();
    const { rerender, unmount } = render(<TextReader {...props('tx001', p)} />);
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    rerender(<TextReader {...props('tx010', p)} />);
    expect(p.onStop).toHaveBeenCalledTimes(1);
    unmount();
    expect(p.onStop).toHaveBeenCalledTimes(2);
  });

  it('同一個模式裡只是畫面更新（點字、標出念到哪一行）不會停', () => {
    const p = player();
    const { rerender } = render(<TextReader {...props('tx001', p)} />);
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    p.line(0);
    fireEvent.click(word('Tisch'));
    fireEvent.click(screen.getByRole('button', { name: '顯示中文' }));
    rerender(<TextReader {...props('tx001', p)} />);
    expect(p.onStop).not.toHaveBeenCalled();
    expect(lines()[0]?.classList.contains('playing')).toBe(true);
  });
});

describe('文章清單', () => {
  it('分兩級，列出標題、種類、行數，連到那一篇', () => {
    render(<TextList texts={TEXTS} hrefFor={(id) => `#/de/text/${id}`} />);
    const first = screen.getByRole('region', { name: '第一級' });
    expect(within(first).getByText('2 篇')).toBeTruthy();
    const links = within(first).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#/de/text/tx001', '#/de/text/tx010']);
    expect(links[0]?.textContent).toContain('L1 · 從哪裡來');
    expect(links[0]?.textContent).toContain('對話 · 5 行');
    expect(links[1]?.textContent).toContain('短文 · 2 行');
    expect(within(screen.getByRole('region', { name: '第二級' })).getAllByRole('link')).toHaveLength(1);
  });

  it('課堂的對話自己一組在最上面：最新的一組打開，舊的收成一行；分級裡不再出現', () => {
    const base = textItem('tx001');
    const lesson = (id: string, order: number, addedOn: string) => ({ ...base, id, title: `課堂 ${id}`, order, addedOn });
    const texts = [...TEXTS, lesson('ptx001', 10001, '2026-12-31'), lesson('ptx002', 10002, '2027-01-07'), lesson('ptx003', 10003, '2027-01-07')];
    render(<TextList texts={texts} hrefFor={(id) => `#/de/text/${id}`} isClass={(id) => id.startsWith('ptx')} thisWeek="ptx003" />);
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['課堂的對話', '第一級', '第二級']);

    const group = screen.getByRole('region', { name: '課堂的對話' });
    expect(group.querySelector('.group-head')?.textContent).toBe('課堂的對話3 篇');
    const days = [...group.querySelectorAll('details')];
    expect(days.map((d) => [d.querySelector('summary')?.textContent, d.open])).toEqual([['1 月 7 日2 篇', true], ['12 月 31 日1 篇', false]]);
    const hrefs = (el: Element | undefined) => [...(el?.querySelectorAll('a') ?? [])].map((a) => a.getAttribute('href'));
    // 這週的那一篇在最前面，而且標出來。
    expect(hrefs(days[0])).toEqual(['#/de/text/ptx003', '#/de/text/ptx002']);
    expect(days[0]?.querySelector('a .pill')?.textContent).toBe('這週');
    expect(screen.getAllByText('這週')).toHaveLength(1);
    expect(hrefs(days[1])).toEqual(['#/de/text/ptx001']);
    // 原本的分級不變。
    expect(within(screen.getByRole('region', { name: '第一級' })).getByText('2 篇')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: '第一級' })).queryByText(/^課堂/)).toBeNull();
  });

  it('自己收起來的那一組，畫面重畫之後還是收著', () => {
    const texts = [{ ...textItem('tx001'), id: 'ptx001', order: 10001 }];
    const list = (coverage?: Map<string, TextBadge>) => <TextList texts={texts} hrefFor={() => '#'} isClass={() => true} coverage={coverage} />;
    const { rerender } = render(list());
    const day = document.querySelector('details') as HTMLDetailsElement;
    expect(day.open).toBe(true);
    day.open = false;
    rerender(list(new Map([['ptx001', { level: 'easy', newWords: 0 }]])));
    expect(document.querySelector('details .pill')?.textContent).toBe('好讀');
    expect(day.open).toBe(false);
  });

  it('沒給可理解度就不標，也不出現說明', () => {
    render(<TextList texts={TEXTS} hrefFor={(id) => `#/de/text/${id}`} />);
    expect(document.querySelectorAll('.pill')).toHaveLength(0);
    expect(document.body.textContent).not.toContain('新字');
    expect(screen.queryByText(/標示是照你已經會的字估的/)).toBeNull();
  });

  it('可理解度：每一篇標好讀、有一點新、偏難，加上還不會的字有幾個', () => {
    const coverage = new Map<string, TextBadge>([
      ['tx001', { level: 'some', newWords: 3 }],
      ['tx010', { level: 'easy', newWords: 0 }],
      ['tx012', { level: 'hard', newWords: 12 }],
    ]);
    render(<TextList texts={TEXTS} hrefFor={(id) => `#/de/text/${id}`} coverage={coverage} />);
    const row = (id: string) => document.querySelector(`a[href="#/de/text/${id}"]`) as HTMLElement;
    expect(row('tx001').querySelector('.pill')?.textContent).toBe('有一點新');
    expect(row('tx001').textContent).toContain('對話 · 5 行 · 新字 3 個');
    expect(row('tx010').querySelector('.pill')?.textContent).toBe('好讀');
    // 沒有新字就不寫「新字 0 個」。
    expect(row('tx010').textContent).toContain('短文 · 2 行');
    expect(row('tx010').textContent).not.toContain('新字');
    expect(row('tx012').querySelector('.pill')?.textContent).toBe('偏難');
    expect(row('tx012').textContent).toContain('新字 12 個');
    // 偏難不上警告的顏色：只是參考，不擋人。
    expect(row('tx012').querySelector('.pill')?.className).toBe('pill');
    expect(screen.getByText(/標示是照你已經會的字估的，只是參考/)).toBeTruthy();
    expect(COVERAGE_LABEL).toEqual({ easy: '好讀', some: '有一點新', hard: '偏難' });
  });

  it('還沒算到的那一篇先不標', () => {
    render(<TextList texts={TEXTS} hrefFor={(id) => `#/de/text/${id}`} coverage={new Map([['tx010', { level: 'easy', newWords: 0 }]])} />);
    expect(document.querySelectorAll('.pill')).toHaveLength(1);
  });

  it('沒有文章', () => {
    render(<TextList texts={[]} hrefFor={() => '#'} />);
    expect(screen.getByText('還沒有文章。')).toBeTruthy();
  });
});
