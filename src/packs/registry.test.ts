import { describe, expect, it } from 'vitest';
import { LANGS, SITE_PAGES, sitePageOf, type SitePage } from './registry';

// 站裡的獨立靜態頁的登記表（docs/ARCHITECTURE.md 第 19 節）。
// 這裡看登記表本身；登記的檔在不在 public/ 裡、那一頁守不守規矩，在 scripts/site-pages.test.ts。
// 一個語言可以同時有語言包和站內的頁面（日文語言包做好之後，行前八天還留著）：
// 那時候首頁走語言包，先後在 app/services/today.test.ts。

const pages = Object.entries(SITE_PAGES).filter((entry): entry is [string, SitePage] => entry[1] !== undefined);

describe('站內的獨立頁面（SITE_PAGES）', () => {
  it('登記的都是首頁列得出來的語言', () => {
    const known: string[] = LANGS.map((l) => l.id);
    for (const [lang] of pages) expect(known, lang).toContain(lang);
  });

  it('路徑相對於站的根，寫到檔名：不帶斜線開頭、不是網址、不往上跳', () => {
    for (const [lang, page] of pages) {
      expect(page.path, lang).toMatch(/^(?:[a-z0-9-]+\/)+index\.html$/);
      expect(page.label.trim(), lang).not.toBe('');
    }
  });

  it('現在只有日文的「行前八天」；沒有登記的語言查不到', () => {
    expect(pages.map(([lang]) => lang)).toEqual(['ja']);
    expect(sitePageOf('ja')).toEqual({ path: 'trip/ja/index.html', label: '行前八天' });
    expect(sitePageOf('en')).toBeUndefined();
    expect(sitePageOf('de')).toBeUndefined();
  });
});
