import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../core/rng';
import { CASES, DE_META, caseItem } from '../../../test/de-fixtures';
import { caseAsk, caseLogic, fillTemplate, judgeCase, splitTemplate } from './case.logic';

function question(id: string) {
  return caseLogic.build(caseItem(id), { rng: seededRng(1), pack: DE_META });
}

function judge(id: string, typed: string) {
  return judgeCase(question(id).payload, typed);
}

describe('judgeCase（沿用舊頁面的規則）', () => {
  it('打對冠詞就對', () => {
    expect(judge('c001', 'den').ok).toBe(true);
    expect(judge('c013', 'einen').ok).toBe(true);
    expect(judge('c023', 'keine').ok).toBe(true);
  });

  it('不管大小寫、前後空白、句尾標點', () => {
    expect(judge('c001', '  DEN. ').ok).toBe(true);
    // 句首的冠詞在答案裡是大寫，打小寫也對。
    expect(judge('c009', 'der').ok).toBe(true);
    expect(judge('c009', 'Der').ok).toBe(true);
  });

  it('格不對、類型不對都算錯', () => {
    expect(judge('c001', 'der').ok).toBe(false);
    expect(judge('c001', 'einen').ok).toBe(false);
    expect(judge('c031', 'den').ok).toBe(false);
  });

  it('介詞＋冠詞題要打整段，該縮就縮', () => {
    expect(judge('c038', 'im').ok).toBe(true);
    expect(judge('c038', 'in dem').ok).toBe(false);
    expect(judge('c038', 'dem').ok).toBe(false);
    expect(judge('c050', 'in der').ok).toBe(true);
    expect(judge('c050', 'in  der').ok).toBe(true);
    expect(judge('c050', 'der').ok).toBe(false);
  });

  it('什麼都沒打（「不知道」）算錯', () => {
    expect(judge('c001', '').ok).toBe(false);
  });

  it('正解寫進判定；有備註就帶著', () => {
    expect(judge('c001', 'der')).toEqual({ ok: false, expected: 'den', note: '陽性受格 der → den' });
    expect(judge('c013', 'einen')).toEqual({ ok: true, expected: 'einen' });
  });
});

describe('題目的空格', () => {
  it('splitTemplate：空格前後兩段', () => {
    expect(splitTemplate('Ich kaufe ___ Tisch.')).toEqual(['Ich kaufe ', ' Tisch.']);
    expect(splitTemplate('___ Tisch ist schön.')).toEqual(['', ' Tisch ist schön.']);
    expect(splitTemplate('Ich fahre mit _____ Bus.')).toEqual(['Ich fahre mit ', ' Bus.']);
  });

  it('fillTemplate：把空格換成答案', () => {
    expect(fillTemplate('Ich kaufe ___ Tisch.', 'den')).toBe('Ich kaufe den Tisch.');
    expect(fillTemplate('Er ist ___ Büro.', 'im')).toBe('Er ist im Büro.');
  });

  it('caseAsk：介詞＋冠詞題說明要打整段', () => {
    expect(caseAsk('contr')).toBe('介詞 + 冠詞');
    expect(caseAsk('def')).toBe('冠詞');
    expect(caseAsk('neg')).toBe('冠詞');
  });
});

describe('caseLogic', () => {
  it('pool：依格、冠詞類型、性別篩', () => {
    expect(caseLogic.pool(CASES).map((c) => c.id)).toEqual(CASES.map((c) => c.id));
    expect(caseLogic.pool(CASES, { caseType: 'dat' }).map((c) => c.id)).toEqual(['c031', 'c038', 'c050']);
    expect(caseLogic.pool(CASES, { artType: 'contr' }).map((c) => c.id)).toEqual(['c038', 'c050']);
    expect(caseLogic.pool(CASES, { caseType: 'akk', gender: 'm' }).map((c) => c.id)).toEqual(['c001', 'c013']);
    expect(caseLogic.pool(CASES, { caseType: 'akk', artType: ['def', 'neg'] }).map((c) => c.id)).toEqual(['c001', 'c023']);
  });

  it('build：帶題目、格的顯示名、為什麼是這個格', () => {
    expect(question('c001')).toEqual({
      qid: 'de.case:c001',
      itemId: 'c001',
      drill: 'de.case',
      axis: 'say',
      payload: {
        template: 'Ich kaufe ___ Tisch.',
        answer: 'den',
        zh: '我買這張桌子。',
        artType: 'def',
        caseLabel: '受格',
        gender: 'm',
        noun: 'der Tisch',
        trigger: 'kaufen 的受詞 → 受格',
        options: ['der', 'die', 'das', 'den', 'dem'],
        note: '陽性受格 der → den',
      },
    });
  });

  it('提示的選項：題目自己有就用自己的，沒有就用 pack.json 那一類的預設', () => {
    expect(question('c013').payload.options).toEqual(['ein', 'eine', 'einen', 'einem', 'einer']);
    expect(question('c023').payload.options).toEqual(['kein', 'keine', 'keinen', 'keinem', 'keiner']);
    expect(question('c038').payload.options).toEqual(['im', 'ins', 'in der', 'in die', 'in den']);
  });

  it('pack 沒有預設選項也不會壞：就是沒有提示', () => {
    const { options: _none, ...bare } = DE_META;
    expect(caseLogic.build(caseItem('c013'), { rng: seededRng(1), pack: bare }).payload.options).toEqual([]);
  });

  it('say：答完念整句；題目不念', () => {
    expect(caseLogic.say(question('c001'), 'answer')).toBe('Ich kaufe den Tisch.');
    expect(caseLogic.say(question('c038'), 'answer')).toBe('Er ist im Büro.');
    expect(caseLogic.say(question('c001'), 'prompt')).toBeNull();
  });

  it('summarize：中文當題目，整句把答案框起來', () => {
    expect(caseLogic.summarize(question('c001'))).toEqual({ prompt: '我買這張桌子。', answer: 'Ich kaufe [den] Tisch.' });
    expect(caseLogic.typed('  den ')).toBe('den');
  });

  it('是打字題，沒有選擇模式，也沒有任何計時欄位', () => {
    expect(caseLogic.input).toBe('type');
    expect(JSON.stringify(question('c001'))).not.toMatch(/time|elapsed|startedAt|duration|seconds/i);
  });
});
