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
