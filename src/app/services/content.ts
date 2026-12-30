import { asItemArray, checkPackMeta, fetchContent, type FetchLike } from '../../content/load';
import type { PackMeta, Plan } from '../../content/schema/shared';
import type { ItemBase, LangId } from '../../core/types';
import { loadLangPack } from '../../packs/registry';
import type { LangPack } from '../../packs/types';

// 把一個語言的程式（語言包定義）和內容（JSON）載進來，合成畫面用的樣子。

export interface LoadedPack {
  def: LangPack;
  /** pack.json */
  meta: PackMeta;
  plan: Plan | undefined;
  /** 某個型態的全部項目（還沒載入的型態是空的）。 */
  itemsOf(type: string): readonly ItemBase[];
  byId: ReadonlyMap<string, ItemBase>;
}

export interface ContentService {
  load(lang: LangId): Promise<LoadedPack>;
}

export function buildLoadedPack(
  def: LangPack,
  meta: PackMeta,
  plan: Plan | undefined,
  itemsByType: ReadonlyMap<string, readonly ItemBase[]>,
): LoadedPack {
  const byId = new Map<string, ItemBase>();
  for (const list of itemsByType.values()) for (const item of list) byId.set(item.id, item);
  return { def, meta, plan, byId, itemsOf: (type) => itemsByType.get(type) ?? [] };
}

export function createContentService(
  baseUrl: string,
  fetchImpl: FetchLike,
  loadDef: (lang: LangId) => Promise<LangPack> = loadLangPack,
): ContentService {
  const cache = new Map<LangId, Promise<LoadedPack>>();

  const loadFresh = async (lang: LangId): Promise<LoadedPack> => {
    const def = await loadDef(lang);
    // 只載有 drill 在用的型態；其他型態等對應的檢視做出來再載（1B）。
    const types = [...new Set(def.drills.map((d) => d.itemType))];
    const [metaRaw, planRaw, ...lists] = await Promise.all([
      fetchContent(baseUrl, lang, 'pack', fetchImpl),
      def.planFile ? fetchContent(baseUrl, lang, def.planFile, fetchImpl) : Promise.resolve(undefined),
      ...types.map((type) => fetchContent(baseUrl, lang, def.files[type] ?? type, fetchImpl)),
    ]);
    const meta = checkPackMeta(metaRaw, lang);
    const items = new Map<string, readonly ItemBase[]>();
    types.forEach((type, i) => items.set(type, asItemArray<ItemBase>(lists[i], def.files[type] ?? type)));
    return buildLoadedPack(def, meta, planRaw as Plan | undefined, items);
  };

  return {
    load(lang) {
      let pending = cache.get(lang);
      if (!pending) {
        pending = loadFresh(lang);
        cache.set(lang, pending);
        // 失敗的不留在快取裡，下次才會重試。
        pending.catch(() => cache.delete(lang));
      }
      return pending;
    },
  };
}
