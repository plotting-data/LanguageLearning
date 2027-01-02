import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import type { DrillViewProps } from '../types';
import type { ChunkPayload, ChunkResponse } from './chunk.logic';
import { chunkDrill } from './chunk.view';

// 說出口的畫面：還沒看答案之前只有情境；聲音由引擎播，這裡只通知；自評只問加粗的那一塊。

const drill = chunkDrill({ id: 'en.chunk', label: '說出口', lang: 'en', browseBy: ['sets'] });
const View = drill.render;

const CUE_ONLY: ChunkPayload = {
  chunk: 'what makes you say that',
  chunkZh: '請對方多說一點理由',
  cue: '學生說上週的會議很糟，就停住了。請他多說一點。',
  parts: [
    { text: 'Oh? ', marked: false },
    { text: 'What makes you say that?', marked: true },
  ],
  text: 'Oh? What makes you say that?',
  say: 'Oh? What makes you say that?',
  zh: '喔？怎麼說？',
};

const HEARD: ChunkPayload = {
  ...CUE_ONLY,
  cue: '學生說了一句很籠統的評語。聽他說什麼，再請他多說一點理由。',
  heard: { text: "I think my manager doesn't trust me.", say: "I think my manager doesn't trust me." },
  parts: [
    { text: 'That sounds hard. ', marked: false },
    { text: 'What makes you say that?', marked: true },
  ],
  text: 'That sounds hard. What makes you say that?',
  say: 'That sounds hard. What makes you say that?',
  zh: '聽起來不好受。怎麼說呢？',
};

function question(id: string, payload: ChunkPayload, variant = 'u1') {
  return { qid: `en.chunk:${id}:${variant}`, itemId: id, drill: 'en.chunk', axis: 'say' as const, variant, payload };
}

type Props = DrillViewProps<ChunkPayload, ChunkResponse>;

function setup(props: Partial<Props> = {}) {
  const onAnswer = vi.fn();
  const onReveal = vi.fn();
  const onListen = vi.fn();
  const all = { q: question('k101', CUE_ONLY), phase: 'ask' as const, onAnswer, onReveal, onListen, ...props };
  const view = render(<View {...all} />);
  return { onAnswer, onReveal, onListen, rerender: (next: Partial<Props>) => view.rerender(<View {...all} {...next} />) };
}

/** 主要的按鈕（一個畫面只有一顆）。 */
const primary = () => Array.from(document.querySelectorAll('.btn.pri')).map((b) => b.textContent?.trim());
const buttons = () => Array.from(document.querySelectorAll('button')).map((b) => b.textContent?.trim());
/** 下面那兩排裡面各放了什麼（按鈕的字，或那一行字；空的是空字串）。 */
const rows = () => Array.from(document.querySelectorAll('.chunk-row')).map((row) => row.textContent?.trim() ?? '');

