import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { PackSchema, hostOf, resourceIssues } from '../../src/content/schema/shared';
import { readPackDir } from './content-fs';

// repo 裡真正的 content/<lang>/pack.json 的「網路上的資源」。
// 放之前每一個都實際打開過、看過是誰的（docs/CONTENT.md「網路上的資源」）；這裡看的是寫進檔案的樣子。

const packOf = (lang: string) => PackSchema.parse(readPackDir(resolve('content', lang)).files.pack);

describe.each(['de', 'fr'])('content/%s 的網路資源', (lang) => {
  const pack = packOf(lang);
  const items = pack.resources?.items ?? [];

  it('有寫，而且過檢查', () => {
    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(resourceIssues(pack)).toEqual([]);
  });

  it('每一個都有中文的說明；主機清單上沒有用不到的主機', () => {
    for (const item of items) expect(item.note?.trim() ?? '', item.title).not.toBe('');
    const used = new Set(items.map((item) => hostOf(item.url)));
    expect([...(pack.resources?.hosts ?? [])].sort()).toEqual([...used].sort());
  });

  it('只連這幾個官方的主機；要連新的網站，先確認是製作的人自己的，再加進來', () => {
    const allowed: Record<string, string[]> = {
      de: ['learngerman.dw.com', 'www.tagesschau.de', 'www.youtube.com'],
      fr: ['francaisfacile.rfi.fr', 'www.youtube.com'],
    };
    expect([...(pack.resources?.hosts ?? [])].sort()).toEqual(allowed[lang]);
  });
});
