import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { parseExportText } from '../src/storage/export-schema';
import { readPackDir } from './lib/content-fs';
import { convertDeProgress, formatProgressReport } from './lib/progress-de-core';

// 舊德文頁的進度 → 這個站的匯入檔。
//
//   npm run migrate:de:progress
//
// 讀 import/de/progress.json，寫 out/de-progress.import.json。兩個資料夾都不進 git。
// 產生的檔用站內「設定 → 匯入… → 合併」接回來。重複匯入不會多出資料。

const { values } = parseArgs({
  options: {
    in: { type: 'string', default: 'import/de/progress.json' },
    out: { type: 'string', default: 'out/de-progress.import.json' },
    content: { type: 'string', default: 'content/de' },
  },
});

function fail(message: string): never {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

const inPath = resolve(values.in);
if (!existsSync(inPath)) fail(`找不到 ${values.in}。import/ 不進 git，要先把舊資料放回本機。`);

// content/de 裡有的 id：標記對不到題目的就不帶（會印出提醒）。
const knownIds = new Set<string>();
const pack = readPackDir(resolve(values.content));
for (const value of Object.values(pack.files)) {
  if (!Array.isArray(value)) continue;
  for (const item of value) {
    const id = (item as { id?: unknown } | null)?.id;
    if (typeof id === 'string') knownIds.add(id);
  }
}

let converted: ReturnType<typeof convertDeProgress>;
try {
  converted = convertDeProgress(JSON.parse(readFileSync(inPath, 'utf8')), { knownIds });
} catch (error) {
  fail((error as Error).message);
}
const { file, report } = converted;
console.log(formatProgressReport(report));

// 寫出去之前，先用站裡匯入時的同一套檢查驗一次。
const text = `${JSON.stringify(file, null, 1)}\n`;
const parsed = parseExportText(text);
if (!parsed.ok) fail(`轉出來的檔過不了匯入的檢查：${parsed.message}`);

const outPath = resolve(values.out);
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, text);
console.log(`\n✓ 寫入 ${values.out}（${parsed.file.data.itemStates.length} 題的狀態、${parsed.file.data.rounds.length} 筆回合）`);
console.log('  到手機上：設定 → 匯入… → 選這個檔 → 合併。');
