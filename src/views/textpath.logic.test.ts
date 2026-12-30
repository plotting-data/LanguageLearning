import { describe, expect, it } from 'vitest';
import { STEP_TITLE, pathSteps, sayLineOf } from './textpath.logic';

describe('今天這一篇的小步驟', () => {
  it('第一次：聽、說說大意、讀、再聽', () => {
    expect(pathSteps('first', false)).toEqual(['listen', 'gist', 'read', 'relisten']);
    expect(pathSteps('first', true)).toEqual(['listen', 'gist', 'read', 'relisten']);
  });

  it('第二次：只聽；是對話就接你來說', () => {
    expect(pathSteps('again', false)).toEqual(['listen']);
    expect(pathSteps('again', true)).toEqual(['listen', 'roleplay']);
  });

  it('重述：只有一步', () => {
    expect(pathSteps('retell', true)).toEqual(['retell']);
  });

  it('每個小步驟都有名字', () => {
    for (const step of ['listen', 'gist', 'read', 'relisten', 'roleplay', 'retell'] as const) expect(STEP_TITLE[step]).not.toBe('');
  });
});

describe('第三步說哪一句', () => {
  const lines = ['a', 'b', 'c'];

  it('沒寫 say：第一行', () => {
    expect(sayLineOf({ lines })).toEqual({ index: 0, hint: undefined });
  });

  it('有寫：第幾行是從 1 算的；帶著提示', () => {
    expect(sayLineOf({ lines, say: { line: 3, hint: '換成你自己的工作' } })).toEqual({ index: 2, hint: '換成你自己的工作' });
  });

  it('寫超出範圍：用第一行', () => {
    expect(sayLineOf({ lines, say: { line: 9 } }).index).toBe(0);
    expect(sayLineOf({ lines, say: { line: 0 } }).index).toBe(0);
  });
});
