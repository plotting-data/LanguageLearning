import { describe, expect, it } from 'vitest';
import { norm } from '../../../core/normalize';
import { seededRng } from '../../../core/rng';
import { DE_META, ORDERS, orderItem } from '../../../test/de-fixtures';
import { joinTokens, judgeOrder, orderLogic, scramble } from './order.logic';

function question(id: string, seed = 1) {
  return orderLogic.build(orderItem(id), { rng: seededRng(seed), pack: DE_META });
}

function judge(id: string, tokens: string[]) {
  return judgeOrder(question(id).payload, tokens);
}

describe('judgeOrder（沿用舊頁面的規則）', () => {
  it('排成正解就對', () => {
    expect(judge('o001', ['Ich', 'lerne', 'Deutsch.']).ok).toBe(true);
  });

  it('順序不對就錯', () => {
    expect(judge('o001', ['Lerne', 'ich', 'Deutsch.']).ok).toBe(false);
    expect(judge('o001', ['lerne', 'Ich', 'Deutsch.']).ok).toBe(false);
  });

  it('其他也對的排法（alt）都算對', () => {
    expect(judge('o008', ['Heute', 'bin', 'ich', 'müde.']).ok).toBe(true);
    // 字塊是「Heute」「ich」，排成 alt 的順序時大小寫和標點位置會不一樣，比對時不管。
    expect(judge('o008', ['ich', 'bin', 'Heute', 'müde.']).ok).toBe(true);
    expect(judge('o008', ['bin', 'ich', 'Heute', 'müde.']).ok).toBe(false);
  });

  it('多字的字塊照樣用空白接起來比', () => {
    expect(judge('o022', ['Ich', 'fahre', 'jeden Tag', 'mit dem Bus', 'zur Arbeit.']).ok).toBe(true);
    expect(judge('o022', ['Ich', 'fahre', 'zur Arbeit.', 'jeden Tag', 'mit dem Bus']).ok).toBe(false);
  });

  it('沒排完、或什麼都沒排（「不知道」）算錯', () => {
    expect(judge('o001', ['Ich', 'lerne']).ok).toBe(false);
    expect(judge('o001', []).ok).toBe(false);
  });

  it('正解寫進判定；有備註就帶著', () => {
    expect(judge('o008', [])).toEqual({ ok: false, expected: 'Heute bin ich müde.', note: '兩種都對' });
    expect(judge('o001', ['Ich', 'lerne', 'Deutsch.'])).toEqual({ ok: true, expected: 'Ich lerne Deutsch.' });
  });
});

describe('scramble：洗字塊', () => {
  it('字塊一個不少、一個不多', () => {
    for (const item of ORDERS) {
      for (let seed = 0; seed < 20; seed++) {
        const out = scramble(item.tokens, [item.answer, ...(item.alt ?? [])], seededRng(seed));
        expect([...out].sort()).toEqual([...item.tokens].sort());
      }
    }
  });

  it('洗完不會剛好就是正解，也不會剛好是另一種對的排法', () => {
    for (const item of ORDERS) {
      const answers = [item.answer, ...(item.alt ?? [])].map((a) => norm(a));
      for (let seed = 0; seed < 50; seed++) {
        const out = scramble(item.tokens, [item.answer, ...(item.alt ?? [])], seededRng(seed));
        expect(answers, `${item.id} seed ${seed}`).not.toContain(norm(joinTokens(out)));
      }
    }
  });

  it('只有一種排法（一個字塊）就算了，不會卡住', () => {
    expect(scramble(['Hallo!'], ['Hallo!'], seededRng(1))).toEqual(['Hallo!']);
  });

  it('同一個種子洗出來一樣（亂數是注入的）', () => {
    const item = orderItem('o022');
    expect(scramble(item.tokens, [item.answer], seededRng(5))).toEqual(scramble(item.tokens, [item.answer], seededRng(5)));
  });
});

describe('orderLogic', () => {
  it('pool：沒有範圍條件，全部都出', () => {
    expect(orderLogic.pool(ORDERS).map((o) => o.id)).toEqual(ORDERS.map((o) => o.id));
    expect(orderLogic.pool(ORDERS, { anything: 'x' }).map((o) => o.id)).toEqual(ORDERS.map((o) => o.id));
  });

  it('build：帶中文、洗過的字塊、正解、其他排法、提示', () => {
    const q = question('o022');
    expect(q).toMatchObject({ qid: 'de.order:o022', itemId: 'o022', drill: 'de.order', axis: 'say' });
    expect(q.payload).toMatchObject({ zh: '我每天搭公車去上班。', answer: 'Ich fahre jeden Tag mit dem Bus zur Arbeit.', alt: [], hint: '時間 → 方式 → 地點' });
    expect([...q.payload.tokens].sort()).toEqual([...orderItem('o022').tokens].sort());
    expect(question('o008').payload.alt).toEqual(['Ich bin heute müde.']);
    expect(question('o001').payload).not.toHaveProperty('hint');
  });

  it('say：答完念正解；題目不念', () => {
    expect(orderLogic.say(question('o008'), 'answer')).toBe('Heute bin ich müde.');
    expect(orderLogic.say(question('o008'), 'prompt')).toBeNull();
  });

  it('summarize 和 typed：作答紀錄記的是排出來的句子', () => {
    expect(orderLogic.summarize(question('o001'))).toEqual({ prompt: '我學德文。', answer: 'Ich lerne Deutsch.' });
    expect(orderLogic.typed(['Lerne', 'ich', 'Deutsch.'])).toBe('Lerne ich Deutsch.');
    expect(orderLogic.typed([])).toBe('');
  });

  it('是排字塊的題（不用鍵盤），沒有任何計時欄位', () => {
    expect(orderLogic.input).toBe('arrange');
    expect(JSON.stringify(question('o001'))).not.toMatch(/time|elapsed|startedAt|duration|seconds/i);
  });
});
