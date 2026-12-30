// content/ 裡 JSON 檔的排版：一筆一行，diff 好讀，手改也容易。

function isPrimitive(value: unknown): boolean {
  return value === null || typeof value !== 'object';
}

/** 整個值寫成一行：{"id": "n001", "tags": ["a", "b"]} */
export function formatInline(value: unknown): string {
  if (isPrimitive(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(formatInline).join(', ')}]`;
  const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined);
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}: ${formatInline(v)}`).join(', ')}}`;
}

/** 項目陣列：一筆一行。 */
export function formatItems(items: readonly unknown[]): string {
  if (items.length === 0) return '[]\n';
  return `[\n${items.map(formatInline).join(',\n')}\n]\n`;
}

/**
 * 物件檔（pack.json、plan.json）：展開到 inlineDepth 層，再往下就寫成一行。
 * 只有基本值的陣列一律寫成一行。
 */
export function formatObject(value: unknown, inlineDepth: number): string {
  const print = (v: unknown, depth: number): string => {
    if (isPrimitive(v)) return JSON.stringify(v);
    const isArray = Array.isArray(v);
    const entries: [string | null, unknown][] = isArray
      ? (v as unknown[]).map((x) => [null, x])
      : Object.entries(v as Record<string, unknown>)
          .filter(([, x]) => x !== undefined)
          .map(([k, x]) => [k, x]);
    if (entries.length === 0) return isArray ? '[]' : '{}';
    if (depth >= inlineDepth || (isArray && entries.every(([, x]) => isPrimitive(x)))) return formatInline(v);
    const pad = '  '.repeat(depth + 1);
    const lines = entries.map(
      ([k, x]) => `${pad}${k === null ? '' : `${JSON.stringify(k)}: `}${print(x, depth + 1)}`,
    );
    const [open, close] = isArray ? ['[', ']'] : ['{', '}'];
    return `${open}\n${lines.join(',\n')}\n${'  '.repeat(depth)}${close}`;
  };
  return `${print(value, 0)}\n`;
}
