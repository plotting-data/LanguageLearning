import { PRIVATE_ORDER_START, PRIVATE_TYPES } from '../../src/content/private';
import type { Issue } from '../../src/content/schema/base';
import { PRIVATE_PACK_FORMAT, PRIVATE_PACK_VERSION } from '../../src/content/version';
import { formatInline, formatObject } from './json-format';

// 不公開的那一包（登入後從雲端抓的教材）：從本機的備份轉出第一批、寫成檔、整理檢查的結果。
// 這個檔不碰磁碟，也不含任何句子；scripts/private-pack.ts 負責讀寫。

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** 把一個欄位插在 order 前面（和手寫的順序一樣：自己的欄位在前，共通欄位在後）。 */
function withBeforeOrder(item: Json, key: string, value: unknown): Json {
  const out: Json = {};
  let placed = false;
  for (const [k, v] of Object.entries(item)) {
    if (k === key) continue;
    if (k === 'order' && !placed) {
      out[key] = value;
      placed = true;
    }
    out[k] = v;
  }
  if (!placed) out[key] = value;
  return out;
}

function shiftOrder(item: Json): Json {
  const order = item.order;
  if (typeof order !== 'number') return item;
  return { ...item, order: order >= PRIVATE_ORDER_START ? order : PRIVATE_ORDER_START + order };
}

/**
 * 2026-12-30 從公開內容拿掉的那一批（本機的備份檔）→ 不公開的那一包。
 *
 * - id 原樣：進度靠它對回來。
 * - order 加 10000：公開的內容之後不會撞到。原本的先後不變。
 * - 文章全部標 listOnly：只放文章清單，不排進每天的路（docs/ARCHITECTURE.md 第 14 節第 25 點）。
 * - 核心名單和這週的對話是空的。
 * - 備份裡「哪些名詞、動詞指到這些句子」那一段不帶：站在執行期用不到。
 */
export function packFromRemoved(backup: unknown, updated: string): { pack: Json; skipped: string[] } {
  if (!isObject(backup)) throw new Error('備份檔的最外層要是物件');
  const { lang, sentences, texts, ...rest } = backup;
  if (typeof lang !== 'string') throw new Error('備份檔沒有寫 lang');
  if (!Array.isArray(sentences) || !Array.isArray(texts)) throw new Error('備份檔要有 sentences 和 texts 兩個陣列');
  const pack: Json = {
    format: PRIVATE_PACK_FORMAT,
    version: PRIVATE_PACK_VERSION,
    lang,
    updated,
    week: [],
    core: [],
    items: {
      sentence: sentences.map((s) => shiftOrder(s as Json)),
      text: texts.map((t) => shiftOrder(withBeforeOrder(t as Json, 'listOnly', true))),
    },
  };
  return { pack, skipped: Object.keys(rest) };
}

function indent(text: string, spaces: number): string {
  const pad = ' '.repeat(spaces);
  return text
    .trimEnd()
    .split('\n')
    .map((line, i) => (i === 0 ? line : pad + line))
    .join('\n');
}

/**
 * 那一包寫成檔的樣子：和 content/ 同一種排版。句子和字一筆一行；文章展開，裡面一行一句。
 * 讀回來和原本的一模一樣。
 */
export function serializePrivatePack(pack: unknown): string {
  if (!isObject(pack)) throw new Error('那一包的最外層要是物件');
  const { items, ...head } = pack;
  const lines: string[] = [];
  for (const [key, value] of Object.entries(head)) {
    if (value !== undefined) lines.push(`  ${JSON.stringify(key)}: ${formatInline(value)}`);
  }
  if (isObject(items)) {
    const order = [...PRIVATE_TYPES, ...Object.keys(items).filter((k) => !(PRIVATE_TYPES as readonly string[]).includes(k))];
    const groups: string[] = [];
    for (const type of order) {
      const list = items[type];
      if (list === undefined) continue;
      if (!Array.isArray(list) || list.length === 0) {
        groups.push(`    ${JSON.stringify(type)}: ${formatInline(list)}`);
      } else if (type === 'text') {
        groups.push(`    ${JSON.stringify(type)}: ${indent(formatObject(list, 3), 4)}`);
      } else {
        groups.push(`    ${JSON.stringify(type)}: [\n${list.map((item) => `      ${formatInline(item)}`).join(',\n')}\n    ]`);
      }
    }
    lines.push(groups.length === 0 ? '  "items": {}' : `  "items": {\n${groups.join(',\n')}\n  }`);
  }
  return `{\n${lines.join(',\n')}\n}\n`;
}

