import { resolve } from 'node:path';
import { PRIVATE_LIST, gitCandidateFiles, readPrivateList, scanFiles, scanPrivate } from './lib/private';

// npm run check:private -- dist
// 檢查兩個地方沒有個資清單上的字串：
//   1. 所有會進 git 的檔案（已追蹤的，加上沒被 .gitignore 擋掉的新檔）
//   2. 參數指定的資料夾（建置時是 dist，因為它會發佈到 Pages）
// 清單只在本機（import/ 不進 git）；沒有清單就略過，所以 CI 上不會跑。

const targets = process.argv.slice(2);

const list = readPrivateList(resolve(PRIVATE_LIST));
if (list === undefined) {
  console.log(`（沒有 ${PRIVATE_LIST}，略過個資檢查）`);
  process.exit(0);
}

const candidates = gitCandidateFiles(process.cwd());
const hits = [...scanFiles(candidates, list), ...targets.flatMap((t) => scanPrivate(resolve(t), list))];

for (const hit of hits) {
  console.error(`✗ ${hit.file}：出現 ${PRIVATE_LIST} 第 ${hit.entries.join('、')} 項的字串`);
}
if (hits.length > 0) process.exit(1);

const where = [`會進 git 的 ${candidates.length} 個檔`, ...targets].join('、');
console.log(`✓ 個資檢查：${where}（清單 ${list.length} 項）`);
