import type { LangId } from '../core/types';
import type { LangPack } from './types';

// 語言包的登記表。每個語言的程式是分開載入的：還沒打開的語言不佔首頁的載入量。
// 之後加英文、日文時，在這裡多登記一筆。

const LOADERS: Partial<Record<LangId, () => Promise<{ default: LangPack }>>> = {
  de: () => import('./de/index'),
  fr: () => import('./fr/index'),
};

/**
 * 已經有語言包的語言，照這個順序顯示。
 * cloud：這個語言有不公開的教材（登入後從雲端抓的那一包）。沒標的語言，站不會替它去問雲端。
 */
export const AVAILABLE_LANGS: readonly { id: LangId; name: string; cloud?: true }[] = [
  { id: 'de', name: '德文', cloud: true },
  { id: 'fr', name: '法文' },
];

/** 要去問雲端的語言。 */
export const CLOUD_LANGS: readonly LangId[] = AVAILABLE_LANGS.filter((l) => l.cloud === true).map((l) => l.id);

/**
 * 站上的五個語言，照這個順序顯示：有語言包的在前。
 * 還沒有語言包的語言也在：它們照樣進週表，按下去開舊頁面（網址存在使用者的設定裡）。
 * 語言包做好、在上面登記之後，首頁那一列就自動變成和德文一樣。
 * 首頁只列週表上排到的那幾個，其他的收起來（src/core/schedule.ts 的 scheduledLangs）。
 */
export const LANGS: readonly { id: LangId; name: string }[] = [
  { id: 'de', name: '德文' },
  { id: 'fr', name: '法文' },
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
