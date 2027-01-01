import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PRIVATE_ORDER_START, hasPrivatePrefix } from '../../src/content/private';
import type { Issue } from '../../src/content/schema/base';
import { ResourcesSchema, resourceIssues } from '../../src/content/schema/shared';
import { LANG_IDS, type LangId } from '../../src/core/types';
import { LEGACY_PRIVATE_IDS, VALIDATORS } from '../../src/packs/schema';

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

/**
 * content/ 是公開的，所以有些 schema 允許的東西不能放進來。見 docs/ARCHITECTURE.md 第 14、18 節。
 *
 * - 課本與老師講義的句子（source 是 textbook）。schema 本身不擋，因為這個來源會從不公開的地方載入。
 * - 留給不公開內容的編號：ps、ptx、pwd 開頭的 id，加上各語言從公開內容拿掉的那一批舊 id。
 * - 留給不公開內容的 order（10000 以上）。
 *
 * 後兩條是為了兩邊不會撞在一起：公開的內容部署時看不到不公開的那一包。
 */
export function publicContentIssues(files: Record<string, unknown>, lang?: string): Issue[] {
  const issues: Issue[] = [];
  const legacy = lang !== undefined && (LANG_IDS as readonly string[]).includes(lang) ? LEGACY_PRIVATE_IDS[lang as LangId] : undefined;
  for (const [name, value] of Object.entries(files)) {
    if (!Array.isArray(value)) continue;
    const file = `${name}.json`;
    for (const item of value as unknown[]) {
      if (item === null || typeof item !== 'object') continue;
      const { id, type, order, source } = item as { id?: unknown; type?: unknown; order?: unknown; source?: unknown };
      const idPart = typeof id === 'string' ? { id } : {};
      if (name === 'sentences' && source === 'textbook') {
        issues.push({ file, ...idPart, path: 'source', message: '課本與講義的句子不放進公開的 content/（見 docs/CONTENT.md）' });
      }
      if (typeof id === 'string' && (hasPrivatePrefix(id) || (typeof type === 'string' && legacy?.[type]?.test(id) === true))) {
        issues.push({ file, id, path: 'id', message: '這個 id 留給不公開的內容，公開的 content/ 不能用（見 docs/CONTENT.md）' });
      }
      if (typeof order === 'number' && order >= PRIVATE_ORDER_START) {
        issues.push({ file, ...idPart, path: 'order', message: `公開內容的 order 要小於 ${PRIVATE_ORDER_START}；${PRIVATE_ORDER_START} 以上留給不公開的內容` });
      }
    }
  }
  return issues;
}

/**
 * pack.json 的「網路上的資源」：連結只能連清單上的官方來源。
 *
 * 放在這裡、每個語言都查，不放在各語言的驗證器裡：新語言的驗證器忘了叫，也不會漏掉。
 * 這一塊的形狀不對（少欄位、多欄位、不是 https）由語言包自己的 schema 報，這裡不重複報。
 */
export function packResourceIssues(files: Record<string, unknown>): Issue[] {
  const pack = files.pack;
  if (pack === null || typeof pack !== 'object') return [];
  const parsed = ResourcesSchema.safeParse((pack as { resources?: unknown }).resources);
  return parsed.success ? resourceIssues({ resources: parsed.data }) : [];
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
    out.push({ lang: name, issues: [...issues, ...validator(files), ...packResourceIssues(files), ...publicContentIssues(files, name)] });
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
