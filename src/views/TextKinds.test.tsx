import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import type { TextItem } from '../content/schema/shared';
import { TextList } from './TextList';
import { TextPath } from './TextPath';
import { TextReader, type PlayHandlers, type ReaderCore } from './TextReader';
import { groupTexts } from './textlist.logic';

// 文章清單照類型分組（英文的教課、開會），以及沒有逐字註解的語言（英文）讀的時候看到什麼。
// 兩樣都是有給才有：沒給的語言（德文、法文）和原本一模一樣。內容是編的。

function text(n: number, title: string, extra: Partial<TextItem> = {}): TextItem {
  return {
    id: `tx${n}`,
    type: 'text',
    title,
    kind: 'dialogue',
    level: 1,
    lines: [
      { text: 'Shall we move on?', zh: '我們往下走好嗎？', speaker: 'A', note: 'shall we…? 是提議。' },
      { text: 'Sure.', zh: '好。', speaker: 'B' },
    ],
    order: n,
    addedOn: '2027-01-01',
    rev: 1,
    ...extra,
  };
}

const TEACH1 = text(101, '開場', { sets: ['teach'] });
const TEACH2 = text(102, '追問', { sets: ['teach'] });
const MEET1 = text(201, '插話', { sets: ['meet'] });
const PLAIN1 = text(1, '沒有標類型的', { level: 2 });
const KINDS = { teach: '教課', meet: '開會' };

const ids = (list: readonly TextItem[]) => list.map((t) => t.id);

describe('文章清單照類型分組', () => {
  it('標了類型的照類型分，順序照給的顯示名；沒標的照舊照難度分級', () => {
    const groups = groupTexts([MEET1, PLAIN1, TEACH2, TEACH1], () => false, undefined, KINDS);
    expect(groups.kinds?.map((g) => [g.kind, g.label, ids(g.texts)])).toEqual([
      ['teach', '教課', ['tx101', 'tx102']],
      ['meet', '開會', ['tx201']],
    ]);
    expect(groups.levels.map((g) => [g.level, ids(g.texts)])).toEqual([[2, ['tx1']]]);
  });

  it('只有一種類型有文章：另一種不列', () => {
    const groups = groupTexts([TEACH1, TEACH2], () => false, undefined, KINDS);
    expect(groups.kinds?.map((g) => g.kind)).toEqual(['teach']);
    expect(groups.levels).toEqual([]);
  });

  it('沒有給類型的顯示名：標了類型的文章也照舊照難度分級，結果沒有類型那一欄', () => {
    const groups = groupTexts([TEACH1, MEET1]);
    expect(groups).toEqual({ classes: [], levels: [{ level: 1, texts: [TEACH1, MEET1] }] });
  });

  it('文章標的類型不在顯示名裡（德文的動詞分組名和文章無關）：照難度分級', () => {
    const groups = groupTexts([TEACH1], () => false, undefined, { core: '核心' });
    expect(groups.kinds).toBeUndefined();
    expect(ids(groups.levels[0]?.texts ?? [])).toEqual(['tx101']);
  });

  it('課堂的對話還是自己一組，不看類型', () => {
    const groups = groupTexts([{ ...TEACH1, id: 'ptx001' }, TEACH2], (id) => id.startsWith('ptx'), undefined, KINDS);
    expect(groups.classes.map((c) => ids(c.texts))).toEqual([['ptx001']]);
    expect(groups.kinds?.map((g) => ids(g.texts))).toEqual([['tx102']]);
  });

  it('清單的畫面：標題是類型的名字和篇數', () => {
    render(<TextList texts={[TEACH1, TEACH2, MEET1]} hrefFor={(id) => `#/en/text/${id}`} kinds={KINDS} />);
    const heads = Array.from(document.querySelectorAll('.group-head')).map((h) => h.textContent);
    expect(heads).toEqual(['教課2 篇', '開會1 篇']);
    expect(screen.getByRole('region', { name: '教課' }).querySelectorAll('a.list-row')).toHaveLength(2);
    expect(document.body.textContent).not.toContain('第一級');
  });

  it('沒有給類型：畫面照舊是第一級、第二級', () => {
    render(<TextList texts={[TEACH1, PLAIN1]} hrefFor={(id) => `#/de/text/${id}`} />);
    const heads = Array.from(document.querySelectorAll('.group-head h2')).map((h) => h.textContent);
    expect(heads).toEqual(['第一級', '第二級']);
  });
});

describe('沒有逐字註解的語言', () => {
  function core(text: TextItem, glossless?: boolean): ReaderCore {
    return {
      lang: 'en',
      text,
      gloss: () => [],
      onSpeak: () => undefined,
      onPlayAll: (_texts: readonly string[], _on: PlayHandlers) => undefined,
      onStop: () => undefined,
      ...(glossless === undefined ? {} : { glossless }),
    };
  }
  const gloss = () => document.querySelector('.tgloss');

  it('清單的說明：點一行看它的中文和說明', () => {
    render(<TextList texts={[TEACH1]} hrefFor={() => '#'} kinds={KINDS} glossless />);
    expect(screen.getByText('每篇都可以讀、聽、重述；對話可以「你來說」。點一行看它的中文和說明。')).toBeTruthy();
    expect(screen.queryByText(/點文章裡的字看註解/)).toBeNull();
  });

  it('沒有說是哪一種：清單的說明照舊', () => {
    render(<TextList texts={[TEACH1]} hrefFor={() => '#'} />);
    expect(screen.getByText('每篇都可以讀、聽、重述；對話可以「你來說」。點文章裡的字看註解。')).toBeTruthy();
  });

  it('讀的時候點一個字：看到那一行的中文和說明，不說「沒有個別的註解」', () => {
    render(<TextReader {...core(TEACH1, true)} mode="read" modeHref={() => '#'} />);
    fireEvent.click(screen.getByRole('button', { name: 'move' }));
    expect(gloss()?.textContent).toBe('我們往下走好嗎？備註：shall we…? 是提議。');
    expect(gloss()?.textContent).not.toContain('沒有個別的註解');
  });

  it('有逐字註解的語言照舊：查不到的字會說「沒有個別的註解」', () => {
    render(<TextReader {...core(TEACH1)} mode="read" modeHref={() => '#'} />);
    fireEvent.click(screen.getByRole('button', { name: 'move' }));
    expect(gloss()?.textContent).toContain('「move」沒有個別的註解，看整句的意思：');
  });

  it('今天的路讀的那一步：說明也跟著換', () => {
    const toRead = (glossless?: boolean) => {
      const view = render(<TextPath {...core(TEACH1, glossless)} stage="first" onDone={() => undefined} />);
      fireEvent.click(screen.getByRole('button', { name: '下一步' }));
      fireEvent.click(screen.getByRole('button', { name: '說了，看原文' }));
      const note = Array.from(document.querySelectorAll('.view-note')).map((p) => p.textContent).find((t) => t?.startsWith('看著字讀一遍'));
      view.unmount();
      return note;
    };
    expect(toRead(true)).toBe('看著字讀一遍。點一行看它的中文和說明；每一行可以再聽一次。');
    expect(toRead()).toBe('看著字讀一遍。不懂的字點一下看註解；每一行可以再聽一次。');
  });
});
