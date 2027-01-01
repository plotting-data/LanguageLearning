import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import type { DrillViewProps } from '../types';
import type { ListenPayload, ListenResponse } from './listen.logic';
import { listenDrill } from './listen.view';

// 先播音再作答的畫面：還沒看答案之前沒有字；聲音由引擎播，這裡只通知。

const drill = listenDrill({ id: 'fr.listen', label: '聽懂', lang: 'fr' });
const View = drill.render;

function question(id: string, payload: Partial<ListenPayload> = {}) {
  return {
    qid: `fr.listen:${id}`,
    itemId: id,
    drill: 'fr.listen',
    axis: 'read' as const,
    payload: { say: 'Je sais pas.', text: 'Je sais pas.', zh: '我不知道。', ...payload },
  };
}

function setup(props: Partial<DrillViewProps<ListenPayload, ListenResponse>> = {}) {
  const onAnswer = vi.fn();
  const onReveal = vi.fn();
  const onListen = vi.fn();
  const all = { q: question('ph001'), phase: 'ask' as const, onAnswer, onReveal, onListen, ...props };
  const view = render(<View {...all} />);
  return { onAnswer, onReveal, onListen, rerender: (next: Partial<DrillViewProps<ListenPayload, ListenResponse>>) => view.rerender(<View {...all} {...next} />) };
}

/** 主要的按鈕（一個畫面只有一顆）。 */
const primary = () => Array.from(document.querySelectorAll('.btn.pri')).map((b) => b.textContent?.trim());
const buttons = () => Array.from(document.querySelectorAll('button')).map((b) => b.textContent?.trim());

describe('聽懂的畫面：沒有語音、別的語言', () => {
  it('引擎說這一次沒有念出去（沒有語音）：不算聽過，提示和主要的按鈕不變', () => {
    setup({ onListen: vi.fn(() => false) });
    fireEvent.click(screen.getByRole('button', { name: '▶ 聽' }));
    expect(screen.getByText('按「聽」，先不看字。')).toBeTruthy();
    expect(screen.queryByText('聽到了什麼？想好了再看答案。')).toBeNull();
    expect(buttons()).toEqual(['▶ 聽', '看答案']);
    expect(primary()).toEqual(['▶ 聽']);
  });

  it('引擎回 true 或什麼都沒回：算聽過', () => {
    setup({ onListen: vi.fn(() => true) });
    fireEvent.click(screen.getByRole('button', { name: '▶ 聽' }));
    expect(screen.getByText('聽到了什麼？想好了再看答案。')).toBeTruthy();
    expect(primary()).toEqual(['看答案']);
  });

  it('最上面那一行用的是語言包給的名字，不是寫死的', () => {
    const other = listenDrill({ id: 'ja.listen', label: '對方說的話', lang: 'ja' });
    const Other = other.render;
    render(<Other q={{ ...question('ph001'), drill: 'ja.listen', qid: 'ja.listen:ph001' }} phase="ask" onAnswer={() => undefined} />);
    expect(document.querySelector('.drill-kind')?.textContent).toBe('對方說的話 · 先聽，想想是什麼意思');
  });
});

describe('聽懂的畫面', () => {
  it('一開始沒有這一句的字，也沒有中文；主要的按鈕是「聽」', () => {
    setup();
    expect(screen.queryByText('Je sais pas.')).toBeNull();
    expect(screen.queryByText('我不知道。')).toBeNull();
    expect(buttons()).toEqual(['▶ 聽', '看答案']);
    expect(primary()).toEqual(['▶ 聽']);
    expect(document.querySelector('input, textarea')).toBeNull();
  });

  it('按「聽」：通知引擎播（自己不發聲）；兩顆按鈕的位置不變，主要的換成「看答案」', () => {
    const { onListen } = setup();
    const listen = screen.getByRole('button', { name: '▶ 聽' });
    const reveal = screen.getByRole('button', { name: '看答案' });
    fireEvent.click(listen);
    expect(onListen).toHaveBeenCalledTimes(1);
    expect(buttons()).toEqual(['▶ 再聽一次', '看答案']);
    expect(primary()).toEqual(['看答案']);
    // 還是原本那兩顆：連點兩下不會把答案翻開。
    expect(screen.getByRole('button', { name: '▶ 再聽一次' })).toBe(listen);
    expect(screen.getByRole('button', { name: '看答案' })).toBe(reveal);
    fireEvent.click(listen);
    expect(onListen).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Je sais pas.')).toBeNull();
  });

  it('引擎已經播過這一題（上一題按完的那一下）：直接是聽過的樣子', () => {
    setup({ promptPlayed: true });
    expect(buttons()).toEqual(['▶ 再聽一次', '看答案']);
    expect(primary()).toEqual(['看答案']);
  });

  it('看答案：在同一個點擊裡通知引擎；顯示字、意思、口語的樣子、備註，然後自己按', () => {
    const { onReveal, onAnswer } = setup({ q: question('ph002', { spoken: '完整的寫法是 Je ne sais pas。', note: 'ne 常常不說。' }) });
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(onReveal).toHaveBeenCalledTimes(1);
    const answer = screen.getByText('Je sais pas.');
    expect(answer.getAttribute('lang')).toBe('fr');
    expect(screen.getByText('我不知道。')).toBeTruthy();
    expect(screen.getByText('口語：完整的寫法是 Je ne sais pas。')).toBeTruthy();
    expect(screen.getByText('ne 常常不說。')).toBeTruthy();
    expect(buttons()).toEqual(['✗ 沒聽懂', '✓ 聽懂了']);
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('沒聽也可以直接看答案（這台裝置沒有語音的時候）', () => {
    const { onReveal, onListen } = setup();
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(onListen).not.toHaveBeenCalled();
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Je sais pas.')).toBeTruthy();
  });

  it('自己按聽懂了沒：回報的就是按的那一個', () => {
    const { onAnswer } = setup();
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    fireEvent.click(screen.getByRole('button', { name: '✓ 聽懂了' }));
    expect(onAnswer).toHaveBeenLastCalledWith({ ok: true });
    fireEvent.click(screen.getByRole('button', { name: '✗ 沒聽懂' }));
    expect(onAnswer).toHaveBeenLastCalledWith({ ok: false });
  });

  it('換到下一題：回到還沒聽、答案蓋著的樣子', () => {
    const { rerender } = setup();
    fireEvent.click(screen.getByRole('button', { name: '▶ 聽' }));
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(screen.getByText('Je sais pas.')).toBeTruthy();
    rerender({ q: question('ph003', { say: 'On y va !', text: 'On y va !', zh: '走吧！' }) });
    expect(screen.queryByText('Je sais pas.')).toBeNull();
    expect(screen.queryByText('On y va !')).toBeNull();
    expect(buttons()).toEqual(['▶ 聽', '看答案']);
  });

  it('沒有計時、沒有倒數的東西', () => {
    setup();
    expect(document.querySelector('progress, meter, [role="timer"]')).toBeNull();
  });
});
