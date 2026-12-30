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
  /** 語言包定義、pack.json、週計畫，加上有練習在用的型態。語言首頁和回合只等這些。 */
  load(lang: LangId): Promise<LoadedPack>;
  /**
   * 某個型態的全部項目。沒有練習在用的型態（文法卡、錯誤模式、文章）走這裡，檢視打開時才等。
   * 語言包沒有這個型態就回空的。
   */
  loadItems(lang: LangId, type: string): Promise<readonly ItemBase[]>;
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
  /** 鍵是「語言|型態」。 */
  const extras = new Map<string, Promise<readonly ItemBase[]>>();

  const drillTypes = (def: LangPack): string[] => [...new Set(def.drills.map((d) => d.itemType))];

  const loadFresh = async (lang: LangId): Promise<LoadedPack> => {
    const def = await loadDef(lang);
    // 先只載有 drill 在用的型態；其他的由 loadItems() 載。
    const types = drillTypes(def);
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

  const load = (lang: LangId): Promise<LoadedPack> => {
    let pending = cache.get(lang);
    if (!pending) {
      pending = loadFresh(lang);
      cache.set(lang, pending);
      pending.then(
        // 其他型態在背景先抓一次：Service Worker 就有離線的版本，檢視也不用再等。
        // 背景抓失敗不報錯（loadItems 會把失敗的從快取拿掉），用到時再試。
        (pack) => {
          const loaded = drillTypes(pack.def);
          for (const type of Object.keys(pack.def.files)) {
            if (!loaded.includes(type)) loadItems(lang, type).catch(() => undefined);
          }
        },
        // 失敗的不留在快取裡，下次才會重試。
        () => cache.delete(lang),
      );
    }
    return pending;
  };

  const loadItems = (lang: LangId, type: string): Promise<readonly ItemBase[]> => {
    const key = `${lang}|${type}`;
    let pending = extras.get(key);
    if (!pending) {
      pending = load(lang).then(async (pack) => {
        if (drillTypes(pack.def).includes(type)) return pack.itemsOf(type);
        const file = pack.def.files[type];
        if (file === undefined) return [];
        return asItemArray<ItemBase>(await fetchContent(baseUrl, lang, file, fetchImpl), file);
      });
      extras.set(key, pending);
      pending.catch(() => extras.delete(key));
    }
    return pending;
  };

  return { load, loadItems };
}