/** 檢查通過時印的那一行要用的數字。 */
export function describePack(pack: unknown): string {
  if (!isObject(pack)) return '';
  const items = isObject(pack.items) ? pack.items : {};
  const count = (key: string) => (Array.isArray(items[key]) ? (items[key] as unknown[]).length : 0);
  const length = (value: unknown) => (Array.isArray(value) ? value.length : 0);
  return `句子 ${count('sentence')}、文章 ${count('text')}、字 ${count('word')}；課堂的對話 ${length(pack.week)} 篇；核心名單 ${length(pack.core)} 題`;
}

/**
 * 說話者寫成名字的文章（id）。畫面上那個圓圈只放得下一個字母，寫名字會疊到句子上。
 * 資料本身沒有錯，裝置照樣讀得起來，所以只提醒、不擋。
 */
export function namedSpeakers(pack: unknown): string[] {
  const texts = isObject(pack) && isObject(pack.items) ? pack.items.text : undefined;
  if (!Array.isArray(texts)) return [];
  const isName = (line: unknown) => isObject(line) && typeof line.speaker === 'string' && line.speaker.length > 1;
  return texts.flatMap((t) => (isObject(t) && typeof t.id === 'string' && Array.isArray(t.lines) && t.lines.some(isName) ? [t.id] : []));
}

function idsOf(pack: unknown, type: string): Set<string> {
  const items = isObject(pack) && isObject(pack.items) ? pack.items[type] : undefined;
  return new Set(Array.isArray(items) ? items.flatMap((i) => (isObject(i) && typeof i.id === 'string' ? [i.id] : [])) : []);
}

/**
 * 和已經放上去的那一版比，有沒有東西不見了。回傳要提醒的話；沒有就是空的。
 *
 * 少了的文章：還沒做完的「只聽」「重述」會跟著消失。
 * 從 week 拿掉的：那一篇如果還沒開過，今天的路就不會再開它。所以新的加在最前面，舊的留著。
 * 可能是故意的，所以只提醒、不擋。
 */
export function comparePacks(before: unknown, after: unknown): string[] {
  const out: string[] = [];
  const names: [string, string][] = [['sentence', '句子'], ['text', '文章'], ['word', '字']];
  for (const [type, name] of names) {
    const now = idsOf(after, type);
    const gone = [...idsOf(before, type)].filter((id) => !now.has(id));
    if (gone.length > 0) out.push(`比上一版少了${name}：${gone.slice(0, 10).join('、')}${gone.length > 10 ? ` 等 ${gone.length} 個` : ''}`);
  }
  const week = (pack: unknown) => (isObject(pack) && Array.isArray(pack.week) ? (pack.week as unknown[]).map(String) : []);
  const kept = new Set(week(after));
  const texts = idsOf(after, 'text');
  const dropped = week(before).filter((id) => !kept.has(id) && texts.has(id));
  if (dropped.length > 0) out.push(`week 拿掉了 ${dropped.join('、')}：還沒開過的話，今天的路不會再開它。新的加在最前面，舊的留著就好`);
  return out;
}

/** 提醒（不擋的）依文章收成一行一篇：tx001 3 行。 */
export function summarizeWarnings(warnings: readonly Issue[]): string[] {
  const byId = new Map<string, number>();
  for (const w of warnings) byId.set(w.id ?? w.file, (byId.get(w.id ?? w.file) ?? 0) + 1);
  return [...byId.entries()].map(([id, n]) => `${id} ${n} 行`);
}

export function formatPrivateIssue(file: string, issue: Issue): string {
  const where = [issue.file === 'pack.json' ? file : `${file}（合起來的 ${issue.file}）`, issue.id, issue.path].filter(Boolean).join(' › ');
  return `${where}：${issue.message}`;
}
