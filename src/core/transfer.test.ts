import { describe, expect, it } from 'vitest';
import { EXPORT_FORMAT, EXPORT_VERSION, emptyData, mergeData, resolveImport, type ExportData, type ExportFile } from './transfer';
import type { Attempt, ItemState, PackState } from './types';

function st(itemId: string, updatedAt: string, status: 'weak' | 'known' = 'known'): ItemState {
  return {
    lang: 'de',
    itemId,
    axis: 'say',
    status,
    reps: status === 'known' ? 1 : 0,
    due: '2027-01-02',
    lastSeen: '2026-12-30',
    statusSince: '2026-12-30',
    statusFrom: 'new',
    updatedAt,
  };
}

function at(id: string, itemId = 'n001'): Attempt {
  return {
    id,
    lang: 'de',
    itemId,
    drill: 'de.noun',
    ok: false,
    typed: 'die Tisch',
    expected: 'der Tisch',
    at: '2026-12-30T09:00:00.000Z',
    day: '2026-12-30',
  };
}

function planState(done: Record<string, string>, updatedAt: string): PackState {
  return { lang: 'de', kind: 'plan', id: 'main', value: { done }, updatedAt };
}

function data(partial: Partial<ExportData>): ExportData {
  return { ...emptyData(), ...partial };
}

describe('mergeData', () => {
  it('每題狀態：updatedAt 較新的贏；一樣新保留本機', () => {
    const local = data({ itemStates: [st('n001', '2026-12-30T10:00:00Z', 'weak'), st('n002', '2026-12-30T10:00:00Z')] });
    const incoming = data({
      itemStates: [st('n001', '2026-12-31T10:00:00Z', 'known'), st('n002', '2026-12-29T10:00:00Z', 'weak'), st('n003', '2026-12-01T00:00:00Z')],
    });
    const merged = mergeData(local, incoming);
    const byId = Object.fromEntries(merged.itemStates.map((s) => [s.itemId, s.status]));
    expect(byId).toEqual({ n001: 'known', n002: 'known', n003: 'known' });
  });

  it('同一個 id 在不同語言是不同的題', () => {
    const de = st('v001', '2026-12-30T10:00:00Z');
    const es = { ...st('v001', '2026-12-30T10:00:00Z'), lang: 'es' as const };
    expect(mergeData(data({ itemStates: [de] }), data({ itemStates: [es] })).itemStates).toHaveLength(2);
  });

  it('作答紀錄和回合以 id 聯集，不會重複', () => {
    const merged = mergeData(data({ attempts: [at('a1'), at('a2')] }), data({ attempts: [at('a2'), at('a3')] }));
    expect(merged.attempts.map((a) => a.id).sort()).toEqual(['a1', 'a2', 'a3']);
  });

  it('週計畫勾選：聯集，同一項取較早的日期', () => {
    const local = data({ packStates: [planState({ 'w1.v1': '2026-12-30', 'w1.n1': '2026-12-20' }, '2026-12-30T00:00:00Z')] });
    const incoming = data({ packStates: [planState({ 'w1.v1': '2026-12-25', 'w1.check': '2026-12-31' }, '2026-12-31T00:00:00Z')] });
    const merged = mergeData(local, incoming);
    expect(merged.packStates).toHaveLength(1);
    expect(merged.packStates[0]?.value).toEqual({
      done: { 'w1.v1': '2026-12-25', 'w1.n1': '2026-12-20', 'w1.check': '2026-12-31' },
    });
  });

  it('其他 packState：updatedAt 較新的贏', () => {
    const a: PackState = { lang: 'de', kind: 'unit', id: 'u01', value: { passed: 1 }, updatedAt: '2026-12-30T00:00:00Z' };
    const b: PackState = { ...a, value: { passed: 2 }, updatedAt: '2026-12-31T00:00:00Z' };
    expect(mergeData(data({ packStates: [a] }), data({ packStates: [b] })).packStates[0]?.value).toEqual({ passed: 2 });
    expect(mergeData(data({ packStates: [b] }), data({ packStates: [a] })).packStates[0]?.value).toEqual({ passed: 2 });
  });

  it('文章的讀聽紀錄：聯集，同一筆只要有一邊說了就算說了', () => {
    const phone: PackState = {
      lang: 'de',
      kind: 'text',
      id: 'tx016',
      value: { seen: [{ day: '2026-12-29', stage: 'first' }, { day: '2026-12-30', stage: 'again', said: true }] },
      updatedAt: '2026-12-30T08:00:00Z',
    };
    const laptop: PackState = {
      ...phone,
      value: { seen: [{ day: '2026-12-29', stage: 'first', said: true }, { day: '2026-12-31', stage: 'free', mode: 'read' }] },
      updatedAt: '2026-12-31T08:00:00Z',
    };
    const expected = {
      seen: [
        { day: '2026-12-29', stage: 'first', said: true },
        { day: '2026-12-30', stage: 'again', said: true },
        { day: '2026-12-31', stage: 'free', mode: 'read' },
      ],
    };
    const ab = mergeData(data({ packStates: [phone] }), data({ packStates: [laptop] })).packStates[0];
    const ba = mergeData(data({ packStates: [laptop] }), data({ packStates: [phone] })).packStates[0];
    expect(ab?.value).toEqual(expected);
    expect(ba?.value).toEqual(expected);
    expect(ab?.updatedAt).toBe('2026-12-31T08:00:00Z');
    // 同一份合併兩次，結果一樣。
    const again = mergeData(data({ packStates: [ab as PackState] }), data({ packStates: [laptop] })).packStates[0];
    expect(again?.value).toEqual(expected);
  });

  it('點字紀錄：每個字取較晚點的那一天，兩邊的字都留著', () => {
    const phone: PackState = { lang: 'de', kind: 'gloss', id: 'main', value: { clicked: { n001: '2026-12-30', '~wetter': '2026-12-28' } }, updatedAt: '2026-12-30T08:00:00Z' };
    const laptop: PackState = { ...phone, value: { clicked: { n001: '2026-12-29', wd003: '2026-12-31' } }, updatedAt: '2026-12-31T08:00:00Z' };
    const expected = { clicked: { n001: '2026-12-30', '~wetter': '2026-12-28', wd003: '2026-12-31' } };
    const ab = mergeData(data({ packStates: [phone] }), data({ packStates: [laptop] })).packStates[0];
    const ba = mergeData(data({ packStates: [laptop] }), data({ packStates: [phone] })).packStates[0];
    expect(ab?.value).toEqual(expected);
    expect(ba?.value).toEqual(expected);
    expect(ab?.updatedAt).toBe('2026-12-31T08:00:00Z');
    // 形狀壞掉的那一邊當成空的，不會把另一邊弄丟。
    const broken: PackState = { ...phone, value: 'x', updatedAt: '2027-01-01T00:00:00Z' };
    expect(mergeData(data({ packStates: [phone] }), data({ packStates: [broken] })).packStates[0]?.value).toEqual(phone.value);
  });

  it('有疑問：at 較新的贏；今天碰過：聯集', () => {
    const merged = mergeData(
      data({
        flags: [{ lang: 'de', itemId: 'n001', text: '舊的', at: '2026-12-01T00:00:00Z' }],
        touches: [{ lang: 'de', day: '2026-12-29', how: 'tick', at: '2026-12-29T10:00:00Z' }],
      }),
      data({
        flags: [{ lang: 'de', itemId: 'n001', text: '新的', at: '2026-12-30T00:00:00Z' }],
        touches: [
          { lang: 'de', day: '2026-12-29', how: 'open', at: '2026-12-29T12:00:00Z' },
          { lang: 'ja', day: '2026-12-29', how: 'tick', at: '2026-12-29T12:00:00Z' },
        ],
      }),
    );
    expect(merged.flags[0]?.text).toBe('新的');
    expect(merged.touches).toHaveLength(2);
  });

  it('設定保留本機的', () => {
    const merged = mergeData(data({ settings: { rate: 0.75 } }), data({ settings: { rate: 1.25, speakAnswer: false } }));
    expect(merged.settings).toEqual({ rate: 0.75 });
  });
});