describe('說出口的畫面：只看情境的題', () => {
  it('一開始只有情境：沒有示範的那一句，也沒有中文；只有一顆「看答案」', () => {
    setup();
    expect(screen.getByText('學生說上週的會議很糟，就停住了。請他多說一點。')).toBeTruthy();
    expect(screen.getByText('先說出口，再看答案。')).toBeTruthy();
    expect(document.body.textContent).not.toContain('What makes you say that');
    expect(document.body.textContent).not.toContain('喔？怎麼說？');
    expect(buttons()).toEqual(['看答案']);
    expect(primary()).toEqual(['看答案']);
    expect(document.querySelector('input, textarea')).toBeNull();
  });

  it('最上面那一行用的是語言包給的名字', () => {
    setup();
    expect(document.querySelector('.drill-kind')?.textContent).toBe('說出口 · 看情境，先說出口');
  });

  it('看答案：在同一個點擊裡通知引擎；示範裡要練的那一塊加粗；然後自己按', () => {
    const { onReveal, onAnswer } = setup({ q: question('k101', { ...CUE_ONLY, plain: 'Why?', note: '比 Why? 軟，不像在質問。' }) });
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(onReveal).toHaveBeenCalledTimes(1);
    const answer = document.querySelector('.chunk-answer');
    expect(answer?.textContent).toBe('Oh? What makes you say that?');
    expect(answer?.getAttribute('lang')).toBe('en');
    expect(Array.from(answer?.querySelectorAll('strong') ?? []).map((s) => s.textContent)).toEqual(['What makes you say that?']);
    expect(screen.getByText('喔？怎麼說？')).toBeTruthy();
    expect(screen.getByText('Why?').closest('p')?.textContent).toBe('直白的說法也可以：Why?');
    expect(screen.getByText('what makes you say that').closest('p')?.textContent).toBe('這一塊：what makes you say that（請對方多說一點理由）');
    expect(screen.getByText('比 Why? 軟，不像在質問。')).toBeTruthy();
    expect(buttons()).toEqual(['✗ 還沒', '✓ 說出來了']);
    expect(screen.getByText('只看粗體的那一塊：說出來了嗎？')).toBeTruthy();
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('沒有寫直白的說法和說明的題，就不顯示那兩行', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(document.body.textContent).not.toContain('直白的說法也可以');
    expect(document.querySelectorAll('.drill-note')).toHaveLength(1);
  });

  it('自己按說出來了沒：回報的就是按的那一個', () => {
    const { onAnswer } = setup();
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✓ 說出來了' }));
    expect(onAnswer).toHaveBeenLastCalledWith({ ok: true });
    fireEvent.click(screen.getByRole('button', { name: '✗ 還沒' }));
    expect(onAnswer).toHaveBeenLastCalledWith({ ok: false });
  });

  it('兩排的位置不變：看答案之前是（空的、看答案），之後是（評分、一行字）', () => {
    setup();
    expect(rows()).toEqual(['', '看答案']);
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(rows()).toEqual(['✗ 還沒✓ 說出來了', '只看粗體的那一塊：說出來了嗎？']);
    // 第二排看了答案之後沒有按鈕：在「看答案」上連點兩下，第二下不會落在評分上。
    expect(document.querySelectorAll('.chunk-row')[1]?.querySelector('button')).toBeNull();
  });

  it('換到下一題：答案蓋回去；第一排沒有按鈕，連點到的不是「看答案」', () => {
    const { rerender } = setup();
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(document.querySelector('.chunk-answer')).not.toBeNull();
    rerender({ q: question('k102', { ...CUE_ONLY, cue: '學生想不出那個字，開始緊張。', parts: [{ text: 'Take your time.', marked: true }], text: 'Take your time.', say: 'Take your time.', zh: '慢慢來。' }) });
    expect(document.querySelector('.chunk-answer')).toBeNull();
    expect(screen.getByText('學生想不出那個字，開始緊張。')).toBeTruthy();
    expect(document.querySelectorAll('.chunk-row')[0]?.querySelector('button')).toBeNull();
    expect(rows()).toEqual(['', '看答案']);
  });

  it('同一個說法換了一個場合也算換題：答案蓋回去', () => {
    const { rerender } = setup();
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    rerender({ q: question('k101', HEARD, 'u2') });
    expect(document.querySelector('.chunk-answer')).toBeNull();
    expect(buttons()).toEqual(['▶ 聽', '看答案']);
  });

  it('回饋階段（引擎把答案打開時）：看得到示範，沒有評分的按鈕', () => {
    setup({ phase: 'feedback' });
    expect(document.querySelector('.chunk-answer')?.textContent).toBe('Oh? What makes you say that?');
    expect(buttons()).toEqual([]);
  });

  it('沒有計時、沒有倒數的東西，也沒有那幾個字：還沒看答案、看了答案都一樣', () => {
    const banned = /落後|逾期|補|秒|計時|倒數|streak|XP/i;
    setup();
    expect(document.querySelector('progress, meter, [role="timer"]')).toBeNull();
    expect(document.body.textContent ?? '').not.toMatch(banned);
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(document.querySelector('progress, meter, [role="timer"]')).toBeNull();
    expect(document.body.textContent ?? '').not.toMatch(banned);
  });
});

describe('說出口的畫面：先聽對方講一句再接話的題', () => {
  it('一開始只有情境；對方那一句是用聽的，畫面上沒有字；主要的按鈕是「聽」', () => {
    setup({ q: question('k101', HEARD, 'u2') });
    expect(document.querySelector('.drill-kind')?.textContent).toBe('說出口 · 先聽對方說什麼，再接話');
    expect(screen.getByText('按「聽」，聽對方說了什麼。')).toBeTruthy();
    expect(document.body.textContent).not.toContain("I think my manager doesn't trust me.");
    expect(buttons()).toEqual(['▶ 聽', '看答案']);
    expect(primary()).toEqual(['▶ 聽']);
  });

  it('按「聽」：通知引擎播（自己不發聲）；兩顆按鈕的位置不變，主要的換成「看答案」', () => {
    const { onListen } = setup({ q: question('k101', HEARD, 'u2') });
    const listen = screen.getByRole('button', { name: '▶ 聽' });
    const reveal = screen.getByRole('button', { name: '看答案' });
    fireEvent.click(listen);
    expect(onListen).toHaveBeenCalledTimes(1);
    expect(screen.getByText('換你接話。說出口，再看答案。')).toBeTruthy();
    expect(buttons()).toEqual(['▶ 再聽一次', '看答案']);
    expect(primary()).toEqual(['看答案']);
    expect(screen.getByRole('button', { name: '▶ 再聽一次' })).toBe(listen);
    expect(screen.getByRole('button', { name: '看答案' })).toBe(reveal);
    expect(document.body.textContent).not.toContain("I think my manager doesn't trust me.");
  });

  it('引擎說這一次沒有念出去（沒有語音）：不算聽過，提示和主要的按鈕不變', () => {
    setup({ q: question('k101', HEARD, 'u2'), onListen: vi.fn(() => false) });
    fireEvent.click(screen.getByRole('button', { name: '▶ 聽' }));
    expect(screen.getByText('按「聽」，聽對方說了什麼。')).toBeTruthy();
    expect(buttons()).toEqual(['▶ 聽', '看答案']);
    expect(primary()).toEqual(['▶ 聽']);
  });

  it('引擎已經播過這一題（上一題按完的那一下）：直接是聽過的樣子', () => {
    setup({ q: question('k101', HEARD, 'u2'), promptPlayed: true });
    expect(buttons()).toEqual(['▶ 再聽一次', '看答案']);
    expect(primary()).toEqual(['看答案']);
  });

  it('看答案：看得到對方那一句的字，再來是示範', () => {
    setup({ q: question('k101', HEARD, 'u2'), promptPlayed: true });
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(document.querySelector('.chunk-heard')?.textContent).toBe("對方說：I think my manager doesn't trust me.");
    expect(document.querySelector('.chunk-heard span')?.getAttribute('lang')).toBe('en');
    expect(document.querySelector('.chunk-answer')?.textContent).toBe('That sounds hard. What makes you say that?');
  });

  it('沒聽也可以直接看答案（這台裝置沒有語音的時候）', () => {
    const { onReveal, onListen } = setup({ q: question('k101', HEARD, 'u2') });
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(onListen).not.toHaveBeenCalled();
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.chunk-answer')).not.toBeNull();
  });
});

describe('說出口：語言包怎麼用', () => {
  it('語言首頁依哪些條件分組是語言包給的', () => {
    expect(drill.browseBy).toEqual(['sets']);
    expect(chunkDrill({ id: 'ja.chunk', label: '開口', lang: 'ja' }).browseBy).toBeUndefined();
  });

  it('別的語言用同一個畫面：名字和語言代碼跟著語言包', () => {
    const other = chunkDrill({ id: 'ja.chunk', label: '開口', lang: 'ja' });
    const Other = other.render;
    render(<Other q={{ ...question('k101', CUE_ONLY), drill: 'ja.chunk' }} phase="feedback" onAnswer={() => undefined} />);
    expect(document.querySelector('.drill-kind')?.textContent).toBe('開口 · 看情境，先說出口');
    expect(document.querySelector('.chunk-answer')?.getAttribute('lang')).toBe('ja');
  });
});
