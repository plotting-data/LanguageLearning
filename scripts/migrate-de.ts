import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { validateDe } from '../src/packs/de/schema';
import { describeOverwrite, formatReport, keepPackSettings, migrateDe, serializeDe, type ExcludeRules, type Overrides } from './lib/migrate-de-core';
import { PRIVATE_LIST, findPrivate, readPrivateList } from './lib/private';

// 一次性轉換：import/de（舊德文頁的匯出）→ content/de/*.json。
//
//   npm run migrate:de                  第一次轉
//   npm run migrate:de -- --force       content/de 已有檔案時覆寫
//   npm run migrate:de -- --dry-run     只印報告，不寫檔
//
// 轉完之後 content/de 才是正本；之後加內容直接改 JSON，不要再跑這支。
//
// 轉換時套用兩份手寫的表（scripts/seeds/）：
//   de-exclude.json    不帶過去的項目。content/ 是公開的，課本與老師講義的句子不放進去。
//   de-overrides.json  要改寫的項目：含個資的，以及原本用講義句當例句的。

const { values } = parseArgs({
  options: {
    in: { type: 'string', default: 'import/de' },
    out: { type: 'string', default: 'content/de' },
    overrides: { type: 'string', default: 'scripts/seeds/de-overrides.json' },
    exclude: { type: 'string', default: 'scripts/seeds/de-exclude.json' },
    force: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
});

const inDir = resolve(values.in);
const outDir = resolve(values.out);

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function fail(message: string): never {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

if (!existsSync(join(inDir, 'items.json'))) {
  fail(`找不到 ${join(values.in, 'items.json')}。import/ 不進 git，要先把舊資料放回本機。`);
}

const overridesPath = resolve(values.overrides);
const overrides = existsSync(overridesPath) ? (readJson(overridesPath) as Overrides) : {};

// 排除規則擋的是不該公開的內容，所以找不到檔就停，不當成「沒有規則」。
const excludePath = resolve(values.exclude);
if (!existsSync(excludePath)) {
  fail(`找不到 ${values.exclude}。它列的是不放進公開 content/ 的項目（課本與講義的句子），少了它不能轉。`);
}
const exclude = readJson(excludePath) as ExcludeRules;

let migrated: ReturnType<typeof migrateDe>;
try {
  migrated = migrateDe({
    items: readJson(join(inDir, 'items.json')) as Record<string, unknown>[],
    meta: readJson(join(inDir, 'meta.json')) as Record<string, unknown>,
    overrides,
    exclude,
  });
} catch (error) {
  fail((error as Error).message);
}
const { files, report } = migrated;

console.log(formatReport(report));

// 核心集和可理解度的級距只存在 pack.json，不是從舊資料來的：沿用現有的。
const packPath = join(outDir, 'pack.json');
if (existsSync(packPath)) files.pack = keepPackSettings(files.pack as Record<string, unknown>, readJson(packPath));

// 文章（texts.json）和基礎字表（words.json）不是這支轉出來的。已經有的話一起驗：
// 重轉之後文章指到的句子還要在，文章的新字也還要在上限以內。
const existingOf = (name: string): unknown => {
  const path = join(outDir, `${name}.json`);
  return existsSync(path) ? readJson(path) : [];
};
const { issues } = validateDe({ ...files, texts: existingOf('texts'), words: existingOf('words') });
if (issues.length > 0) {
  console.error(`\n轉出來的內容沒過驗證（${issues.length} 個問題），沒有寫檔：`);
  for (const issue of issues.slice(0, 50)) {
    console.error(`  ${[issue.file, issue.id, issue.path].filter(Boolean).join(' › ')}：${issue.message}`);
  }
  process.exit(1);
}

const texts = serializeDe(files);

// content/ 才是正本。重轉會把這支產生的每個檔整個重寫，所以先說清楚現有的內容哪裡會變。
const existingContent: Record<string, unknown> = {};
for (const name of Object.keys(files)) {
  const path = join(outDir, `${name}.json`);
  if (existsSync(path)) existingContent[name] = readJson(path);
}
const overwrite = describeOverwrite(existingContent, files);
if (overwrite.length > 0) {
  console.log(`\n重轉會改到 ${values.out} 現有的內容。這些地方現在的寫法只存在 content/，寫出去之後就沒了：`);
  for (const line of overwrite) console.log(`  ${line}`);
  console.log('要留著的話，先把它記進 scripts/seeds/de-overrides.json（或轉換的規則），再跑一次。');
} else if (Object.keys(existingContent).length > 0) {
  console.log(`\n重轉的結果和 ${values.out} 現有的內容一樣。`);
}

// 個資檢查：清單上的字串不能出現在要寫出去的內容裡。
const privateList = readPrivateList(resolve(PRIVATE_LIST));
if (privateList === undefined) {
  console.log(`\n（沒有 ${PRIVATE_LIST}，略過個資檢查）`);
} else {
  const hits = Object.entries(texts)
    .map(([name, body]) => ({ name, found: findPrivate(body, privateList) }))
    .filter((h) => h.found.length > 0);
  if (hits.length > 0) {
    console.error(`\n轉出來的內容裡有 ${PRIVATE_LIST} 列的字串，沒有寫檔：`);
    for (const h of hits) {
      console.error(`  ${h.name}：清單第 ${h.found.map((s) => privateList.indexOf(s) + 1).join('、')} 項`);
    }
    console.error(`請在 ${values.overrides} 補上改寫，再跑一次。`);
    process.exit(1);
  }
  console.log(`\n個資檢查通過（清單 ${privateList.length} 項）`);
}

if (values['dry-run']) {
  console.log('\n--dry-run：沒有寫檔。');
  process.exit(0);
}

const existing = existsSync(outDir) ? readdirSync(outDir).filter((n) => n.endsWith('.json')) : [];
if (existing.length > 0 && !values.force) {
  fail(`${values.out} 已經有 ${existing.length} 個檔。content/ 才是正本，確定要用舊資料蓋掉的話加 --force。`);
}

mkdirSync(outDir, { recursive: true });
for (const [name, body] of Object.entries(texts)) writeFileSync(join(outDir, name), body);
console.log(`\n✓ 寫入 ${Object.keys(texts).length} 個檔到 ${values.out}`);
