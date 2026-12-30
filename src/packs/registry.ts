import type { LangId } from '../core/types';
import type { LangPack } from './types';

// 語言包的登記表。每個語言的程式是分開載入的：還沒打開的語言不佔首頁的載入量。
// Phase 2 加西文、Phase 3 加英文與日文時，在這裡多登記一筆。

const LOADERS: Partial<Record<LangId, () => Promise<{ default: LangPack }>>> = {
  de: () => import('./de/index'),
};

/** 已經有語言包的語言，照這個順序顯示。 */
export const AVAILABLE_LANGS: readonly { id: LangId; name: string }[] = [{ id: 'de', name: '德文' }];

/**
 * 首頁和週表上的四個語言，照這個順序顯示。
 * 還沒有語言包的語言也在：它們照樣進週表，按下去開舊頁面（網址存在使用者的設定裡）。
 * 語言包做好、在上面登記之後，首頁那一列就自動變成和德文一樣。
 */
export const LANGS: readonly { id: LangId; name: string }[] = [
  { id: 'de', name: '德文' },
  { id: 'en', name: '英文' },
  { id: 'ja', name: '日文' },
  { id: 'es', name: '西文' },
];

export function langName(lang: LangId): string {
  return LANGS.find((l) => l.id === lang)?.name ?? lang;
}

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
