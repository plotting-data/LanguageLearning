import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// 站裡的獨立靜態頁（docs/ARCHITECTURE.md 第 19 節）：登記表讀得到哪幾頁、建置結果裡它們在不在該在的地方。
// 測試（scripts/site-pages.test.ts）和建置的最後一步（scripts/check-dist.ts）共用。

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 登記表（src/packs/registry.ts 的 SITE_PAGES）裡每一頁的路徑，相對於站的根。
 * 從原始碼讀：scripts/ 是 node 的型別環境，import 不了登記表（它會把畫面的程式一起帶進來）。
 */
export function registeredSitePages(root: string): string[] {
  const source = readFileSync(join(root, 'src/packs/registry.ts'), 'utf8');
  const block = /export const SITE_PAGES\b[^=]*=\s*\{([\s\S]*?)\n\};/.exec(source)?.[1];
  if (block === undefined) throw new Error('在 src/packs/registry.ts 找不到 SITE_PAGES');
  return [...block.matchAll(/\bpath:\s*['"]([^'"]+)['"]/g)].map((m) => m[1] as string);
}

/**
 * 建置結果（dist/）裡，登記的每一頁有沒有照說好的放進去。回傳問題的清單，沒有問題是空的。
 *
 * 「開過一次之後沒有網路也打得開」靠的是三件事，設定檔的文字看不出來，要看建出來的東西：
 * 1. 那一頁原樣在 dist/ 裡；
 * 2. 它在 Service Worker 的 precache 清單裡（glob 改窄、或設了檔案大小上限，它就會悄悄不見）；
 * 3. 它所在的資料夾在 navigateFallbackDenylist 裡，對不到的網址不會被換成站的 index.html。
 */
export function sitePageDistIssues(root: string, dist: string): string[] {
  const pages = registeredSitePages(root);
  if (pages.length === 0) return [];
  const swFile = join(dist, 'sw.js');
  if (!existsSync(swFile)) return [`${swFile} 不存在：沒有 Service Worker，站內的頁面離線打不開`];
  const sw = readFileSync(swFile, 'utf8');
  const issues: string[] = [];
  for (const page of pages) {
    const built = join(dist, page);
    if (!existsSync(built)) {
      issues.push(`${page}：建置結果裡沒有這個檔`);
      continue;
    }
    if (!readFileSync(built).equals(readFileSync(join(root, 'public', page)))) {
      issues.push(`${page}：建置結果和 public/ 裡的那一份不一樣`);
    }
    // precache 清單的一筆長這樣：{url:"trip/ja/index.html",revision:"…"}
    if (!new RegExp(`url:\\s*["'\`]${escapeRegExp(page)}["'\`]`).test(sw)) {
      issues.push(`${page}：不在 Service Worker 的 precache 清單裡，沒有網路時打不開`);
    }
    // denylist 是 regex 的字面值，斜線前面有反斜線：/^\/trip\//、/^\/LanguageLearning\/trip\//
    const folder = page.split('/')[0] as string;
    if (!new RegExp(`denylist:\\[[^\\]]*\\\\/${escapeRegExp(folder)}\\\\/[^\\]]*\\]`).test(sw)) {
      issues.push(`${folder}/：不在 navigateFallbackDenylist 裡，它底下對不到的網址會被換成站的 index.html`);
    }
  }
  return issues;
}
