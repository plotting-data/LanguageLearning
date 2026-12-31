import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { LANG_IDS, type LangId } from '../src/core/types';
import { PRIVATE_VALIDATORS } from '../src/packs/schema';
import { readPackDir } from './lib/content-fs';
import { PRIVATE_LIST, findPrivate, readPrivateList } from './lib/private';
import { comparePacks, describePack, formatPrivateIssue, namedSpeakers, packFromRemoved, serializePrivatePack, summarizeWarnings } from './lib/private-pack-core';

// 不公開的那一包（登入後從雲端抓的教材；docs/ARCHITECTURE.md 第 18 節、docs/CONTENT.md）。
//
//   npm run private:check -- <那一包的檔>
//     放上雲端之前跑：和公開的 content/ 合起來，跑和公開內容同一套檢查。
//     那個檔在 git 裡的話，再和上一次 commit 的那一版比，提醒有沒有東西不見了。
//
//   npm run private:init:de -- --from <備份檔> --to <輸出檔> [--date YYYY-MM-DD]
//     一次性的：把 2026-12-30 從公開內容拿掉的那一批（本機的備份）轉成那一包。
//
// 那一包不放在這個 repo 裡，路徑都由參數給。這支腳本不會把句子印出來。

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function readJson(path: string): unknown {
  if (!existsSync(path)) fail(`找不到 ${path}`);
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return fail(`${path} 不是正確的 JSON：${(error as Error).message}`);
  }
}

function option(args: readonly string[], name: string): string | undefined {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : undefined;
}

/** 檢查一包。回傳有沒有過。label 是印出來時用的檔名。 */
function check(raw: unknown, label: string, text: string, contentRoot: string): boolean {
  const lang = (raw as { lang?: unknown } | null)?.lang;
  if (typeof lang !== 'string' || !(LANG_IDS as readonly string[]).includes(lang)) {
    console.error(`✗ ${label}：lang 要寫這一包是哪個語言（${LANG_IDS.join('、')}）`);
    return false;
  }
  const validator = PRIVATE_VALIDATORS[lang as LangId];
  if (!validator) {
    console.error(`✗ ${label}：${lang} 還沒有不公開內容的檢查（src/packs/schema.ts）`);
    return false;
  }
  const publicDir = join(contentRoot, lang);
  if (!existsSync(publicDir)) {
    console.error(`✗ 找不到公開的內容 ${publicDir}`);
    return false;
  }
  const { files, issues: readIssues } = readPackDir(publicDir);
  if (readIssues.length > 0) {
    console.error(`✗ 公開的 content/${lang} 讀不起來，先跑 npm run validate:content`);
    return false;
  }
  const report = validator(files, raw);
  if (report.issues.length > 0) {
    console.error(`✗ ${label}：${report.issues.length} 個問題`);
    for (const issue of report.issues) console.error(`  ${formatPrivateIssue(label, issue)}`);
    return false;
  }
  console.log(`✓ 不公開的那一包（${lang}）：${describePack(raw)}`);
  if (report.warnings.length > 0) {
    console.log(`  提醒：有新字卻沒有備註的行共 ${report.warnings.length} 行（${summarizeWarnings(report.warnings).join('、')}）。`);
    console.log('  這不擋：點到新字時照樣看得到整句中文。整理新的對話時，新字的意思寫在那一行的 note。');
  }
  const named = namedSpeakers(raw);
  if (named.length > 0) {
    console.log(`  提醒：說話者寫成名字的文章 ${named.length} 篇（${named.slice(0, 10).join('、')}${named.length > 10 ? '…' : ''}）。`);
    console.log('  畫面只放得下一個字母，寫名字會疊到句子上。寫 A、B，誰是誰寫在第一行的 note。');
  }
  const list = readPrivateList(resolve(PRIVATE_LIST));
  if (list !== undefined) {
    const found = findPrivate(text, list);
    if (found.length === 0) console.log(`✓ 個資檢查（清單 ${list.length} 項）`);
    else {
      console.log(`  提醒：這一包裡有 ${PRIVATE_LIST} 第 ${found.map((s) => list.indexOf(s) + 1).join('、')} 項的字串。`);
      console.log('  這一包不公開，所以不擋；確認是要放的就好。');
    }
  }
  return true;
}

/** 這個檔上一次 commit 的那一版。不在 git 裡、還沒 commit 過就沒有。 */
function committedVersion(path: string): unknown {
  try {
    const text = execFileSync('git', ['show', `HEAD:./${basename(path)}`], { cwd: dirname(path), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 });
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

const [command, ...args] = process.argv.slice(2);
const contentRoot = resolve(option(args, 'content') ?? 'content');

if (command === 'check') {
  const target = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--content');
  if (!target) fail('用法：npm run private:check -- <那一包的檔>');
  const path = resolve(target);
  const raw = readJson(path);
  if (!check(raw, target, readFileSync(path, 'utf8'), contentRoot)) process.exit(1);
  const before = committedVersion(path);
  if (before !== undefined) for (const line of comparePacks(before, raw)) console.log(`  提醒：${line}。`);
} else if (command === 'init-de') {
  const from = option(args, 'from');
  const to = option(args, 'to');
  if (!from || !to) fail('用法：npm run private:init:de -- --from <備份檔> --to <輸出檔>');
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const { pack, skipped } = packFromRemoved(readJson(resolve(from)), option(args, 'date') ?? today);
  const text = serializePrivatePack(pack);
  if (!check(pack, to, text, contentRoot)) fail('沒有寫出任何檔。');
  const out = resolve(to);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, text);
  console.log(`已寫出 ${to}`);
  if (skipped.length > 0) console.log(`  備份裡沒有帶過來的欄位：${skipped.join('、')}`);
} else {
  fail('用法：npm run private:check -- <那一包的檔>，或 npm run private:init:de -- --from <備份檔> --to <輸出檔>');
}
