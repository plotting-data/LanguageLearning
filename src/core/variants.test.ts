import { describe, expect, it } from 'vitest';
import { seededRng } from './rng';
import { pickVariant, variantIndex, variantKey } from './variants';

const rng = () => seededRng(7);

describe('同一個項目這一次出哪一種', () => {
  it('鍵和第幾種互相轉得回來', () => {
    expect(variantKey(0)).toBe('u1');
    expect(variantKey(2)).toBe('u3');
    expect(variantIndex('u1')).toBe(0);
    expect(variantIndex('u3')).toBe(2);
    expect(variantIndex(undefined)).toBe(-1);
    expect(variantIndex('ich')).toBe(-1);
  });

  it('只有一種就是它', () => {
    expect(pickVariant(1, undefined, rng())).toBe(0);
    expect(pickVariant(1, { u1: { at: '2026-11-02', ok: false } }, rng())).toBe(0);
  });

  it('還沒出過的照內容的順序：先第一種', () => {
    expect(pickVariant(3, undefined, rng())).toBe(0);
    expect(pickVariant(3, { u1: { at: '2026-11-02', ok: true } }, rng())).toBe(1);
    expect(pickVariant(3, { u1: { at: '2026-11-02', ok: true }, u2: { at: '2026-11-09', ok: true } }, rng())).toBe(2);
  });

  it('上次沒說出來的那一種先出，排在還沒出過的前面', () => {
    expect(pickVariant(3, { u1: { at: '2026-11-02', ok: false } }, rng())).toBe(0);
    expect(pickVariant(3, { u1: { at: '2026-11-02', ok: true }, u2: { at: '2026-11-09', ok: false } }, rng())).toBe(1);
  });

  it('好幾種都沒說出來：出最久沒出的', () => {
    const variants = { u1: { at: '2026-11-09', ok: false }, u2: { at: '2026-11-02', ok: false }, u3: { at: '2026-11-06', ok: true } };
    expect(pickVariant(3, variants, rng())).toBe(1);
  });

  it('都出過、也都對：出最久沒出的', () => {
    const variants = { u1: { at: '2026-11-09', ok: true }, u2: { at: '2026-11-16', ok: true }, u3: { at: '2026-11-02', ok: true } };
    expect(pickVariant(3, variants, rng())).toBe(2);
  });

  it('一樣久的用注入的亂數挑：同一個種子結果一樣，而且挑到的都在一樣久的那幾種裡', () => {
    const variants = { u1: { at: '2026-11-02', ok: true }, u2: { at: '2026-11-02', ok: true }, u3: { at: '2026-11-10', ok: true } };
    const picks = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const a = pickVariant(3, variants, seededRng(seed));
      expect(pickVariant(3, variants, seededRng(seed))).toBe(a);
      picks.add(a);
    }
    expect([...picks].sort()).toEqual([0, 1]);
  });

  it('紀錄裡有內容已經沒有的那一種（場合被拿掉了）：不理它', () => {
    expect(pickVariant(2, { u1: { at: '2026-11-02', ok: true }, u5: { at: '2026-10-05', ok: false } }, rng())).toBe(1);
  });
});
