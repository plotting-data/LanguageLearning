import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../core/rng';
import { DE_META, NUMBERS, TIMES } from '../../../test/de-fixtures';
import { judgeReadout, numberLogic, timeLogic } from './readout.logic';

const ctx = () => ({ rng: seededRng(1), pack: DE_META });

function time(id: string) {
  const item = TIMES.find((t) => t.id === id);
  if (!item) throw new Error(id);
  return timeLogic.build(item, ctx());
}

function number(id: string) {
  const item = NUMBERS.find((n) => n.id === id);
  if (!item) throw new Error(id);
  return numberLogic.build(item, ctx());
}

describe('judgeReadout（沿用舊頁面的規則）', () => {
  it('打對 answer 就對', () => {
    expect(judgeReadout(time('tm005').payload, 'halb sechs').ok).toBe(true);
    expect(judgeReadout(number('nm001').payload, 'eins').ok).toBe(true);
  });

  it('其他也對的說法（alt）都算對', () => {
    expect(judgeReadout(time('tm001').payload, 'drei').ok).toBe(true);
    expect(judgeReadout(time('tm001').payload, 'drei Uhr').ok).toBe(true);
    expect(judgeReadout(time('tm005').payload, 'fünf Uhr dreißig').ok).toBe(true);
    expect(judgeReadout(number('nm020').payload, 'einhundert').ok).toBe(true);
  });

  it('不管大小寫、多餘的空白、標點', () => {
    expect(judgeReadout(time('tm005').payload, '  Halb   Sechs. ').ok).toBe(true);
  });

  it('ß 可以打 ss；ä ö ü 不接受 ae oe ue', () => {
    expect(judgeReadout(number('nm008').payload, 'dreissig').ok).toBe(true);
    expect(judgeReadout(number('nm008').payload, 'dreißig').ok).toBe(true);
    expect(judgeReadout(time('tm005').payload, 'fuenf Uhr dreissig').ok).toBe(false);
    expect(judgeReadout(time('tm005').payload, 'fünf Uhr dreissig').ok).toBe(true);
  });

  it('說錯、或什麼都沒打，算錯', () => {
    expect(judgeReadout(time('tm005').payload, 'halb fünf').ok).toBe(false);
    expect(judgeReadout(number('nm001').payload, 'ein').ok).toBe(false);
    expect(judgeReadout(number('nm001').payload, '').ok).toBe(false);
  });

  it('正解寫進判定；有備註就帶著', () => {
    expect(judgeReadout(time('tm001').payload, 'x')).toEqual({ ok: false, expected: 'drei Uhr', note: '整點：數字 + Uhr' });
    expect(judgeReadout(number('nm008').payload, 'dreißig')).toEqual({ ok: true, expected: 'dreißig' });
  });
});

describe('timeLogic、numberLogic', () => {
  it('是兩個練習，各出各的檔', () => {
    expect([timeLogic.id, timeLogic.itemType, timeLogic.label]).toEqual(['de.time', 'time', '時間']);
    expect([numberLogic.id, numberLogic.itemType, numberLogic.label]).toEqual(['de.number', 'number', '數字']);
  });

  it('pool：沒有範圍條件，全部都出', () => {
    expect(timeLogic.pool(TIMES).map((t) => t.id)).toEqual(['tm001', 'tm005', 'tm009']);
    expect(numberLogic.pool(NUMBERS, { x: 'y' }).map((n) => n.id)).toEqual(['nm001', 'nm008', 'nm020']);
  });

  it('build：帶顯示的數字、正解、其他說法；時間有口語或正式的提示', () => {
    expect(time('tm005')).toEqual({
      qid: 'de.time:tm005',
      itemId: 'tm005',
      drill: 'de.time',
      axis: 'say',
      payload: { display: '5:30', answer: 'halb sechs', alt: ['fünf Uhr dreißig'], hint: '口語' },
    });
    expect(number('nm008')).toEqual({
      qid: 'de.number:nm008',
      itemId: 'nm008',
      drill: 'de.number',
      axis: 'say',
      payload: { display: '30', answer: 'dreißig', alt: [] },
    });
  });

  it('say：念 say，沒有就念 answer；題目不念', () => {
    expect(timeLogic.say(time('tm009'), 'answer')).toBe('17 Uhr 30');
    expect(timeLogic.say(time('tm005'), 'answer')).toBe('halb sechs');
    expect(numberLogic.say(number('nm020'), 'answer')).toBe('hundert');
    expect(timeLogic.say(time('tm005'), 'prompt')).toBeNull();
  });

  it('summarize 和 typed', () => {
    expect(timeLogic.summarize(time('tm005'))).toEqual({ prompt: '5:30', answer: 'halb sechs' });
    expect(numberLogic.summarize(number('nm020'))).toEqual({ prompt: '100', answer: 'hundert' });
    expect(numberLogic.typed('hundert')).toBe('hundert');
  });

  it('是打字題。題目裡的時間是內容，不是計時：沒有任何計時欄位', () => {
    expect(timeLogic.input).toBe('type');
    expect(Object.keys(time('tm005').payload).sort()).toEqual(['alt', 'answer', 'display', 'hint']);
    expect(JSON.stringify(number('nm001'))).not.toMatch(/elapsed|startedAt|duration|seconds/i);
  });
});
