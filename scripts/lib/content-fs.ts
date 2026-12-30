import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../../src/content/schema/base';
import { LANG_IDS, type LangId } from '../../src/core/types';
import { VALIDATORS } from '../../src/packs/schema';

// 從磁碟讀 content/ 並驗證。validate-content.ts 和測試共用。

export interface LangIssues {
  lang: string;
  issues: Issue[];
}

/** 讀一個語言資料夾：檔名（不含 .json）→ JSON.parse 的結果。壞掉的 JSON 記成問題。 */
export function readPackDir(dir: string): { files: Record<string, unknown>; issues: Issue[] } {
  const files: Record<string, unknown> = {};
  const issues: Issue[] = [];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      issues.push({ file: name, message: '語言資料夾裡不該有子資料夾' });
      continue;
    }
    if (name.startsWith('.')) continue;
    if (!name.endsWith('.json')) {
      issues.push({ file: name, message: '這裡只放 .json 檔' });
      continue;
    }
    try {
      files[name.slice(0, -'.json'.length)] = JSON.parse(readFileSync(path, 'utf8'));
    } catch (error) {
      issues.push({ file: name, message: `JSON 格式壞了：${(error as Error).message}` });
    }
  }
  return { files, issues };
}

/** 驗證整個 content/。每個語言資料夾都要有登記過的驗證器。 */
export function validateContentDir(root: string): LangIssues[] {
  if (!existsSync(root)) return [{ lang: '(content)', issues: [{ file: root, message: '找不到 content 資料夾' }] }];
  const out: LangIssues[] = [];
  for (const name of readdirSync(root).sort()) {
    const dir = join(root, name);
    if (name.startsWith('.')) continue;
    if (!statSync(dir).isDirectory()) {
      // content/ 最外層只放語言資料夾（1C 會加一個 app.json，到時在這裡登記）。
      out.push({ lang: name, issues: [{ file: name, message: 'content/ 最外層只放語言資料夾' }] });
      continue;
    }
    const validator = (LANG_IDS as readonly string[]).includes(name) ? VALIDATORS[name as LangId] : undefined;
    if (!validator) {
      out.push({ lang: name, issues: [{ file: name, message: '這個語言還沒有登記驗證器（src/packs/schema.ts）' }] });
      continue;
    }
    const { files, issues } = readPackDir(dir);
    out.push({ lang: name, issues: [...issues, ...validator(files)] });
  }
  if (out.length === 0) out.push({ lang: '(content)', issues: [{ file: root, message: 'content/ 是空的' }] });
  return out;
}

export function formatIssue(lang: string, issue: Issue): string {
  const where = [`content/${lang}/${issue.file}`, issue.id, issue.path].filter(Boolean).join(' › ');
  return `${where}：${issue.message}`;
}

export function countIssues(results: readonly LangIssues[]): number {
  return results.reduce((n, r) => n + r.issues.length, 0);
}
