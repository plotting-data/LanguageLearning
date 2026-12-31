import { asItemArray, checkPackMeta, fetchContent, type FetchLike } from '../../content/load';
import { mergeCore, mergeItems, privateItems } from '../../content/private';
import type { PrivatePack } from '../../content/schema/private';
import type { PackMeta, Plan } from '../../content/schema/shared';
import type { ItemBase, LangId } from '../../core/types';
import { loadLangPack } from '../../packs/registry';
import type { LangPack } from '../../packs/types';

// 把一個語言的程式（語言包定義）和內容（JSON）載進來，合成畫面用的樣子。
//
// 內容有兩個來源：
// - 公開的 content/<lang>/*.json，從站自己的網址抓（Service Worker 會留離線的版本）。
// - 不公開的那一包：登入之後在背景從雲端抓下來、存在這台裝置上的那一份（services/cloud.ts）。
//   這裡只讀裝置上的那一份，不問雲端，所以雲端慢或連不上都不會讓載入變慢。
// 兩邊合起來之後，句子、文章、字走同一條路、同一組畫面（docs/ARCHITECTURE.md 第 18 節）。

export interface LoadedPack {
  def: LangPack;
  /** pack.json。核心集已經把不公開那一包的名單合進來。 */
  meta: PackMeta;
  plan: Plan | undefined;
  /** 某個型態的全部項目（還沒載入的型態是空的）。 */
  itemsOf(type: string): readonly ItemBase[];
  byId: ReadonlyMap<string, ItemBase>;
  /** 課堂的對話，新的在前（第一個是這週的）：今天的路要開新的一篇時，先開這裡還沒開過的。沒有就是空的。 */
  lead: readonly string[];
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

/** 這台裝置上的不公開那一包。stamp 變了才表示內容換過。 */
export interface PrivateSource {
  stored(lang: LangId): Promise<{ stamp: string; pack: PrivatePack } | undefined>;
}

export function buildLoadedPack(
  def: LangPack,
  meta: PackMeta,
  plan: Plan | undefined,
  itemsByType: ReadonlyMap<string, readonly ItemBase[]>,
  lead: readonly string[] = [],
): LoadedPack {
  const byId = new Map<string, ItemBase>();
  for (const list of itemsByType.values()) for (const item of list) byId.set(item.id, item);
  return { def, meta, plan, byId, lead, itemsOf: (type) => itemsByType.get(type) ?? [] };
}

/** 公開的那一份：抓一次就留著。 */
interface PublicPack {
  def: LangPack;
  meta: PackMeta;
  plan: Plan | undefined;
  items: ReadonlyMap<string, readonly ItemBase[]>;
}

/** 合好的樣子。公開的那一份和不公開的記號都沒變，就一直用同一個，畫面拿到的物件才不會每次都換。 */
interface Merged {
  pub: PublicPack;
  stamp: string | undefined;
  priv: PrivatePack | undefined;
  pack: LoadedPack;
  /** 沒有練習在用的型態：合過的留著。 */
  extras: Map<string, readonly ItemBase[]>;
}

export function createContentService(
  baseUrl: string,
  fetchImpl: FetchLike,
  loadDef: (lang: LangId) => Promise<LangPack> = loadLangPack,
  privateSource?: PrivateSource,
): ContentService {
  const publicCache = new Map<LangId, Promise<PublicPack>>();
  /** 鍵是「語言|型態」。 */
  const publicExtras = new Map<string, Promise<readonly ItemBase[]>>();
  const mergedCache = new Map<LangId, Merged>();

  const drillTypes = (def: LangPack): string[] => [...new Set(def.drills.map((d) => d.itemType))];

  const fetchPublic = async (lang: LangId): Promise<PublicPack> => {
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
    return { def, meta, plan: planRaw as Plan | undefined, items };
  };

  const loadPublic = (lang: LangId): Promise<PublicPack> => {
    let pending = publicCache.get(lang);
    if (!pending) {
      pending = fetchPublic(lang);
      publicCache.set(lang, pending);
      pending.then(
        // 其他型態在背景先抓一次：Service Worker 就有離線的版本，檢視也不用再等。
        // 背景抓失敗不報錯（失敗的會從快取拿掉），用到時再試。
        (pub) => {
          const loaded = drillTypes(pub.def);
          for (const type of Object.keys(pub.def.files)) {
            if (!loaded.includes(type)) loadPublicExtra(lang, type, pub).catch(() => undefined);
          }
        },
        // 失敗的不留在快取裡，下次才會重試。
        () => publicCache.delete(lang),
      );
    }
    return pending;
  };

  const loadPublicExtra = (lang: LangId, type: string, pub: PublicPack): Promise<readonly ItemBase[]> => {
    const key = `${lang}|${type}`;
    let pending = publicExtras.get(key);
    if (!pending) {
      const file = pub.def.files[type];
      pending = file === undefined ? Promise.resolve([]) : fetchContent(baseUrl, lang, file, fetchImpl).then((raw) => asItemArray<ItemBase>(raw, file));
      publicExtras.set(key, pending);
      pending.catch(() => publicExtras.delete(key));
    }
    return pending;
  };

  /**
   * 公開的那一份加上這台裝置上的不公開那一包。
   * 每次都讀一次裝置上的那一份（只是讀儲存，很快），記號沒變就回同一個合好的物件。
   */
  const merge = async (lang: LangId): Promise<Merged> => {
    const pub = await loadPublic(lang);
    // 讀不到（儲存出錯）就當作沒有：公開的內容照樣要能用。
    const stored = privateSource ? await privateSource.stored(lang).catch(() => undefined) : undefined;
    const have = mergedCache.get(lang);
    if (have && have.pub === pub && have.stamp === stored?.stamp) return have;

    const priv = stored?.pack;
    const items = new Map<string, readonly ItemBase[]>();
    for (const [type, list] of pub.items) items.set(type, mergeItems(list, privateItems(priv, type)));
    const meta = priv ? { ...pub.meta, core: mergeCore(pub.meta.core, priv.core) } : pub.meta;
    const merged: Merged = {
      pub,
      stamp: stored?.stamp,
      priv,
      pack: buildLoadedPack(pub.def, meta, pub.plan, items, priv?.week ?? []),
      extras: new Map(),
    };
    mergedCache.set(lang, merged);
    return merged;
  };

  const load = async (lang: LangId): Promise<LoadedPack> => (await merge(lang)).pack;

  const loadItems = async (lang: LangId, type: string): Promise<readonly ItemBase[]> => {
    const merged = await merge(lang);
    if (drillTypes(merged.pub.def).includes(type)) return merged.pack.itemsOf(type);
    const pubItems = await loadPublicExtra(lang, type, merged.pub);
    const done = merged.extras.get(type);
    if (done) return done;
    const list = mergeItems(pubItems, privateItems(merged.priv, type));
    merged.extras.set(type, list);
    return list;
  };

  return { load, loadItems };
}
