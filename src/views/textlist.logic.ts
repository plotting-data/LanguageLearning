import type { TextItem } from '../content/schema/shared';
import type { Day } from '../core/types';

// 文章清單的分組。純函式。

export interface ClassDay {
  /** 放上去的那一天。同一週的對話寫同一天，就在同一組。 */
  day: Day;
  texts: TextItem[];
}

export interface TextGroups {
  /** 課堂的對話，新的一組在前。 */
  classes: ClassDay[];
  /** 標了類型的文章（英文的教課、開會），照類型分組，順序照 pack.json 列的。沒有這種文章就沒有這個欄位。 */
  kinds?: { kind: string; label: string; texts: TextItem[] }[];
  /** 其他的文章，照難度分級。 */
  levels: { level: number; texts: TextItem[] }[];
}

/**
 * 課堂的對話自己一組，照放上去的那一天分；其他的照難度分級。裡面都照 order。
 * 這週要練的那一篇（first）排在它那一組的第一個。空的組不列。
 *
 * kinds（類型的顯示名）有給的話，標了其中一種類型的文章改成照類型分組，順序照 kinds 列的；
 * 沒標類型、或標的類型沒有顯示名的，照舊照難度分級。
 */
export function groupTexts(
  texts: readonly TextItem[],
  isClass: (id: string) => boolean = () => false,
  first?: string,
  kinds: Readonly<Record<string, string>> = {},
): TextGroups {
  const byDay = new Map<Day, TextItem[]>();
  const byKind = new Map<string, TextItem[]>();
  const byLevel = new Map<number, TextItem[]>();
  for (const text of [...texts].sort((a, b) => a.order - b.order)) {
    const kind = (text.sets ?? []).find((set) => kinds[set] !== undefined);
    if (isClass(text.id)) {
      if (text.id === first) byDay.set(text.addedOn, [text, ...(byDay.get(text.addedOn) ?? [])]);
      else push(byDay, text.addedOn, text);
    } else if (kind !== undefined) push(byKind, kind, text);
    else push(byLevel, text.level, text);
  }
  const grouped = Object.keys(kinds).flatMap((kind) => {
    const list = byKind.get(kind);
    return list ? [{ kind, label: kinds[kind] as string, texts: list }] : [];
  });
  return {
    classes: [...byDay].sort(([a], [b]) => (a < b ? 1 : -1)).map(([day, list]) => ({ day, texts: list })),
    ...(grouped.length > 0 ? { kinds: grouped } : {}),
    levels: [...byLevel].sort(([a], [b]) => a - b).map(([level, list]) => ({ level, texts: list })),
  };
}

function push<K>(map: Map<K, TextItem[]>, key: K, text: TextItem): void {
  const list = map.get(key);
  if (list) list.push(text);
  else map.set(key, [text]);
}

/** 2026-12-31 → 12 月 31 日 */
export function dayTitle(day: Day): string {
  const [, month, date] = day.split('-');
  return `${Number(month)} 月 ${Number(date)} 日`;
}
