import { pick, type Rng } from './rng';
import type { ItemState } from './types';

// 同一個項目有好幾種出法時，這一次出哪一種。純函式。
// 「說出口」的一個說法配幾個場合，複習的單位是說法，一題只出一個場合（Question.variant）。
// 德文動詞挑人稱（packs/de/drills/verb.logic.ts）是同一個想法；那一支沒有動，這裡另外寫一份。

/** 第幾種出法的鍵：第 1 種是 u1。內容裡的順序定了就不要改，只能往後加。 */
export function variantKey(index: number): string {
  return `u${index + 1}`;
}

/** 鍵 → 第幾種（從 0 算）。看不懂的回 -1。 */
export function variantIndex(key: string | undefined): number {
  const match = /^u(\d+)$/.exec(key ?? '');
  return match ? Number(match[1]) - 1 : -1;
}

/**
 * 這一次出第幾種（從 0 算）。count 是這個項目有幾種出法。
 * 1. 上次沒答對的先出（有好幾個就出最久沒出的）。
 * 2. 再來是還沒出過的，照內容寫的順序：第一種通常是對話裡的那個場合，之後才換到別的場合。
 * 3. 都出過、也都對，就出最久沒出的。
 * 一樣久的用注入的亂數挑。
 */
export function pickVariant(count: number, variants: ItemState['variants'], rng: Rng): number {
  if (count <= 1) return 0;
  const seen = variants ?? {};
  const all = Array.from({ length: count }, (_, i) => i);
  const at = (i: number): string => seen[variantKey(i)]?.at ?? '';
  const oldest = (list: readonly number[]): number => {
    const first = list.map(at).sort()[0] ?? '';
    return pick(
      list.filter((i) => at(i) === first),
      rng,
    ) as number;
  };

  const wrong = all.filter((i) => seen[variantKey(i)]?.ok === false);
  if (wrong.length > 0) return oldest(wrong);
  const fresh = all.find((i) => seen[variantKey(i)] === undefined);
  if (fresh !== undefined) return fresh;
  return oldest(all);
}
