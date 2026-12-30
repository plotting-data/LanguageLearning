import { resolve } from 'node:path';
import { countIssues, formatIssue, validateContentDir } from './lib/content-fs';
import { PRIVATE_LIST, readPrivateList, scanPrivate } from './lib/private';

// npm run validate:content
// 驗證 content/**/*.json：每個檔過 zod schema，再做跨檔檢查。
// 本機有個資清單時，順便檢查 content/ 裡沒有那些字串。

const root = resolve(process.argv[2] ?? 'content');
const results = validateContentDir(root);
const total = countIssues(results);

for (const { lang, issues } of results) {
  if (issues.length === 0) {
    console.log(`✓ content/${lang}`);
    continue;
  }
  console.error(`✗ content/${lang}：${issues.length} 個問題`);
  for (const issue of issues) console.error(`  ${formatIssue(lang, issue)}`);
}

let privateHits = 0;
const list = readPrivateList(resolve(PRIVATE_LIST));
if (list !== undefined) {
  const hits = scanPrivate(root, list);
  privateHits = hits.length;
  for (const hit of hits) {
    console.error(`✗ ${hit.file}：出現 ${PRIVATE_LIST} 第 ${hit.entries.join('、')} 項的字串`);
  }
  if (hits.length === 0) console.log(`✓ 個資檢查（清單 ${list.length} 項）`);
}

if (total > 0 || privateHits > 0) process.exit(1);
