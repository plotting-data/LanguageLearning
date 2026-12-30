import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../core/rng';
import { DE_META, SENTENCES, sentence } from '../../../test/de-fixtures';
import { matchesSentence, sentenceLogic } from './sentence.logic';

function question(id: string) {
  return sentenceLogic.build(sentence(id), { rng: seededRng(1), pack: DE_META });
}

describe('sentenceLogic：自評的句子練習', () => {
  it('是自評的練習：說出來（也可以打），對錯自己按', () => {
    expect(sentenceLogic.selfRated).toBe(true);
    expect(sentenceLogic.input).toBe('speak');
    expect([sentenceLogic.id, sentenceLogic.itemType, sentenceLogic.label]).toEqual(['de.sentence', 'sentence', '句子']);
  });

  it('pool：依來源、課篩', () => {
    expect(sentenceLogic.pool(SENTENCES).map((s) => s.id)).toEqual(SENTENCES.map((s) => s.id));
    expect(sentenceLogic.pool(SENTENCES, { source: 'own' }).map((s) => s.id)).toEqual(['s001', 's002']);
    expect(sentenceLogic.pool(SENTENCES, { source: 'textbook', lesson: 'L1' }).map((s) => s.id)).toEqual(['tb001', 'tb002']);
    expect(sentenceLogic.pool(SENTENCES, { lesson: ['L1', 'L2'] }).map((s) => s.id)).toEqual(['tb001', 'tb002', 'tb010']);
  });

  it('build：題目是中文句意；正解是德文句子', () => {
    expect(question('tb001')).toEqual({
      qid: 'de.sentence:tb001',
      itemId: 'tb001',
      drill: 'de.sentence',
      axis: 'say',
      payload: { prompt: '你從哪裡來？', fromCue: false, zh: '你從哪裡來？', text: 'Woher kommst du?', sourceLabel: '課本 L1', note: 'Woher 配 kommen' },
    });
  });

  it('build：有情境提示（cue）就用它當題目，不用翻譯', () => {
    const p = question('tb010').payload;
    expect(p.prompt).toBe('你在月台上講電話，車來了');
    expect(p.fromCue).toBe(true);
    expect(p.zh).toBe('我現在要上地鐵。');
  });

  it('build：我寫的句子帶原句和為什麼改', () => {
    expect(question('s001').payload).toMatchObject({ sourceLabel: '我寫的', original: 'Ich habe ein Tisch.', why: '陽性受格 ein → einen' });
    expect(question('s002').payload).not.toHaveProperty('original');
  });

  it('judge：對錯就是使用者自己按的，不比對打的字', () => {
    const q = question('tb001');
    expect(sentenceLogic.judge(q, { typed: '完全不一樣', ok: true })).toEqual({ ok: true, expected: 'Woher kommst du?' });
    expect(sentenceLogic.judge(q, { typed: 'Woher kommst du?', ok: false })).toEqual({ ok: false, expected: 'Woher kommst du?' });
  });

  it('typed：記使用者打的字；用說的、沒打就是空字串', () => {
    expect(sentenceLogic.typed({ typed: '  Woher kommst du ', ok: true })).toBe('Woher kommst du');
    expect(sentenceLogic.typed({ typed: '', ok: false })).toBe('');
    expect(sentenceLogic.typed({ typed: '   ', ok: true })).toBe('');
  });

  it('say：念德文句子（引擎在按「看答案」時念）；題目不念', () => {
    expect(sentenceLogic.say(question('tb001'), 'answer')).toBe('Woher kommst du?');
    expect(sentenceLogic.say(question('tb001'), 'prompt')).toBeNull();
  });

  it('summarize：題目和正解', () => {
    expect(sentenceLogic.summarize(question('tb001'))).toEqual({ prompt: '你從哪裡來？', answer: 'Woher kommst du?' });
    expect(sentenceLogic.summarize(question('tb010')).prompt).toBe('你在月台上講電話，車來了');
  });

  it('matchesSentence：打的字和答案一樣嗎（只是提醒）', () => {
    expect(matchesSentence('woher kommst du', 'Woher kommst du?')).toBe(true);
    expect(matchesSentence('Ich heisse Anna', 'Ich heiße Anna.')).toBe(true);
    expect(matchesSentence('Woher bist du?', 'Woher kommst du?')).toBe(false);
    expect(matchesSentence('', 'Woher kommst du?')).toBe(false);
    expect(matchesSentence('  ', '')).toBe(false);
  });

  it('沒有任何計時欄位', () => {
    expect(JSON.stringify(question('s001'))).not.toMatch(/time|elapsed|startedAt|duration|seconds/i);
  });
});
