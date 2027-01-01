import { describe, expect, it } from 'vitest';
import { EXPORT_VERSION } from '../core/transfer';
import { attempt, state } from './contract';
import { parseExportFile, parseExportText } from './export-schema';
import { MemoryStorage } from './memory';

async function validFile() {
  const s = new MemoryStorage();
  await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
  await s.patchSettings({ rate: 0.75 });
  return s.exportAll({ appVersion: 'test', now: '2026-12-30T12:00:00.000Z' });
}

describe('匯入檔的驗證', () => {
  it('站自己匯出的檔會過', async () => {
    const file = await validFile();
    const parsed = parseExportText(JSON.stringify(file));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.file).toEqual(file);
  });

  it('不是 JSON', () => {
    expect(parseExportText('{oops')).toMatchObject({ ok: false, reason: 'not-json' });
  });

  it('不是這個站的匯出檔', () => {
    expect(parseExportFile({ statuses: {} })).toMatchObject({ ok: false, reason: 'not-export' });
    expect(parseExportFile([])).toMatchObject({ ok: false, reason: 'not-export' });
    expect(parseExportFile(null)).toMatchObject({ ok: false, reason: 'not-export' });
  });

  it('版本比站新就拒絕，訊息叫人先更新', async () => {
    const file = { ...(await validFile()), version: EXPORT_VERSION + 1 };
    const parsed = parseExportFile(file);
    expect(parsed).toMatchObject({ ok: false, reason: 'too-new' });
    if (!parsed.ok) expect(parsed.message).toContain('更新');
  });

  it('沒有版本號', async () => {
    const { version: _v, ...rest } = await validFile();
    expect(parseExportFile(rest)).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('內容形狀不對會指出是哪裡', async () => {
    const file = await validFile();
    const bad = { ...file, data: { ...file.data, itemStates: [{ ...state('n001'), due: '明天' }] } };
    const parsed = parseExportFile(bad);
    expect(parsed).toMatchObject({ ok: false, reason: 'invalid' });
    if (!parsed.ok) expect(parsed.message).toContain('data.itemStates.0.due');
  });

  it('不認得的語言會被擋', async () => {
    const file = await validFile();
    const bad = { ...file, data: { ...file.data, attempts: [{ ...attempt('a1'), lang: 'xx' }] } };
    expect(parseExportFile(bad)).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('少了的區塊當成空的（遷移腳本產生的檔可以只有部分資料）', () => {
    const parsed = parseExportFile({
      format: 'langapp.export',
      version: 1,
      exportedAt: '2026-12-30T00:00:00.000Z',
      appVersion: 'migrate-de',
      data: { itemStates: [state('n028')] },
      legacy: { de: { drills: {} } },
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.file.data.attempts).toEqual([]);
      expect(parsed.file.data.settings).toEqual({});
      expect(parsed.file.legacy).toEqual({ de: { drills: {} } });
      // 版本 1 的檔讀進來就是現在的版本，沒有要轉的欄位。
      expect(parsed.file.version).toBe(EXPORT_VERSION);
    }
  });

  it('版本 2 多的欄位：階數到 7、畢業、新題第一次答錯、首頁那一句、舊頁面的網址', async () => {
    const file = await validFile();
    const next = {
      ...file,
      data: {
        ...file.data,
        itemStates: [state('n001', { reps: 7, retired: '2028-05-01' }), state('n002', { reps: 0 })],
        attempts: [attempt('a1', { ok: false, fresh: true })],
        settings: { anchor: '早上那杯咖啡', oldPages: { en: 'https://example.com/en' }, schedule: { '2': 'de', '6': 'flex' } },
      },
    };
    const parsed = parseExportFile(next);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.file.data.itemStates[0]).toMatchObject({ reps: 7, retired: '2028-05-01' });
      expect(parsed.file.data.attempts[0]?.fresh).toBe(true);
      expect(parsed.file.data.settings).toEqual(next.data.settings);
    }
  });

  it('階數超過 7、畢業的日期寫錯，都會被擋', async () => {
    const file = await validFile();
    const tooMany = { ...file, data: { ...file.data, itemStates: [state('n001', { reps: 8 })] } };
    expect(parseExportFile(tooMany)).toMatchObject({ ok: false, reason: 'invalid' });
    const badDay = { ...file, data: { ...file.data, itemStates: [{ ...state('n001'), retired: '去年' }] } };
    expect(parseExportFile(badDay)).toMatchObject({ ok: false, reason: 'invalid' });
  });
});
