import { describe, expect, it } from 'vitest';
import { PackSchema, hostOf, resourceIssues, type PackMeta } from './shared';

// pack.json 的「網路上的資源」：resourceIssues() 由共用的檢查入口替每個語言叫（scripts/lib/content-fs.ts）。

const base = { schemaVersion: 1, lang: 'de', name: '德文', themes: [], tags: {}, labels: {} };
const pack = (resources: unknown): PackMeta => PackSchema.parse({ ...base, resources });
const messages = (resources: unknown) => resourceIssues(pack(resources)).map((issue) => `${issue.path}：${issue.message}`);

describe('pack.json 的 resources', () => {
  it('沒寫：沒有問題', () => {
    expect(resourceIssues(PackSchema.parse(base))).toEqual([]);
  });

  it('連結的主機都在清單上：沒有問題', () => {
    expect(
      messages({
        hosts: ['learngerman.dw.com', 'www.youtube.com'],
        items: [
          { title: '一個課程', url: 'https://learngerman.dw.com/en/course', note: '給初學者。' },
          { title: '一個頻道', url: 'https://www.YouTube.com/@channel' },
        ],
      }),
    ).toEqual([]);
  });

  it('主機不在清單上：擋下來，說是哪一個', () => {
    expect(messages({ hosts: ['www.youtube.com'], items: [{ title: '別的站', url: 'https://example.com/x' }] })).toEqual([
      'resources.items.0.url：example.com 不在 resources.hosts 裡；只連列出來的官方來源',
    ]);
  });

  it('同一個網址列了兩次', () => {
    const item = { title: '一個頻道', url: 'https://www.youtube.com/@channel' };
    expect(messages({ hosts: ['www.youtube.com'], items: [item, { ...item, title: '又一次' }] })).toEqual(['resources.items.1.url：這個連結重複了']);
  });

  it('同一頁的不同寫法也算重複：主機的大小寫、最後多一個斜線、# 後面的', () => {
    const urls = ['https://www.youtube.com/@channel', 'https://WWW.YouTube.com/@channel', 'https://www.youtube.com/@channel/', 'https://www.youtube.com/@channel#about'];
    expect(messages({ hosts: ['www.youtube.com'], items: urls.map((url, i) => ({ title: `第 ${i} 個`, url })) })).toEqual([
      'resources.items.1.url：這個連結重複了',
      'resources.items.2.url：這個連結重複了',
      'resources.items.3.url：這個連結重複了',
    ]);
    // 路徑的大小寫不一樣就是不同的頁；問號後面不一樣也是。
    const different = ['https://www.youtube.com/@channel', 'https://www.youtube.com/@Channel', 'https://www.youtube.com/watch?v=a', 'https://www.youtube.com/watch?v=b'];
    expect(messages({ hosts: ['www.youtube.com'], items: different.map((url, i) => ({ title: `第 ${i} 個`, url })) })).toEqual([]);
  });

  it('帶帳號密碼或埠號的網址看不懂：換一個埠就是另一個網站', () => {
    const message = '看不懂這個連結；要是 https:// 開頭的網址，不帶帳號和埠號';
    expect(messages({ hosts: ['example.com'], items: [{ title: '怪的', url: 'https://user:pw@example.com/x' }] })).toEqual([`resources.items.0.url：${message}`]);
    expect(messages({ hosts: ['example.com'], items: [{ title: '怪的', url: 'https://example.com:8443/x' }] })).toEqual([`resources.items.0.url：${message}`]);
  });

  it('名字和說明不能只有空白', () => {
    expect(
      messages({
        hosts: ['example.com'],
        items: [
          { title: '   ', url: 'https://example.com/a' },
          { title: '有名字', url: 'https://example.com/b', note: ' \u3000 ' },
        ],
      }),
    ).toEqual(['resources.items.0.title：名字不能只有空白', 'resources.items.1.note：說明不能只有空白；沒有就不要寫這一欄']);
  });

  it('schema 本身擋的：不是 https、沒有主機清單、沒有項目、多寫的欄位', () => {
    const bad = (resources: unknown) => PackSchema.safeParse({ ...base, resources }).success;
    expect(bad({ hosts: ['example.com'], items: [{ title: 'x', url: 'http://example.com/x' }] })).toBe(false);
    expect(bad({ hosts: ['example.com'], items: [{ title: 'x', url: 'javascript:alert(1)' }] })).toBe(false);
    expect(bad({ hosts: [], items: [{ title: 'x', url: 'https://example.com/x' }] })).toBe(false);
    expect(bad({ hosts: ['example.com'], items: [] })).toBe(false);
    expect(bad({ hosts: ['https://example.com'], items: [{ title: 'x', url: 'https://example.com/x' }] })).toBe(false);
    expect(bad({ hosts: ['example.com'], items: [{ title: 'x', url: 'https://example.com/x', how: '打錯的欄位' }] })).toBe(false);
  });

  it('hostOf：只認 https；主機一律小寫；帶帳號或埠號的當成看不懂', () => {
    expect(hostOf('https://www.YouTube.com/watch?v=abc')).toBe('www.youtube.com');
    expect(hostOf('https://example.com')).toBe('example.com');
    expect(hostOf('https://example.com?x=1')).toBe('example.com');
    expect(hostOf('https://example.com:8443/x')).toBeUndefined();
    expect(hostOf('https://example.com:443/x')).toBeUndefined();
    expect(hostOf('http://example.com')).toBeUndefined();
    expect(hostOf('https://user:pw@example.com/x')).toBeUndefined();
    expect(hostOf('https://user@example.com/x')).toBeUndefined();
  });
});
