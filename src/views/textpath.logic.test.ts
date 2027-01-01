import { describe, expect, it } from 'vitest';
import { STEP_TITLE, outHint, pathSteps, safeOutUrl, sayLineOf, uncoveredPart } from './textpath.logic';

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

describe('聽和讀為主的語言（法文）：都不用開口', () => {
  const quiet = { produce: false };

  it('第一次和德文一樣；有寫大意的話最前面多一步', () => {
    expect(pathSteps('first', true, quiet)).toEqual(['listen', 'gist', 'read', 'relisten']);
    expect(pathSteps('first', true, { ...quiet, intro: true })).toEqual(['intro', 'listen', 'gist', 'read', 'relisten']);
  });

  it('第二次只聽：是對話也不接你來說', () => {
    expect(pathSteps('again', true, quiet)).toEqual(['listen']);
    expect(pathSteps('again', false, quiet)).toEqual(['listen']);
  });

  it('第三次：不看字再聽一遍、說說大意、對照原文，沒有重述', () => {
    expect(pathSteps('retell', true, quiet)).toEqual(['listen', 'gist', 'check']);
  });

  it('大意只在第一次讀', () => {
    expect(pathSteps('again', true, { ...quiet, intro: true })).toEqual(['listen']);
    expect(pathSteps('retell', true, { ...quiet, intro: true })).toEqual(['listen', 'gist', 'check']);
  });
});

describe('要開口的語言（德文）：有沒有給選項都一樣', () => {
  it('沒給、或說要開口：和原本的三種一模一樣', () => {
    for (const options of [undefined, {}, { produce: true }]) {
      expect(pathSteps('first', true, options)).toEqual(['listen', 'gist', 'read', 'relisten']);
      expect(pathSteps('again', true, options)).toEqual(['listen', 'roleplay']);
      expect(pathSteps('again', false, options)).toEqual(['listen']);
      expect(pathSteps('retell', true, options)).toEqual(['retell']);
    }
  });

  it('德文的文章有寫大意的話也會先讀（看的是內容，不是語言）', () => {
    expect(pathSteps('first', false, { intro: true })[0]).toBe('intro');
  });
});

describe('站外的那一步', () => {
  it('同一段三次，每一次的看法不一樣', () => {
    const hints = (['first', 'again', 'retell'] as const).map((stage) => outHint(stage, '法文'));
    expect(new Set(hints).size).toBe(3);
    expect(hints[1]).toContain('法文字幕');
    expect(hints[2]).toContain('不看字幕');
  });

  it('連結只開 https 的', () => {
    expect(safeOutUrl('https://www.youtube.com/watch?v=abc')).toBe('https://www.youtube.com/watch?v=abc');
    expect(safeOutUrl('  https://example.com/a  ')).toBe('https://example.com/a');
    for (const bad of [undefined, '', 'http://example.com', 'javascript:alert(1)', 'https://exa mple.com', 'data:text/html,hi']) {
      expect(safeOutUrl(bad)).toBeUndefined();
    }
  });
});

describe('拆開查的字：哪一段沒有註解', () => {
  it('都查到了：空的', () => {
    expect(uncoveredPart("j'ai", ["j'", 'ai'])).toBe('');
    expect(uncoveredPart('dis-moi', ['dis', 'moi'])).toBe('');
    expect(uncoveredPart('a-t-il', ['a', 't', 'il'])).toBe('');
  });

  it('有一段沒查到：就是那一段', () => {
    expect(uncoveredPart("l'addition", ["l'"])).toBe('addition');
    expect(uncoveredPart('donne-moi', ['moi'])).toBe('donne');
    expect(uncoveredPart("qu'est-ce", ["qu'"])).toBe('est-ce');
  });

  it('查到的那一段剛好也出現在沒查到的那一段裡：不會把它削掉一塊', () => {
    expect(uncoveredPart('laisse-la', ['la'])).toBe('laisse');
    expect(uncoveredPart('appelle-le', ['le'])).toBe('appelle');
    expect(uncoveredPart('parle-le', ['le'])).toBe('parle');
    expect(uncoveredPart("l'allée", ["l'"])).toBe('allée');
  });

  it('查到的一段可以是連字號連著的一串；大小寫不管', () => {
    expect(uncoveredPart("Qu'est-ce", ["Qu'", 'est-ce'])).toBe('');
    expect(uncoveredPart("l'après-midi", ["l'", 'après-midi'])).toBe('');
    expect(uncoveredPart("l'après-midi", ["l'"])).toBe('après-midi');
  });

  it('彎的撇號和直的一樣算（查到的段傳進來是直的）', () => {
    expect(uncoveredPart('l’addition', ["l'"])).toBe('addition');
    expect(uncoveredPart('l’addition', ['l’'])).toBe('addition');
    expect(uncoveredPart('Qu’est-ce', ["Qu'", 'est-ce'])).toBe('');
  });
});
