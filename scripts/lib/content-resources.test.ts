import { afterAll, describe, expect, it } from 'vitest';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PackSchema, hostOf, resourceIssues } from '../../src/content/schema/shared';
import { formatIssue, packResourceIssues, readPackDir, validateContentDir } from './content-fs';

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
      fr: ['apprendre.tv5monde.com', 'francaisfacile.rfi.fr', 'theatre-chaillot.fr', 'www.youtube.com'],
    };
    expect([...(pack.resources?.hosts ?? [])].sort()).toEqual(allowed[lang]);
  });
});

// 「validate:content 真的會擋」：把 repo 裡的 content/ 複製一份到暫存的地方，改壞其中一個語言的 pack.json，
// 照 npm run validate:content 走的那條路（validateContentDir）跑一次。
// 每個語言資料夾都試：新加的語言不用記得來這裡登記，它的驗證器忘了查 resources 也擋得到。
describe('validate:content 擋得到每個語言的網路資源', () => {
  const langs = readdirSync(resolve('content')).filter((name) => !name.startsWith('.') && statSync(resolve('content', name)).isDirectory());
  const scratch = mkdtempSync(join(tmpdir(), 'content-resources-'));
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));

  /** 複製一份 content/，把一個語言的 resources 換掉，回傳那個語言被擋下來的訊息。 */
  function issuesWith(lang: string, resources: unknown): string[] {
    const root = mkdtempSync(join(scratch, `${lang}-`));
    cpSync(resolve('content'), root, { recursive: true });
    const file = join(root, lang, 'pack.json');
    const pack = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    writeFileSync(file, JSON.stringify({ ...pack, resources }));
    const result = validateContentDir(root);
    // 別的語言不受影響。
    for (const other of result) if (other.lang !== lang) expect(other.issues, other.lang).toEqual([]);
    return (result.find((r) => r.lang === lang)?.issues ?? []).map((issue) => formatIssue(lang, issue));
  }

  it('repo 裡至少有德文和法文', () => {
    expect(langs).toEqual(expect.arrayContaining(['de', 'fr']));
  });

  it.each(langs)('content/%s：原樣過檢查；清單外的主機、重複的連結、只有空白的名字都擋下來', (lang) => {
    const good = { hosts: ['www.youtube.com'], items: [{ title: '一個頻道（測試）', url: 'https://www.youtube.com/@test' }] };
    expect(issuesWith(lang, good)).toEqual([]);
    expect(issuesWith(lang, { ...good, items: [{ title: '別的站', url: 'https://example.com/x' }] })).toEqual([
      `content/${lang}/pack.json › resources.items.0.url：example.com 不在 resources.hosts 裡；只連列出來的官方來源`,
    ]);
    expect(issuesWith(lang, { ...good, items: [...good.items, { title: '又一次', url: 'https://www.youtube.com/@test/' }] })).toEqual([
      `content/${lang}/pack.json › resources.items.1.url：這個連結重複了`,
    ]);
    expect(issuesWith(lang, { ...good, items: [{ title: ' ', url: 'https://www.youtube.com/@test' }] })).toEqual([
      `content/${lang}/pack.json › resources.items.0.title：名字不能只有空白`,
    ]);
  });

  it.each(langs)('content/%s：形狀不對的（不是 https、沒有主機清單、多寫的欄位）由語言包自己的 schema 擋', (lang) => {
    const item = { title: '一個頻道（測試）', url: 'https://www.youtube.com/@test' };
    for (const bad of [
      { hosts: ['www.youtube.com'], items: [{ ...item, url: 'http://www.youtube.com/@test' }] },
      { hosts: [], items: [item] },
      { hosts: ['www.youtube.com'], items: [] },
      { hosts: ['www.youtube.com'], items: [{ ...item, how: '打錯的欄位' }] },
      { items: [item] },
      '不是物件',
    ]) {
      const found = issuesWith(lang, bad);
      expect(found.length, JSON.stringify(bad)).toBeGreaterThan(0);
      expect(found.every((line) => line.includes('pack.json')), found.join('\n')).toBe(true);
    }
  });

  it('packResourceIssues：沒有 pack、pack 不是物件、沒寫 resources，都沒有問題可報', () => {
    expect(packResourceIssues({})).toEqual([]);
    expect(packResourceIssues({ pack: null })).toEqual([]);
    expect(packResourceIssues({ pack: '壞的' })).toEqual([]);
    expect(packResourceIssues({ pack: { lang: 'de' } })).toEqual([]);
  });
});
