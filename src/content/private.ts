import type { ItemBase } from '../core/types';
import type { PrivatePack } from './schema/private';
import type { PackMeta } from './schema/shared';

// 不公開的那一包怎麼和公開的內容合在一起。全是純函式，沒有 zod。
// 那一包的形狀在 schema/private.ts；這裡只拿它的型別。
//
// 兩邊的編號分開，才不會撞在一起：公開的內容部署時看不到不公開的那一包，
// 所以各用各的範圍，兩邊的檢查都會擋（scripts/lib/content-fs.ts、各語言的 schema）。

/** 可以不公開的型態。 */
export const PRIVATE_TYPES = ['sentence', 'text', 'word'] as const;
export type PrivateType = (typeof PRIVATE_TYPES)[number];

/** 不公開項目的 id 前綴：公開的前綴前面加 p。舊的那一批另外由各語言列出來。 */
export const PRIVATE_ID_PREFIX: Record<PrivateType, string> = { sentence: 'ps', text: 'ptx', word: 'pwd' };

/** 不公開內容的 order 從這裡開始；公開的要比它小。 */
export const PRIVATE_ORDER_START = 10000;

/** id 用的是不是不公開的前綴（ps、ptx、pwd 加數字）。文章的話，就是每週放上去的課堂對話。 */
export function hasPrivatePrefix(id: string): boolean {
  return Object.values(PRIVATE_ID_PREFIX).some((prefix) => new RegExp(`^${prefix}\\d+$`).test(id));
}

/** 這一包裡某個型態的項目。沒有這一包、或它沒有這個型態，就是空的。 */
export function privateItems(pack: PrivatePack | undefined, type: string): readonly ItemBase[] {
  if (!pack || !(PRIVATE_TYPES as readonly string[]).includes(type)) return [];
  return (pack.items[type as PrivateType] ?? []) as readonly ItemBase[];
}

/**
 * 公開的加上不公開的。同一個 id 兩邊都有（檢查會擋，不該發生）就用公開的那一筆：
 * 公開的內容不會被不公開的弄壞。
 */
export function mergeItems<T extends { id: string }>(pub: readonly T[], priv: readonly T[]): readonly T[] {
  if (priv.length === 0) return pub;
  const taken = new Set(pub.map((item) => item.id));
  const extra: T[] = [];
  for (const item of priv) {
    if (taken.has(item.id)) continue;
    taken.add(item.id);
    extra.push(item);
  }
  return extra.length === 0 ? pub : [...pub, ...extra];
}

/**
 * 核心集：不公開那一包的名單在前（課堂正在教的先進來），公開的在後。
 * 公開的名單一題都不會少：不公開的只用剩下的位置，放不下的不放。
 * 公開的已經列了的題留在原本的位置。公開的沒有核心集就不加。
 */
export function mergeCore(pub: PackMeta['core'], priv: readonly string[] | undefined): PackMeta['core'] {
  if (!pub || !priv || priv.length === 0) return pub;
  const own = new Set(pub.ids);
  const room = Math.max(0, pub.limit - pub.ids.length);
  const extra = [...new Set(priv)].filter((id) => !own.has(id)).slice(0, room);
  return extra.length === 0 ? pub : { ...pub, ids: [...extra, ...pub.ids] };
}

/** 這一包有幾句、幾篇、幾個字。設定頁用。 */
export function countPrivate(pack: PrivatePack): Record<PrivateType, number> {
  return {
    sentence: pack.items.sentence?.length ?? 0,
    text: pack.items.text?.length ?? 0,
    word: pack.items.word?.length ?? 0,
  };
}