describe('resolveImport', () => {
  const file: ExportFile = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: '2026-12-30T00:00:00Z',
    appVersion: 'test',
    data: data({ itemStates: [st('n002', '2026-12-30T10:00:00Z')], attempts: [at('a9')], settings: { rate: 1.25 } }),
    legacy: { de: { drills: { nouns: { attempts: 62, correct: 47 } } } },
  };
  const local = { data: data({ itemStates: [st('n001', '2026-12-30T10:00:00Z')], settings: { rate: 0.75 } }), legacy: { de: 'mine' } };

  it('覆蓋：站裡只剩匯入檔的內容，設定也換掉', () => {
    const out = resolveImport(local, file, 'replace');
    expect(out.data.itemStates.map((s) => s.itemId)).toEqual(['n002']);
    expect(out.data.settings).toEqual({ rate: 1.25 });
    expect(out.legacy).toEqual(file.legacy);
    expect(out.report).toMatchObject({ mode: 'replace', incoming: { itemStates: 1, attempts: 1 }, result: { itemStates: 1, attempts: 1 } });
  });

  it('合併：兩邊都留，設定和已有的 legacy 保留本機', () => {
    const out = resolveImport(local, file, 'merge');
    expect(out.data.itemStates.map((s) => s.itemId).sort()).toEqual(['n001', 'n002']);
    expect(out.data.settings).toEqual({ rate: 0.75 });
    expect(out.legacy).toEqual({ de: 'mine' });
    expect(out.report.result).toMatchObject({ itemStates: 2, attempts: 1 });
  });
});
