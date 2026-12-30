import { describe, expect, it } from 'vitest';
import { EXPORT_VERSION, mergeData, emptyData } from '../../src/core/transfer';
import { countDue } from '../../src/core/srs';
import { parseExportFile } from '../../src/storage/export-schema';
import { MemoryStorage } from '../../src/storage/memory';
import { convertDeProgress, formatProgressReport, mergeAdjacent, type HistoryRow } from './progress-de-core';

// 舊進度轉換的測試。用的是照舊進度檔形狀編的假資料，不依賴 import/（它不進 git）。

function fixture() {
  return {
    checks: {},
    drills: {
      cases: { attempts: 27, correct: 20, lastAt: '2026-09-27' },
      nouns: { attempts: 62, correct: 47, lastAt: '2026-10-02' },
      verbs: { attempts: 11, correct: 8, lastAt: '2026-09-27' },
      history: [
        { correct: 16, date: '2026-09-26', kind: 'nouns', scope: '辦公室', total: 20 },
        { correct: 16, date: '2026-09-26', kind: 'nouns', scope: '辦公室', total: 20 },
        { correct: 5, date: '2026-09-27', kind: 'cases', scope: '全部', total: 10 },
        { correct: 5, date: '2026-09-27', kind: 'cases', scope: '全部', total: 10 },
        { correct: 8, date: '2026-09-27', kind: 'verbs', scope: '五核心', total: 10 },
        { correct: 11, date: '2026-10-02', kind: 'nouns', scope: '家庭', total: 18 },
        { correct: 16, date: '2026-10-02', kind: 'nouns', scope: '家庭', total: 18 },
        { correct: 16, date: '2026-10-02', kind: 'nouns', scope: '家庭', total: 18 },
      ],
    },
    flags: {},
    plan: { current: 1 },
    statuses: { n002: 'known', c001: 'weak', n001: 'weak', v001: 'weak', n003: 'known' },
    updatedAt: '2026-11-27T20:58:12.271Z',
  };
}

const row = (over: Partial<HistoryRow> = {}): HistoryRow => ({ date: '2026-09-26', kind: 'nouns', scope: '辦公室', correct: 16, total: 20, ...over });

describe('mergeAdjacent', () => {
  it('相鄰、完全相同的列併成一列', () => {
    expect(mergeAdjacent([row(), row(), row()])).toEqual([row()]);
  });

  it('只要有一個欄位不同就不併', () => {
    expect(mergeAdjacent([row(), row({ correct: 17 })])).toHaveLength(2);
    expect(mergeAdjacent([row(), row({ scope: '家具' })])).toHaveLength(2);
    expect(mergeAdjacent([row(), row({ date: '2026-09-27' })])).toHaveLength(2);
  });

  it('不相鄰的相同列是真的做了兩次，留著', () => {
    expect(mergeAdjacent([row(), row({ kind: 'verbs' }), row()])).toHaveLength(3);
  });
});

