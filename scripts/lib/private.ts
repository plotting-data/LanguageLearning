import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

// 個資檢查。這個 repo 是公開的：名字、公司這類字串不能出現在 content/、建置結果、
// 或任何會進 git 的檔案裡。
// 清單放在 import/private-strings.txt（import/ 不進 git），一行一個，# 開頭是註解。
// 清單不存在（例如在 CI 上）就略過。

export const PRIVATE_LIST = 'import/private-strings.txt';

const TEXT_EXTENSIONS = new Set([
  '.json',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.css',
  '.html',
  '.txt',
  '.md',
  '.svg',
  '.webmanifest',
  '.map',
  '.yml',
  '.yaml',
]);

export function readPrivateList(path: string): string[] | undefined {
  if (!existsSync(path)) return undefined;
  return readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * text 裡出現了清單上的哪些字串。不分大小寫。
 * 四個字以下的要整個字才算（前後不是英數字），不然打包後的雜湊檔名很容易誤中。
 */
export function findPrivate(text: string, list: readonly string[]): string[] {
  const lower = text.toLowerCase();
  return list.filter((needle) => {
    if (needle.length > 4) return lower.includes(needle.toLowerCase());
    return new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(needle)}(?![A-Za-z0-9])`, 'i').test(text);
  });
}

export interface PrivateHit {
  file: string;
  /** 清單上的第幾個（從 1 算）。不印出字串本身，免得又多一個地方出現。 */
  entries: number[];
}

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
}

function isText(path: string): boolean {
  return TEXT_EXTENSIONS.has(extname(path).toLowerCase());
}

/** 掃一批檔案。只看文字檔。 */
export function scanFiles(files: readonly string[], list: readonly string[]): PrivateHit[] {
  const hits: PrivateHit[] = [];
  for (const file of [...files].sort()) {
    if (!isText(file) || !existsSync(file) || !statSync(file).isFile()) continue;
    const found = findPrivate(readFileSync(file, 'utf8'), list);
    if (found.length > 0) hits.push({ file, entries: found.map((s) => list.indexOf(s) + 1) });
  }
  return hits;
}

/** 掃一個資料夾（或單一檔案）。 */
export function scanPrivate(target: string, list: readonly string[]): PrivateHit[] {
  if (!existsSync(target)) return [];
  const files: string[] = [];
  if (statSync(target).isDirectory()) walk(target, files);
  else files.push(target);
  return scanFiles(files, list);
}

/** 會進 git 的檔案：已追蹤的，加上還沒追蹤但沒被 .gitignore 擋掉的。不是 git repo 就回空陣列。 */
export function gitCandidateFiles(cwd: string): string[] {
  try {
    const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out
      .split('\0')
      .filter(Boolean)
      .map((p) => join(cwd, p));
  } catch {
    return [];
  }
}

// ───────── 不公開的教材與鑰匙 ─────────
//
// 課本、講義、課堂對話放在另一個不公開的 repo（docs/ARCHITECTURE.md 第 18 節）。
// 下面這些不需要本機的清單，所以 CI 上也會跑：不小心存進這個 repo 的話，部署不出去。

/** 不公開內容的 id：句子 ps、文章 ptx、字 pwd，加上 2026-12-30 拿掉的那一批課本句 tb。 */
const PRIVATE_ID = /^(?:ps|ptx|pwd|tb)\d+$/;
/** GitHub 鑰匙的樣子。只提到開頭那幾個字（說明文字）不算。 */
const KEY_SHAPE = /github_pat_[A-Za-z0-9]{10,}|\bgh[pousr]_[A-Za-z0-9]{20,}/;

/** 一個檔的內容裡，不該出現在公開 repo 的東西。回傳是哪一種，不含內容本身。 */
export function privateMaterialIn(path: string, text: string): string[] {
  const found = new Set<string>();
  if (KEY_SHAPE.test(text)) found.add('有像 GitHub 鑰匙的字串');
  if (extname(path).toLowerCase() === '.json') {
    const visit = (value: unknown): void => {
      if (Array.isArray(value)) {
        for (const item of value) visit(item);
        return;
      }
      if (value === null || typeof value !== 'object') return;
      const o = value as Record<string, unknown>;
      if (o.format === 'langapp.private') found.add('是不公開的那一包');
      if (typeof o.id === 'string' && PRIVATE_ID.test(o.id)) found.add('有不公開內容的項目（ps、ptx、pwd、tb 開頭的 id）');
      // 要有句子本身才算；scripts/seeds/de-exclude.json 那種「不帶課本來源」的規則沒有 text。
      if (o.source === 'textbook' && typeof o.text === 'string') found.add('有課本來源的句子');
      for (const child of Object.values(o)) visit(child);
    };
    try {
      visit(JSON.parse(text));
    } catch {
      // 壞掉的 JSON 由內容驗證去報。
    }
  }
  return [...found];
}

/** 掃一批檔案，回傳「檔案：問題」。有另一個 git repo 放在這個 repo 裡面時，git 只會列出那個資料夾。 */
export function scanMaterial(files: readonly string[]): { file: string; problem: string }[] {
  const out: { file: string; problem: string }[] = [];
  for (const file of [...files].sort()) {
    if (!existsSync(file)) continue;
    if (statSync(file).isDirectory()) {
      if (existsSync(join(file, '.git'))) out.push({ file, problem: '是另一個 git repo；不公開的教材要放在這個資料夾外面' });
      continue;
    }
    if (!isText(file)) continue;
    for (const problem of privateMaterialIn(file, readFileSync(file, 'utf8'))) out.push({ file, problem });
  }
  return out;
}

/** 一個資料夾裡的全部檔案（例如 dist）。 */
export function filesUnder(dir: string): string[] {
  const out: string[] = [];
  if (existsSync(dir) && statSync(dir).isDirectory()) walk(dir, out);
  return out;
}
