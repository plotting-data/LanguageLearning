import type { LangId } from '../core/types';
import type { LangPack } from './types';

// 語言包的登記表。每個語言的程式是分開載入的：還沒打開的語言不佔首頁的載入量。
// Phase 2 加西文、Phase 3 加英文與日文時，在這裡多登記一筆。

const LOADERS: Partial<Record<LangId, () => Promise<{ default: LangPack }>>> = {
  de: () => import('./de/index'),
};

/** 已經有語言包的語言，照這個順序顯示。 */
export const AVAILABLE_LANGS: readonly { id: LangId; name: string }[] = [{ id: 'de', name: '德文' }];

export function hasLangPack(lang: string): lang is LangId {
  return lang in LOADERS;
}

const cache = new Map<LangId, Promise<LangPack>>();

export function loadLangPack(lang: LangId): Promise<LangPack> {
  let pending = cache.get(lang);
  if (!pending) {
    const loader = LOADERS[lang];
    if (!loader) return Promise.reject(new Error(`還沒有 ${lang} 的語言包`));
    pending = loader().then((m) => m.default);
    cache.set(lang, pending);
  }
  return pending;
}