describe('convertDeProgress', () => {
  it('轉出來的檔過得了站裡匯入的檢查', () => {
    const { file } = convertDeProgress(fixture());
    const parsed = parseExportFile(JSON.parse(JSON.stringify(file)));
    expect(parsed.ok).toBe(true);
    expect(file).toMatchObject({ format: 'langapp.export', version: EXPORT_VERSION, exportedAt: '2026-11-27T20:58:12.271Z' });
  });

  it('弱的題：狀態弱、第 0 階，到期日是進度檔的日期', () => {
    const { file } = convertDeProgress(fixture());
    const weak = file.data.itemStates.filter((s) => s.status === 'weak');
    expect(weak.map((s) => s.itemId)).toEqual(['c001', 'n001', 'v001']);
    expect(weak[0]).toEqual({
      lang: 'de',
      itemId: 'c001',
      axis: 'say',
      status: 'weak',
      reps: 0,
      due: '2026-11-27',
      lastSeen: '2026-11-27',
      statusSince: '2026-11-27',
      statusFrom: 'new',
      updatedAt: '2026-11-27T20:58:12.271Z',
    });
    expect(weak.every((s) => !('lastCorrect' in s))).toBe(true);
  });

  it('會的題：狀態會、第 1 階，lastCorrect 是進度檔的日期，3 天後到期', () => {
    const { file } = convertDeProgress(fixture());
    const known = file.data.itemStates.filter((s) => s.status === 'known');
    expect(known.map((s) => s.itemId)).toEqual(['n002', 'n003']);
    expect(known[0]).toMatchObject({ reps: 1, lastCorrect: '2026-11-27', due: '2026-11-30', statusFrom: 'new' });
  });

  it('匯入後全部到期：弱的當天就到期，會的三天後', () => {
    const { file } = convertDeProgress(fixture());
    expect(countDue(file.data.itemStates, '2026-11-27')).toBe(3);
    expect(countDue(file.data.itemStates, '2026-11-30')).toBe(5);
    expect(countDue(file.data.itemStates, '2026-12-30')).toBe(5);
  });

  it('history：先合併相鄰重複（8 列變 5 列），轉成 legacy 的回合紀錄', () => {
    const { file, report } = convertDeProgress(fixture());
    expect(report.historyRows).toBe(8);
    expect(report.rounds).toBe(5);
    expect(file.data.rounds.map((r) => [r.day, r.drills[0], r.scopeLabel, r.correct, r.total])).toEqual([
      ['2026-09-26', 'de.noun', '辦公室', 16, 20],
      ['2026-09-27', 'de.case', '全部', 5, 10],
      ['2026-09-27', 'de.verb', '五核心', 8, 10],
      ['2026-10-02', 'de.noun', '家庭', 11, 18],
      ['2026-10-02', 'de.noun', '家庭', 16, 18],
    ]);
    for (const round of file.data.rounds) {
      expect(round).toMatchObject({ lang: 'de', source: 'scope', legacy: true, itemIds: [] });
      expect(round.at.slice(0, 10)).toBe(round.day);
    }
  });

  it('回合的 id 是固定的，時間照順序排', () => {
    const a = convertDeProgress(fixture()).file.data.rounds;
    const b = convertDeProgress(fixture()).file.data.rounds;
    expect(a.map((r) => r.id)).toEqual(['legacy-de-01', 'legacy-de-02', 'legacy-de-03', 'legacy-de-04', 'legacy-de-05']);
    expect(b).toEqual(a);
    expect([...a].sort((x, y) => (x.at < y.at ? -1 : 1)).map((r) => r.id)).toEqual(a.map((r) => r.id));
  });

  it('整份輸出是決定性的：轉兩次一模一樣', () => {
    expect(JSON.stringify(convertDeProgress(fixture()).file)).toBe(JSON.stringify(convertDeProgress(fixture()).file));
  });

  it('重複匯入（合併）不會多出資料', async () => {
    const { file } = convertDeProgress(fixture());
    const storage = new MemoryStorage();
    await storage.importAll(file, 'merge');
    const second = await storage.importAll(file, 'merge');
    expect(second.result).toMatchObject({ itemStates: 5, rounds: 5, attempts: 0 });
    expect(await storage.listRounds('de')).toHaveLength(5);
  });

  it('合併時，匯入之後在新站練過的題不會被舊的標記蓋掉', () => {
    const { file } = convertDeProgress(fixture());
    const local = emptyData();
    local.itemStates.push({ ...(file.data.itemStates[0] as (typeof file.data.itemStates)[number]), status: 'known', reps: 1, due: '2027-01-02', updatedAt: '2026-12-30T09:00:00.000Z' });
    const merged = mergeData(local, file.data);
    expect(merged.itemStates.find((s) => s.itemId === 'c001')).toMatchObject({ status: 'known', due: '2027-01-02' });
    expect(merged.itemStates).toHaveLength(5);
  });

  it('四個練習的累計數字放進 legacy 區，不灌進作答紀錄', () => {
    const { file, report } = convertDeProgress(fixture());
    expect(file.data.attempts).toEqual([]);
    expect(file.legacy).toEqual({
      de: {
        from: 'progress.json',
        updatedAt: '2026-11-27T20:58:12.271Z',
        drills: {
          'de.case': { attempts: 27, correct: 20, lastAt: '2026-09-27' },
          'de.noun': { attempts: 62, correct: 47, lastAt: '2026-10-02' },
          'de.verb': { attempts: 11, correct: 8, lastAt: '2026-09-27' },
        },
      },
    });
    expect(report.drills.sort()).toEqual(['de.case', 'de.noun', 'de.verb']);
  });

  it('週計畫不帶：沒有任何 packState', () => {
    const { file, report } = convertDeProgress(fixture());
    expect(file.data.packStates).toEqual([]);
    expect(report.warnings).toEqual([]);
  });

  it('舊的勾選有東西的話會提醒，不會默默不見', () => {
    const input = { ...fixture(), plan: { current: 3, done: { 'w1.v1': '2026-09-20' } }, checks: { w1: { passed: true } } };
    const { file, report } = convertDeProgress(input);
    expect(file.data.packStates).toEqual([]);
    expect(report.warnings.some((w) => w.includes('週計畫') && w.includes('2 項'))).toBe(true);
  });

  it('有疑問照著帶過去', () => {
    const input = { ...fixture(), flags: { n001: { text: '為什麼是 der？', at: '2026-10-01T08:00:00.000Z' } } };
    const { file } = convertDeProgress(input);
    expect(file.data.flags).toEqual([{ lang: 'de', itemId: 'n001', text: '為什麼是 der？', at: '2026-10-01T08:00:00.000Z' }]);
  });

  it('content 裡沒有的 id、看不懂的標記、不認得的回合種類：跳過並提醒', () => {
    const input = fixture();
    (input.statuses as Record<string, string>).n999 = 'weak';
    (input.statuses as Record<string, string>).n003 = 'mastered';
    input.drills.history.push({ correct: 1, date: '2026-10-03', kind: 'quiz', scope: '', total: 2 });
    const { file, report } = convertDeProgress(input, { knownIds: new Set(['n001', 'n002', 'n003', 'c001', 'v001']) });
    expect(file.data.itemStates.map((s) => s.itemId)).toEqual(['c001', 'n001', 'n002', 'v001']);
    expect(file.data.rounds).toHaveLength(5);
    expect(report.warnings).toHaveLength(3);
    expect(report.warnings.join('\n')).toMatch(/n999/);
    expect(report.warnings.join('\n')).toMatch(/n003/);
    expect(report.warnings.join('\n')).toMatch(/quiz/);
  });

  it('沒有 updatedAt 就不轉（到期日沒得算）', () => {
    const { updatedAt: _dropped, ...rest } = fixture();
    expect(() => convertDeProgress(rest)).toThrow(/updatedAt/);
    expect(() => convertDeProgress(null)).toThrow();
  });

  it('沒有轉換規則的欄位會提醒', () => {
    const { report } = convertDeProgress({ ...fixture(), streak: 12 });
    expect(report.warnings).toEqual(['欄位 streak 沒有轉換規則，沒有帶過去']);
  });

  it('不記錄任何作答時間長度', () => {
    expect(JSON.stringify(convertDeProgress(fixture()).file)).not.toMatch(/elapsed|duration|startedAt|seconds/i);
  });

  it('報告：幾題弱、幾題會、幾筆回合', () => {
    const text = formatProgressReport(convertDeProgress(fixture()).report);
    expect(text).toContain('弱 3 題');
    expect(text).toContain('會 2 題（第 1 階，2026-11-30 到期）');
    expect(text).toContain('回合紀錄：8 列，合併相鄰重複後 5 筆');
  });
});
