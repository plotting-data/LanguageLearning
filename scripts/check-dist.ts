import { resolve } from 'node:path';
import { registeredSitePages, sitePageDistIssues } from './lib/site-pages';

// npm run check:dist（npm run build 的最後一步）
// 站裡的獨立靜態頁（docs/ARCHITECTURE.md 第 19 節）有沒有真的進到建置結果和離線快取裡。
// 少了任何一樣就失敗，部署不會出去：那一頁是出門在外、沒有網路時要用的。

const root = process.cwd();
const dist = resolve(process.argv[2] ?? 'dist');

const issues = sitePageDistIssues(root, dist);
for (const issue of issues) console.error(`✗ ${issue}`);
if (issues.length > 0) process.exit(1);

const pages = registeredSitePages(root);
console.log(pages.length === 0 ? '✓ 沒有登記站內的獨立頁面' : `✓ 站內的獨立頁面在建置結果和離線快取裡：${pages.join('、')}`);
