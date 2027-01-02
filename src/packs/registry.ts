import type { LangId } from '../core/types';
import type { LangPack } from './types';

// 語言包的登記表。每個語言的程式是分開載入的：還沒打開的語言不佔首頁的載入量。
// 之後加英文、日文時，在這裡多登記一筆。

const LOADERS: Partial<Record<LangId, () => Promise<{ default: LangPack }>>> = {
  de: () => import('./de/index'),
  fr: () => import('./fr/index'),
  en: () => import('./en/index'),
};

/**
 * 已經有語言包的語言，照這個順序顯示。
 * cloud：這個語言有不公開的教材（登入後從雲端抓的那一包）。沒標的語言，站不會替它去問雲端。
 */
export const AVAILABLE_LANGS: readonly { id: LangId; name: string; cloud?: true }[] = [
  { id: 'de', name: '德文', cloud: true },
  { id: 'fr', name: '法文' },
  // 英文現在全部是公開的內容；比較私人的那一包之後才接（docs/ARCHITECTURE.md 23.8），到時候在這裡標 cloud。
  { id: 'en', name: '英文' },
];

/** 要去問雲端的語言。 */
export const CLOUD_LANGS: readonly LangId[] = AVAILABLE_LANGS.filter((l) => l.cloud === true).map((l) => l.id);

/**
 * 站上的五個語言，照這個順序顯示：有語言包的在前。
 * 還沒有語言包的語言也在：它們照樣進週表，按下去開舊頁面（網址存在使用者的設定裡）。
 * 語言包做好、在上面登記之後，首頁那一列就自動變成和德文一樣。
 * 首頁的語言那一排永遠是這五個、這個順序。
 */
export const LANGS: readonly { id: LangId; name: string }[] = [
  { id: 'de', name: '德文' },
  { id: 'fr', name: '法文' },
  { id: 'en', name: '英文' },
  { id: 'ja', name: '日文' },
  { id: 'es', name: '西文' },
];

/** 站裡的一頁獨立靜態頁：放在 public/ 底下，不是語言包，也不經過 src/ 的程式。 */
export interface SitePage {
  /** 相對於站的根（BASE_URL）的路徑，寫到檔名。 */
  path: string;
  /** 首頁上怎麼叫它：按鈕是「開＿＿」，那一列的標籤也是它。 */
  label: string;
}

/**
 * 站裡有一頁獨立靜態頁的語言（docs/ARCHITECTURE.md 第 19 節）。
 * 還沒有語言包的時候，首頁今天那顆按鈕和「這週」那一列在同一個視窗開它，優先於使用者貼的舊頁面網址。
 *
 * 日文：出發前練的「雪場行前八天」。日文語言包登記之後，首頁那天的按鈕走語言包
 * （services/today.ts 的先後本來就是語言包在前）；這一頁改從日文首頁進，除非使用者同意收掉。
 * 這一筆和 public/trip/ja/ 要嘛都在、要嘛都不在：只留一邊，scripts/site-pages.test.ts 會失敗。
 */
export const SITE_PAGES: Readonly<Partial<Record<LangId, SitePage>>> = {
  ja: { path: 'trip/ja/index.html', label: '行前八天' },
};

export function sitePageOf(lang: LangId): SitePage | undefined {
  return SITE_PAGES[lang];
}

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
