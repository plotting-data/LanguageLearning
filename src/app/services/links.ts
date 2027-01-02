import type { Link } from '../../content/schema/link';
import type { Scope } from '../../core/drill';
import type { LangId } from '../../core/types';
import { hashFor } from '../router';
import { queryFromScope } from './round';

// 內容裡的連結 → 網址。「去練」是回合；「去看」是檢視。

export function hrefForScope(lang: LangId, scope: Scope, extra: Readonly<Record<string, string>> = {}): string {
  return hashFor([lang, 'round'], { ...queryFromScope(scope), ...extra });
}

/**
 * extra：多帶在網址上的參數。計畫頁用它帶 back=plan（src/app/back.ts），從那裡點出去的練習和檢視才回得到計畫頁。
 */
export function hrefForLink(lang: LangId, link: Link, extra: Readonly<Record<string, string>> = {}): string {
  if ('drill' in link) {
    const scope: Scope = { drill: link.drill };
    if (link.where) scope.where = link.where;
    if (link.ids) scope.ids = link.ids;
    return hrefForScope(lang, scope, extra);
  }
  switch (link.view) {
    case 'grammar': {
      const query: Record<string, string> = {};
      if (link.family !== undefined) query.family = link.family;
      if (link.ids) query.ids = link.ids.join(',');
      return hashFor([lang, 'grammar'], { ...query, ...extra });
    }
    case 'sentences':
      return hashFor([lang, 'sentences'], extra);
    case 'errors':
      return hashFor([lang, 'errors'], extra);
    case 'texts':
      // 只指定一篇就直接開那一篇。
      return link.ids?.length === 1 ? hashFor([lang, 'text', link.ids[0] as string], extra) : hashFor([lang, 'texts'], extra);
  }
}

/** 網址上用逗號分開的 id。沒有就是 undefined。 */
export function idsFromQuery(raw: string | undefined): string[] | undefined {
  const ids = (raw ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return ids.length > 0 ? ids : undefined;
}
