import { describe, expect, it } from 'vitest';
import { dayPath } from './daily';

const ids = (path: ReturnType<typeof dayPath>) => path.steps.map((s) => `${s.id}:${s.done ? '✓' : '·'}`).join(' ');

describe('今天的路：三步各做完了沒', () => {
  it('還沒開始：三步，下一步是複習', () => {
    const path = dayPath({ flex: false, reviewedToday: false, reviewCount: 10, text: { done: false, said: false } });
    expect(ids(path)).toBe('review:· text:· say:·');
    expect(path).toMatchObject({ next: 'review', counted: false, allDone: false });
  });

  it('只做第一步也算一天；下一步是聽讀', () => {
    const path = dayPath({ flex: false, reviewedToday: true, reviewCount: 0, text: { done: false, said: false } });
    expect(ids(path)).toBe('review:✓ text:· say:·');
    expect(path).toMatchObject({ next: 'text', counted: true, allDone: false });
  });

  it('聽讀完了：下一步是說一句', () => {
    const path = dayPath({ flex: false, reviewedToday: true, reviewCount: 3, text: { done: true, said: false } });
    expect(ids(path)).toBe('review:✓ text:✓ say:·');
    expect(path.next).toBe('say');
  });

  it('三步都做完', () => {
    const path = dayPath({ flex: false, reviewedToday: true, reviewCount: 0, text: { done: true, said: true } });
    expect(ids(path)).toBe('review:✓ text:✓ say:✓');
    expect(path).toMatchObject({ next: undefined, counted: true, allDone: true });
  });

  it('今天沒有題可出：第一步直接算做完', () => {
    const path = dayPath({ flex: false, reviewedToday: false, reviewCount: 0, text: { done: false, said: false } });
    expect(ids(path)).toBe('review:✓ text:· say:·');
    expect(path).toMatchObject({ next: 'text', counted: true });
  });

  it('今天做過一輪之後又有題可出（例如明天到期的還沒到）：第一步還是做完', () => {
    const path = dayPath({ flex: false, reviewedToday: true, reviewCount: 4, text: { done: false, said: false } });
    expect(path.steps[0]).toEqual({ id: 'review', done: true });
  });

  it('彈性日只有第一步', () => {
    const before = dayPath({ flex: true, reviewedToday: false, reviewCount: 10, text: { done: false, said: false } });
    expect(ids(before)).toBe('review:·');
    const after = dayPath({ flex: true, reviewedToday: true, reviewCount: 0, text: { done: false, said: false } });
    expect(ids(after)).toBe('review:✓');
    expect(after).toMatchObject({ next: undefined, allDone: true, counted: true });
  });

  it('這個語言沒有文章：只有第一步', () => {
    const path = dayPath({ flex: false, reviewedToday: true, reviewCount: 0 });
    expect(ids(path)).toBe('review:✓');
    expect(path.allDone).toBe(true);
  });

  it('說了但紀錄上那一篇還沒做完：不算說了', () => {
    const path = dayPath({ flex: false, reviewedToday: true, reviewCount: 0, text: { done: false, said: true } });
    expect(ids(path)).toBe('review:✓ text:· say:·');
  });
});
