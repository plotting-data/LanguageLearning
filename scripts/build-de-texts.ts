import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { validateDe } from '../src/packs/de/schema';
import { readPackDir } from './lib/content-fs';
import { PRIVATE_LIST, findPrivate, readPrivateList } from './lib/private';
import { buildTexts, keepOtherTexts, listTexts, serializeTexts, type SourceSentence } from './lib/texts-de-core';
import { DE_TEXT_SEEDS } from './seeds/de-texts';

// 德文文章（text）第一批：照組稿表（scripts/seeds/de-texts.ts）從句子庫帶入句子，
// 寫出 content/de/texts.json。只寫這一個檔，不動其他內容。
//
//   npm run texts:de                 第一次產生
//   npm run texts:de -- --list       只印出組稿表上每篇的標題與句子，不寫檔
//   npm run texts:de -- --force      texts.json 已經存在時，重組組稿表上的那幾篇（會蓋掉這幾篇手改的內容）
//
// 產生之後 content/de/texts.json 才是正本；之後加文章直接改 JSON。
// 不在組稿表上的篇（直接寫在 JSON 的原創短文）重跑時原樣留著。

const { values } = parseArgs({
  options: {
    dir: { type: 'string', default: 'content/de' },
    date: { type: 'string' },
    force: { type: 'boolean', default: false },
    list: { type: 'boolean', default: false },
  },
});

function fail(message: string): never {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

const dir = resolve(values.dir);
const target = join(dir, 'texts.json');
const sentencesPath = join(dir, 'sentences.json');
if (!existsSync(sentencesPath)) fail(`找不到 ${join(values.dir, 'sentences.json')}`);

const today = new Date();
const addedOn =
  values.date ?? `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

let built: ReturnType<typeof buildTexts>;
try {
  built = buildTexts({
    seeds: DE_TEXT_SEEDS,
    sentences: JSON.parse(readFileSync(sentencesPath, 'utf8')) as SourceSentence[],
    addedOn,
  });
} catch (error) {
  fail((error as Error).message);
}
const { report } = built;
// 組稿表以外的篇留著。--list 只看組稿表上的。
const texts = values.list || !existsSync(target) ? built.texts : keepOtherTexts(built.texts, JSON.parse(readFileSync(target, 'utf8')) as unknown);
const kept = texts.length - built.texts.length;

if (values.list) {
  console.log(listTexts(texts));
  process.exit(0);
}

const total = Object.values(report.lines).reduce((a, b) => a + b, 0);
console.log(`組出 ${built.texts.length} 篇、${total} 行，用到 ${report.used} 個句子`);
if (kept > 0) console.log(`texts.json 裡另外 ${kept} 篇不在組稿表上，原樣留著`);
if (report.repeated.length > 0) console.log(`用了不只一次的句子：${report.repeated.join(' ')}`);

// 連同其他內容一起驗證：來源句要存在、對話要有兩個說話者。
const pack = readPackDir(dir);
const { issues } = validateDe({ ...pack.files, texts });
const problems = [...pack.issues, ...issues];
if (problems.length > 0) {
  console.error(`\n組出來的內容沒過驗證（${problems.length} 個問題），沒有寫檔：`);
  for (const issue of problems.slice(0, 50)) {
    console.error(`  ${[issue.file, issue.id, issue.path].filter(Boolean).join(' › ')}：${issue.message}`);
  }
  process.exit(1);
}

const body = serializeTexts(texts);

const privateList = readPrivateList(resolve(PRIVATE_LIST));
if (privateList === undefined) {
  console.log(`（沒有 ${PRIVATE_LIST}，略過個資檢查）`);
} else {
  const found = findPrivate(body, privateList);
  if (found.length > 0) fail(`組出來的內容裡有 ${PRIVATE_LIST} 第 ${found.map((s) => privateList.indexOf(s) + 1).join('、')} 項的字串，沒有寫檔。`);
  console.log(`個資檢查通過（清單 ${privateList.length} 項）`);
}

if (existsSync(target) && !values.force) {
  fail(`${join(values.dir, 'texts.json')} 已經存在。它才是正本，確定要重組組稿表上的那幾篇的話加 --force。`);
}

writeFileSync(target, body);
console.log(`\n✓ 寫入 ${join(values.dir, 'texts.json')}`);
