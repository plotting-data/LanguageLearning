import { act, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { PLAN_STATE_ID, PLAN_STATE_KIND } from '../../core/plan';
import { attempt, state } from '../../storage/contract';
import { deContent } from '../../test/de-pack';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { App } from '../App';
import type { ContentService } from '../services/content';
import { recordLookup } from '../services/reading';

// 檢視的畫面：從路由進去，用假的服務（記憶體儲存、假語音、七個練習都在的德文假內容）。

function services(options: Parameters<typeof makeServices>[0] = {}): TestServices {
  return makeServices({ ...options, overrides: { content: deContent(), ...options.overrides } });
}

async function open(s: TestServices, hash: string) {
  window.location.hash = hash;
  const view = renderWith(s, <App />);
  await waitFor(() => expect(document.querySelector('.topbar')).toBeTruthy());
  await waitFor(() => expect(document.body.textContent).not.toContain('載入中'));
  return view;
}

/** 等預設的 voice 猜好（之後按播音才會用到它）。 */
async function voiceReady(s: TestServices): Promise<void> {
  await waitFor(async () => expect((await s.storage.getSettings()).voices.de).toBe('uri:Anna'));
}

const weak = (id: string) => state(id, { status: 'weak', reps: 0, due: '2026-12-31' });

beforeEach(() => {
  window.location.hash = '';
});

describe('德文首頁：檢視的入口與每個練習的範圍', () => {
  it('連到文章和三個檢視；週計畫搬到計畫頁，這一頁寫新題從哪一段來', async () => {
    await open(services(), '#/de');
    expect(screen.getByRole('link', { name: '文章' }).getAttribute('href')).toBe('#/de/texts');
    const views = screen.getByRole('region', { name: '檢視' });
    expect(within(views).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#/de/sentences', '#/de/grammar', '#/de/errors']);
    const plan = screen.getByRole('region', { name: '計畫到哪裡' });
    expect(within(plan).getByRole('link', { name: '看整個計畫' }).getAttribute('href')).toBe('#/de/plan');
    expect(within(plan).getByText('核心集之外的新題，從週計畫「動詞衝刺」這一段來。')).toBeTruthy();
  });

  it('這些入口平常收在「自己挑著練」裡；展開過之後，離開再回來還是展開的', async () => {
    const view = await open(services(), '#/de');
    const pick = () => document.querySelector('details.pick') as HTMLDetailsElement;
    expect(pick().open).toBe(false);
    expect(pick().querySelector('summary')?.textContent).toContain('自己挑著練');
    // 單獨開一輪複習、文章、檢視、七個練習都在裡面；今天的三步和計畫到哪裡不在裡面。
    expect(Array.from(pick().querySelectorAll('section')).map((el) => el.getAttribute('aria-label'))).toEqual([
      '今天的複習',
      '讀與聽',
      '檢視',
      '名詞性別',
      '動詞反射',
      '格填空',
      '語序',
      '時間',
      '數字',
      '句子',
    ]);
    // 不走三步、單獨開一輪今天的複習的入口還在。
    expect(within(pick()).getByRole('link', { name: /^複習一輪/ }).getAttribute('href')).toBe('#/de/round?src=due');
    expect(pick().contains(screen.getByRole('region', { name: '今天可以做的' }))).toBe(false);
    expect(pick().contains(screen.getByRole('region', { name: '計畫到哪裡' }))).toBe(false);

    // 點那一列展開。瀏覽器是展開之後才通知（toggle），等它通知完。
    const toggle = async () => {
      const details = pick();
      const told = new Promise((resolve) => details.addEventListener('toggle', resolve, { once: true }));
      fireEvent.click(details.querySelector('summary') as HTMLElement);
      await told;
    };
    await toggle();
    expect(pick().open).toBe(true);
    view.unmount();
    const again = await open(services(), '#/de');
    expect(pick().open).toBe(true);
    // 別的語言的不會跟著展開（這份假內容不分語言，法文的網址開的也是同一包）。
    again.unmount();
    const other = await open(services(), '#/fr');
    expect(pick().open).toBe(false);
    other.unmount();
    // 收回去，之後的測試從收著的開始。
    await open(services(), '#/de');
    await toggle();
    expect(pick().open).toBe(false);
  });

  it('七個練習都列出來，每個都能用「全部」開一輪', async () => {
    await open(services(), '#/de');
    const expected: [string, string][] = [
      ['名詞性別', 'de.noun'],
      ['動詞反射', 'de.verb'],
      ['格填空', 'de.case'],
      ['語序', 'de.order'],
      ['時間', 'de.time'],
      ['數字', 'de.number'],
      ['句子', 'de.sentence'],
    ];
    for (const [label, id] of expected) {
      const section = screen.getByRole('region', { name: label });
      expect(within(section).getByRole('link', { name: /^全部/ }).getAttribute('href'), label).toBe(`#/de/round?drill=${id}`);
    }
  });

  it('有範圍條件的練習：範圍收在「依範圍」裡，點開可以依範圍開一輪', async () => {
    await open(services(), '#/de');
    const verbs = screen.getByRole('region', { name: '動詞反射' });
    const details = verbs.querySelector('details.scopes') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(within(details).getByText('6 個')).toBeTruthy();
    expect(within(details).getByRole('link', { name: /五核心/ }).getAttribute('href')).toBe('#/de/round?drill=de.verb&sets=core');
    expect(within(details).getByRole('link', { name: /可分/ }).getAttribute('href')).toBe('#/de/round?drill=de.verb&kind=separable');

    const cases = screen.getByRole('region', { name: '格填空' });
    expect(within(cases).getByRole('link', { name: /介詞\+冠詞/ }).getAttribute('href')).toBe('#/de/round?drill=de.case&artType=contr');
    const sentences = screen.getByRole('region', { name: '句子' });
    expect(within(sentences).getByRole('link', { name: /我寫的/ }).getAttribute('href')).toBe('#/de/round?drill=de.sentence&source=own');
    expect(within(sentences).getByRole('link', { name: /^L1/ }).getAttribute('href')).toBe('#/de/round?drill=de.sentence&lesson=L1');
    // 沒有範圍條件的練習只有「全部」。
    expect(screen.getByRole('region', { name: '語序' }).querySelector('details')).toBeNull();
  });

  it('到期數把每種練習都算進去', async () => {
    const s = services();
    for (const id of ['n001', 'v001', 'c001', 'o001', 'tm001', 'nm001', 's001']) await s.storage.setItemState(state(id, { due: '2026-12-01' }));
    await open(s, '#/de');
    expect(screen.getByText('到期 7')).toBeTruthy();
  });
});

describe('句子庫的畫面', () => {
  it('列出句子；按喇叭在同一個點擊裡念出來', async () => {
    const s = services();
    await open(s, '#/de/sentences');
    await voiceReady(s);
    expect(screen.getByRole('heading', { name: '句子庫' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '‹ 德文' }).getAttribute('href')).toBe('#/de');
    fireEvent.click(screen.getByRole('button', { name: '念：Woher kommst du?' }));
    // 這裡沒有 await：click 一回來就要已經念了（iOS 的要求）。
    expect(s.speech.spoken).toEqual([{ text: 'Woher kommst du?', lang: 'de-DE', rate: 1, voice: 'Anna' }]);
    expect(s.tts.unlocked).toBe(true);
  });

  it('網址帶來源：只看我寫的；錯誤分類顯示模式的名稱；去練連到句子練習', async () => {
    await open(services(), '#/de/sentences?source=own');
    expect(screen.getByText('Ich habe einen Tisch.')).toBeTruthy();
    expect(screen.queryByText('Woher kommst du?')).toBeNull();
    expect(screen.getByText('陽性受格漏變')).toBeTruthy();
    expect(screen.getByRole('link', { name: '去練 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.sentence&source=own');
    expect(within(screen.getByRole('navigation', { name: '來源' })).getByRole('link', { name: /課本/ }).getAttribute('href')).toBe('#/de/sentences?source=textbook');
  });

  it('這台裝置沒有德文語音：顯示提示，不報錯', async () => {
    const s = services({ voices: [{ name: 'Samantha', lang: 'en-US' }] });
    await open(s, '#/de/sentences');
    fireEvent.click(screen.getByRole('button', { name: '念：Woher kommst du?' }));
    expect(s.speech.spoken).toEqual([]);
    await waitFor(() => expect(screen.getByText(/這台裝置沒有德文語音/)).toBeTruthy());
  });
});

describe('文法卡的畫面', () => {
  it('網址帶家族：只看那一族；例句可播音；去練連到練習', async () => {
    const s = services();
    await open(s, `#/de/grammar?family=${encodeURIComponent('語序')}`);
    await voiceReady(s);
    expect(screen.getByRole('heading', { name: '動詞永遠在第 2 位' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: '受格只有陽性會變' })).toBeNull();
    expect(screen.getByRole('link', { name: '去練 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.order');
    fireEvent.click(screen.getByRole('button', { name: '念：Oft lerne ich Deutsch.' }));
    expect(s.speech.spoken.map((x) => x.text)).toEqual(['Oft lerne ich Deutsch.']);
  });

  it('網址指定幾張卡（週計畫的連結）：只顯示那幾張', async () => {
    await open(services(), '#/de/grammar?ids=g09');
    expect(screen.getByRole('heading', { name: '受格只有陽性會變' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: '動詞永遠在第 2 位' })).toBeNull();
    expect(screen.getByText('錯過 2 次')).toBeTruthy();
    expect(screen.getByRole('link', { name: '去練 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.case&caseType=akk');
  });
});

describe('錯誤模式的畫面', () => {
  it('對話批改的次數來自內容，練習的次數來自作答紀錄；歸不到的另外列', async () => {
    const s = services();
    const wrong = (id: string, over: Parameters<typeof attempt>[1]) => s.storage.recordAnswer({ attempt: attempt(id, { ok: false, ...over }), state: weak(over?.itemId ?? 'n001') });
    await wrong('a1', { itemId: 'c001', drill: 'de.case', typed: 'der', expected: 'den' });
    await wrong('a2', { itemId: 'c013', drill: 'de.case', typed: 'ein', expected: 'einen' });
    await wrong('a3', { itemId: 'n001', drill: 'de.noun', typed: 'die Tisch', expected: 'der Tisch', overridden: 'known' }); // 結算頁標成會：不算
    await wrong('a4', { itemId: 'v001', drill: 'de.verb', typed: 'bisst', expected: 'du bist' });
    await open(s, '#/de/errors');

    const cells = (label: string) => Array.from((screen.getByText(label).closest('tr') as HTMLElement).querySelectorAll('td.num')).map((td) => td.textContent);
    expect(cells('陽性受格漏變')).toEqual(['2', '2']);
    expect(cells('性別記錯')).toEqual(['1', '0']);
    expect(cells('拼字')).toEqual(['3', '—']);

    const rest = screen.getByRole('region', { name: '歸不到模式的練習錯題' });
    expect(within(rest).getByText(/動詞反射\s+1 次/)).toBeTruthy();
    const row = screen.getByText('陽性受格漏變').closest('tr') as HTMLElement;
    expect(within(row).getByRole('link', { name: '去練這一類 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.case&caseType=akk&gender=m');
    expect(within(row).getByRole('link', { name: /文法卡：受格只有陽性會變/ }).getAttribute('href')).toBe('#/de/grammar?ids=g09');
  });

  it('還沒練過：只有對話批改的次數', async () => {
    await open(services(), '#/de/errors');
    expect(screen.getByText('目前沒有。')).toBeTruthy();
    expect(screen.getByRole('table').querySelector('tfoot')?.textContent).toContain('6');
  });
});

describe('週計畫的畫面', () => {
  const planState = async (s: TestServices) => (await s.storage.getPackState('de', PLAN_STATE_KIND, PLAN_STATE_ID))?.value;
  const box = (label: RegExp) => screen.getByRole('checkbox', { name: label }) as HTMLInputElement;

  it('勾一項：存進 packState（kind plan、id main、value { done }），日期是今天', async () => {
    const s = services();
    await open(s, '#/de/plan');
    fireEvent.click(box(/五個核心動詞$/));
    await waitFor(async () => expect(await planState(s)).toEqual({ done: { 'w1.v1': '2026-12-30' } }));
    await waitFor(() => expect(box(/五個核心動詞$/).checked).toBe(true));
  });

  it('連著勾好幾項都存得到；取消勾會拿掉', async () => {
    const s = services();
    await open(s, '#/de/plan');
    fireEvent.click(box(/五個核心動詞$/));
    fireEvent.click(box(/名詞：家具/));
    fireEvent.click(box(/每天 3 句/));
    await waitFor(async () => expect(Object.keys((await planState(s) as { done: object }).done).sort()).toEqual(['w1.n1', 'w1.out1', 'w1.v1']));
    await waitFor(() => expect(box(/名詞：家具/).checked).toBe(true));
    fireEvent.click(box(/名詞：家具/));
    await waitFor(async () => expect(Object.keys((await planState(s) as { done: object }).done).sort()).toEqual(['w1.out1', 'w1.v1']));
  });

  it('勾了馬上顯示，不用等寫入；寫入中途儲存通知畫面重讀，也不會把後面勾的蓋掉', async () => {
    const s = services();
    await open(s, '#/de/plan');
    fireEvent.click(box(/五個核心動詞$/));
    // 這裡沒有 await：按下去的當下就是勾著的。
    await waitFor(() => expect(box(/五個核心動詞$/).checked).toBe(true));
    // 第一筆寫完、畫面重讀的前後，繼續勾。
    await waitFor(async () => expect(await planState(s)).toBeTruthy());
    fireEvent.click(box(/名詞：家具/));
    await Promise.resolve();
    fireEvent.click(box(/每天 3 句/));
    await waitFor(async () => expect(Object.keys((await planState(s) as { done: object }).done).sort()).toEqual(['w1.n1', 'w1.out1', 'w1.v1']));
    await waitFor(() => expect([box(/五個核心動詞$/).checked, box(/名詞：家具/).checked, box(/每天 3 句/).checked]).toEqual([true, true, true]));
  });

  it('沒存成功：說一聲，畫面回到實際存著的樣子', async () => {
    const s = services();
    await open(s, '#/de/plan');
    const original = s.storage.setPackState.bind(s.storage);
    s.storage.setPackState = async () => {
      throw new Error('磁碟滿了');
    };
    fireEvent.click(box(/五個核心動詞$/));
    await waitFor(() => expect(screen.getByText(/剛剛的勾選沒有存成功：磁碟滿了/)).toBeTruthy());
    await waitFor(() => expect(box(/五個核心動詞$/).checked).toBe(false));
    s.storage.setPackState = original;
    fireEvent.click(box(/五個核心動詞$/));
    await waitFor(async () => expect(await planState(s)).toEqual({ done: { 'w1.v1': '2026-12-30' } }));
    expect(screen.queryByText(/沒有存成功/)).toBeNull();
  });

  it('驗收勾了才進下一段：目前的段跟著換，首頁上的「目前」也換', async () => {
    const s = services();
    const view = await open(s, '#/de/plan');
    const segments = () => Array.from(document.querySelectorAll('details.segment')) as HTMLDetailsElement[];
    expect(segments().map((d) => d.classList.contains('now'))).toEqual([true, false, false]);
    expect(box(/驗收：排序 10 題/).disabled).toBe(true);

    fireEvent.click(box(/驗收：五個核心動詞隨機人稱 2 秒內答/));
    await waitFor(() => expect(segments().map((d) => d.classList.contains('now'))).toEqual([false, true, false]));
    expect(box(/驗收：排序 10 題/).disabled).toBe(false);
    expect(box(/驗收：隨機抽一個情境/).disabled).toBe(true);

    // 計畫頁上寫目前哪一段的兩個地方跟著換：收著的那一列、複習那一塊的說明。
    expect(document.querySelector('details.old-plan > summary')?.textContent).toBe('原本的週計畫目前：語序');
    expect(screen.getByText('核心集之外的新題，從下面週計畫「語序」這一段來。')).toBeTruthy();

    view.unmount();
    await open(s, '#/de');
    expect(screen.getByText('核心集之外的新題，從週計畫「語序」這一段來。')).toBeTruthy();
  });

  it('每日加練：今天做過那個範圍的一輪就標出來', async () => {
    const s = services();
    await s.storage.saveRound({ id: 'r1', lang: 'de', at: '2026-12-30T08:00:00.000Z', day: '2026-12-30', source: 'scope', scopeLabel: '格填空 · 介詞+冠詞', drills: ['de.case'], total: 2, correct: 2, itemIds: ['c038', 'c050'] });
    await open(s, '#/de/plan');
    const daily = screen.getByRole('region', { name: '每日加練' });
    expect(within(daily).getByText('今天做過 ✓')).toBeTruthy();
    // 從計畫頁點出去的帶 back=plan：做完回這張清單。
    expect(within(daily).getByRole('link', { name: '去練 ›' }).getAttribute('href')).toBe('#/de/round?drill=de.case&artType=contr&back=plan');
  });

  it('去練、去看的連結', async () => {
    await open(services(), '#/de/plan');
    const task = (label: RegExp) => box(label).closest('.task') as HTMLElement;
    expect(within(task(/五個核心動詞$/)).getByRole('link').getAttribute('href')).toBe('#/de/round?drill=de.verb&sets=core&back=plan');
    expect(within(task(/文法：動詞第 2 位/)).getByRole('link').getAttribute('href')).toBe(`#/de/grammar?family=${encodeURIComponent('語序')}&back=plan`);
    expect(within(task(/文法：受格/)).getByRole('link').getAttribute('href')).toBe('#/de/grammar?ids=g09&back=plan');
  });
});

describe('文章的畫面', () => {
  it('清單連到每一篇；文章的返回是清單', async () => {
    const s = services();
    const view = await open(s, '#/de/texts');
    expect(screen.getByRole('heading', { name: '文章' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /L1 · 從哪裡來/ }).getAttribute('href')).toBe('#/de/text/tx001');
    view.unmount();
    await open(s, '#/de/text/tx001');
    expect(screen.getByRole('heading', { name: 'L1 · 從哪裡來' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '‹ 文章' }).getAttribute('href')).toBe('#/de/texts');
  });

  it('按了「讀完了」才記一筆讀聽紀錄，也算今天碰過；只是點開看不記', async () => {
    const s = services();
    await open(s, '#/de/text/tx001');
    expect(await s.storage.listPackState('de', 'text')).toEqual([]);
    expect(await s.storage.listTouches('de')).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: '讀完了' }));
    expect(await screen.findByText('今天讀過這一篇了。')).toBeTruthy();
    expect((await s.storage.getPackState('de', 'text', 'tx001'))?.value).toEqual({ seen: [{ day: '2026-12-30', stage: 'free', mode: 'read' }] });
    expect(await s.storage.listTouches('de')).toMatchObject([{ day: '2026-12-30', how: 'open' }]);
    // 自己打開來讀的，不影響今天的路挑哪一篇、做到哪。
    expect(screen.queryByRole('button', { name: '讀完了' })).toBeNull();
  });

  it('聽完了是另一筆；使用者自己按過的「今天碰過」不會被蓋掉', async () => {
    const s = services();
    await s.storage.touch({ lang: 'de', day: '2026-12-30', how: 'tick', at: '2026-12-30T07:00:00.000Z' });
    await open(s, '#/de/text/tx001?mode=listen');
    fireEvent.click(screen.getByRole('button', { name: '聽完了' }));
    expect(await screen.findByText('今天聽過這一篇了。')).toBeTruthy();
    expect((await s.storage.getPackState('de', 'text', 'tx001'))?.value).toEqual({ seen: [{ day: '2026-12-30', stage: 'free', mode: 'listen' }] });
    expect(await s.storage.listTouches('de')).toMatchObject([{ how: 'tick', at: '2026-12-30T07:00:00.000Z' }]);
  });

  it('每行可播；連播把整篇排去念，念到哪就標哪一行', async () => {
    const s = services();
    await open(s, '#/de/text/tx001');
    await voiceReady(s);
    fireEvent.click(screen.getByRole('button', { name: '播第 2 句' }));
    expect(s.speech.spoken.map((x) => x.text)).toEqual(['Ich komme aus Österreich.']);

    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    // 第一句打斷正在念的，其餘排在後面；全部都在同一個點擊裡排好。
    expect(s.speech.queued()).toEqual(['Hallo! Woher kommst du?', 'Ich komme aus Österreich.', 'Der Tisch ist schön.', 'Hast du Lampen?', 'Ja, ich bin Lehrerin.']);
    const lines = () => Array.from(document.querySelectorAll('.tlines > li'));
    act(() => s.speech.begin());
    await waitFor(() => expect(lines()[0]?.classList.contains('playing')).toBe(true));
    act(() => s.speech.finish());
    act(() => s.speech.begin());
    await waitFor(() => expect(lines()[1]?.classList.contains('playing')).toBe(true));
    expect(lines()[0]?.classList.contains('playing')).toBe(false);
  });

  it('停止：把還沒念的都取消', async () => {
    const s = services();
    await open(s, '#/de/text/tx001');
    await voiceReady(s);
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    act(() => s.speech.begin());
    fireEvent.click(screen.getByRole('button', { name: '■ 停止' }));
    expect(s.speech.queued()).toEqual([]);
    await waitFor(() => expect(document.querySelector('.tline.playing')).toBeNull());
  });

  it('連播到一半換模式：同一個畫面沒有卸載，聲音也要停', async () => {
    const s = services();
    await open(s, '#/de/text/tx001');
    await voiceReady(s);
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    act(() => s.speech.begin());
    expect(s.speech.queued()).toHaveLength(5);

    // 點「重述」：只有網址的 mode 變了。
    act(() => {
      window.location.hash = '#/de/text/tx001?mode=retell';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await waitFor(() => expect(screen.getByText('這一篇有 5 行。')).toBeTruthy());
    expect(s.speech.queued()).toEqual([]);
    expect(screen.queryByRole('button', { name: '■ 停止' })).toBeNull();
  });

  it('沒有在播的時候換模式：不會去叫瀏覽器停', async () => {
    const s = services();
    await open(s, '#/de/text/tx001');
    act(() => {
      window.location.hash = '#/de/text/tx001?mode=listen';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await waitFor(() => expect(screen.getByRole('button', { name: '顯示原文' })).toBeTruthy());
    expect(s.speech.cancels).toBe(0);
  });

  it('重述：打開原文連播，再把原文蓋回去，聲音就停', async () => {
    const s = services();
    await open(s, '#/de/text/tx001?mode=retell');
    await voiceReady(s);
    fireEvent.click(screen.getByRole('button', { name: '顯示原文' }));
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    expect(s.speech.queued()).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: '把原文蓋回去' }));
    expect(s.speech.queued()).toEqual([]);
  });

  it('離開畫面就停，不會在下一個畫面繼續念', async () => {
    const s = services();
    const view = await open(s, '#/de/text/tx001');
    await voiceReady(s);
    fireEvent.click(screen.getByRole('button', { name: '▶ 連播' }));
    expect(s.speech.queued().length).toBe(5);
    view.unmount();
    expect(s.speech.queued()).toEqual([]);
  });

  it('點字看註解：詞條來自語言包的題庫', async () => {
    await open(services(), '#/de/text/tx001');
    fireEvent.click(screen.getByRole('button', { name: 'Tisch' }));
    const panel = document.querySelector('.tgloss') as HTMLElement;
    expect(panel.textContent).toContain('der Tisch');
    expect(panel.textContent).toContain('桌子');
    expect(panel.textContent).toContain('這張桌子很漂亮。');
  });

  it('點字看註解：基礎字表的字也查得到（冠詞、形容詞）', async () => {
    await open(services(), '#/de/text/tx001');
    fireEvent.click(await screen.findByRole('button', { name: 'schön' }));
    await waitFor(() => expect(document.querySelector('.tgloss .hit')?.textContent).toContain('漂亮'));
    fireEvent.click(screen.getByRole('button', { name: 'Der' }));
    expect(document.querySelector('.tgloss .lemma')?.textContent).toBe('der');
    expect(document.querySelector('.tgloss')?.textContent).toContain('定冠詞');
  });

  it('點開一個字的註解會記一筆點字紀錄；人名地名不記；收起來不多記', async () => {
    const s = services();
    await open(s, '#/de/text/tx001');
    const clicked = async () => ((await s.storage.getPackState('de', 'gloss', 'main'))?.value as { clicked?: Record<string, string> } | undefined)?.clicked;
    await waitFor(() => expect(document.querySelector('.ttext')).toBeTruthy());
    // 等詞條載好（載好之前認不出這個字是誰，不記）。
    fireEvent.click(screen.getByRole('button', { name: 'schön' }));
    await waitFor(() => expect(document.querySelector('.tgloss .hit')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'schön' }));

    fireEvent.click(screen.getByRole('button', { name: 'Tisch' }));
    await waitFor(async () => expect(await clicked()).toMatchObject({ n001: '2026-12-30' }));
    // 對不到詞條的字用字形記。
    fireEvent.click(screen.getByRole('button', { name: 'kommst' }));
    await waitFor(async () => expect(await clicked()).toMatchObject({ '~kommst': '2026-12-30' }));
    // 人名、地名不算進可理解度，不記。
    fireEvent.click(screen.getByRole('button', { name: 'Österreich' }));
    fireEvent.click(screen.getByRole('button', { name: 'Österreich' }));
    await act(async () => {});
    expect(Object.keys((await clicked()) ?? {}).sort()).toEqual(['n001', 'wd013', '~kommst'].sort());
    // 這不是作答紀錄，也不算今天碰過。
    expect(await s.storage.listAttempts({ lang: 'de' })).toEqual([]);
    expect(await s.storage.listTouches('de')).toEqual([]);
  });

  it('清單標可理解度：照基礎字表和題庫估；點過的字會讓那一篇的新字變多', async () => {
    const s = services();
    const view = await open(s, '#/de/texts');
    const row = (id: string) => document.querySelector(`a[href="#/de/text/${id}"]`) as HTMLElement;
    await waitFor(() => expect(row('tx010').querySelector('.pill')?.textContent).toBe('好讀'));
    expect(row('tx001').querySelector('.pill')?.textContent).toBe('偏難');
    expect(row('tx001').textContent).toContain('新字 3 個');
    expect(row('tx010').textContent).not.toContain('新字');
    expect(row('tx012').textContent).toContain('新字 1 個');
    view.unmount();

    await open(s, '#/de/text/tx010');
    fireEvent.click(screen.getByRole('button', { name: 'U-Bahn' }));
    await waitFor(async () => expect((await s.storage.getPackState('de', 'gloss', 'main'))?.value).toEqual({ clicked: { n006: '2026-12-30' } }));
    window.location.hash = '#/de/texts';
    await waitFor(() => expect(row('tx010')?.textContent).toContain('新字 1 個'));
    expect(row('tx010').querySelector('.pill')?.textContent).toBe('有一點新');
  });

  it('清單開著的時候紀錄變了，標示會跟著變，不用離開再回來', async () => {
    const s = services();
    await open(s, '#/de/texts');
    const row = (id: string) => document.querySelector(`a[href="#/de/text/${id}"]`) as HTMLElement;
    await waitFor(() => expect(row('tx010').querySelector('.pill')?.textContent).toBe('好讀'));
    // 每題的狀態變了。
    await act(async () => {
      await s.storage.setItemState(weak('n006'));
    });
    await waitFor(() => expect(row('tx010').querySelector('.pill')?.textContent).toBe('有一點新'));
    // 點字紀錄變了。
    await act(async () => {
      await recordLookup(s.storage, s.clock, 'de', 'n001');
    });
    await waitFor(() => expect(row('tx001').textContent).toContain('新字 4 個'));
  });

  it('詞條還在載的時候點的字：先只有整句中文，載好之後換成註解，那一次點字也補記（記成詞條，不是字形）', async () => {
    const good = deContent();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const content: ContentService = {
      load: (lang) => good.load(lang),
      loadItems: async (lang, type) => {
        if (type === 'word') await gate;
        return good.loadItems(lang, type);
      },
    };
    const s = services({ overrides: { content } });
    await open(s, '#/de/text/tx001');
    fireEvent.click(screen.getByRole('button', { name: 'Tisch' }));
    expect(document.querySelector('.tgloss')?.textContent).toContain('沒有個別的註解');
    await act(async () => {});
    expect(await s.storage.getPackState('de', 'gloss', 'main')).toBeUndefined();

    await act(async () => {
      release();
      await gate;
    });
    await waitFor(() => expect(document.querySelector('.tgloss .lemma')?.textContent).toBe('der Tisch'));
    await waitFor(async () => expect((await s.storage.getPackState('de', 'gloss', 'main'))?.value).toEqual({ clicked: { n001: '2026-12-30' } }));
  });

  it('基礎字表載不到：題庫的名詞照樣有註解，但不記點字，清單也不標可理解度', async () => {
    const good = deContent();
    const content: ContentService = {
      load: (lang) => good.load(lang),
      loadItems: (lang, type) => (type === 'word' ? Promise.reject(new Error('沒有網路')) : good.loadItems(lang, type)),
    };
    const s = services({ overrides: { content } });
    const view = await open(s, '#/de/text/tx001');
    fireEvent.click(screen.getByRole('button', { name: 'Tisch' }));
    await waitFor(() => expect(document.querySelector('.tgloss .lemma')?.textContent).toBe('der Tisch'));
    // 字表的字這時候沒有註解，只有整句中文。
    fireEvent.click(screen.getByRole('button', { name: 'schön' }));
    expect(document.querySelector('.tgloss')?.textContent).toContain('沒有個別的註解');
    await act(async () => {});
    expect(await s.storage.getPackState('de', 'gloss', 'main')).toBeUndefined();
    view.unmount();

    await open(s, '#/de/texts');
    expect(screen.getByRole('link', { name: /L1 · 從哪裡來/ })).toBeTruthy();
    await act(async () => {});
    expect(document.querySelectorAll('.pill')).toHaveLength(0);
    expect(document.body.textContent).not.toContain('新字');
    expect(screen.queryByText(/標示是照你已經會的字估的/)).toBeNull();
  });

  it('點字紀錄存不進去：畫面說一聲，註解照樣看得到', async () => {
    const s = services();
    const real = s.storage.setPackState.bind(s.storage);
    s.storage.setPackState = async (state) => {
      if (state.kind === 'gloss') throw new Error('空間不夠');
      return real(state);
    };
    await open(s, '#/de/text/tx001');
    fireEvent.click(await screen.findByRole('button', { name: 'schön' }));
    await waitFor(() => expect(document.querySelector('.tgloss .hit')).toBeTruthy());
    expect(await screen.findByText(/沒有存成功：空間不夠/)).toBeTruthy();
  });

  it('清單的可理解度跟著每題的狀態：題庫那一題變弱，那個字就算不會', async () => {
    const s = services();
    await s.storage.setItemState(weak('n006'));
    await open(s, '#/de/texts');
    const row = (id: string) => document.querySelector(`a[href="#/de/text/${id}"]`) as HTMLElement;
    await waitFor(() => expect(row('tx010').querySelector('.pill')?.textContent).toBe('有一點新'));
    expect(row('tx010').textContent).toContain('新字 1 個');
  });

  it('網址帶模式：聽（原文遮住）、你來說（對方的台詞自動播）', async () => {
    const s = services();
    const view = await open(s, '#/de/text/tx001?mode=listen');
    expect(document.querySelectorAll('.ttext')).toHaveLength(0);
    expect(within(screen.getByRole('navigation', { name: '模式' })).getByRole('link', { name: '聽' }).getAttribute('aria-current')).toBe('true');
    expect(within(screen.getByRole('navigation', { name: '模式' })).getByRole('link', { name: '讀' }).getAttribute('href')).toBe('#/de/text/tx001');
    view.unmount();

    await open(s, '#/de/text/tx001?mode=speak');
    await voiceReady(s);
    fireEvent.click(screen.getByRole('button', { name: '開始' }));
    expect(s.speech.spoken.map((x) => x.text)).toEqual(['Hallo! Woher kommst du?']);
    fireEvent.click(screen.getByRole('button', { name: '看答案' }));
    expect(s.speech.spoken.map((x) => x.text)).toEqual(['Hallo! Woher kommst du?', 'Ich komme aus Österreich.']);
  });

  it('沒有這一篇：說清楚，給一條回清單的路', async () => {
    await open(services(), '#/de/text/tx999');
    expect(screen.getByText('沒有這一篇文章。')).toBeTruthy();
    expect(screen.getByRole('link', { name: '‹ 文章' })).toBeTruthy();
  });
});

describe('進度裡有、內容裡已經沒有的題', () => {
  // 內容拿掉了一題（例如不再公開的課本句），但這台裝置上還留著它的狀態和作答紀錄。
  async function withGone(): Promise<TestServices> {
    const s = services();
    await s.storage.recordAnswer({
      attempt: attempt('old-1', { itemId: 'tb099', drill: 'de.sentence', ok: false, typed: '', expected: 'Ein alter Satz.' }),
      state: state('tb099', { due: '2026-12-01', status: 'weak', reps: 0 }),
    });
    return s;
  }

  it('德文首頁照常打開，到期數不算它', async () => {
    await open(await withGone(), '#/de');
    expect(screen.getByText('到期 0')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: '句子' })).getByRole('link', { name: /^全部/ })).toBeTruthy();
  });

  it('錯誤模式照常打開，它的錯題列在「句子」', async () => {
    await open(await withGone(), '#/de/errors');
    const rest = screen.getByRole('region', { name: '歸不到模式的練習錯題' });
    expect(within(rest).getByText(/句子\s+1 次/)).toBeTruthy();
    expect(within(rest).getByText('Ein alter Satz.')).toBeTruthy();
  });

  it('舊的連結指名要練它：說這個範圍沒有題目，給一條回去的路', async () => {
    await open(await withGone(), '#/de/round?drill=de.sentence&ids=tb099');
    await waitFor(() => expect(screen.getByText('這個範圍裡沒有可以出的題目。')).toBeTruthy());
    expect(screen.getByRole('link', { name: '回德文' }).getAttribute('href')).toBe('#/de');
  });
});

describe('檢視不出題、不寫作答紀錄', () => {
  it('把每個檢視都操作一遍：沒有作答紀錄、沒有回合紀錄、每題狀態沒動', async () => {
    const s = services();
    for (const hash of ['#/de/sentences', '#/de/grammar', '#/de/errors', '#/de/plan', '#/de/texts', '#/de/text/tx001', '#/de/text/tx001?mode=speak', '#/de/text/tx001?mode=retell', '#/de/today', '#/']) {
      const view = await open(s, hash);
      for (const button of Array.from(document.querySelectorAll('main button:not(:disabled)')).slice(0, 12)) fireEvent.click(button);
      for (const checkbox of Array.from(document.querySelectorAll('main input[type="checkbox"]:not(:disabled)')).slice(0, 2)) fireEvent.click(checkbox);
      view.unmount();
    }
    await waitFor(async () => expect(await s.storage.getPackState('de', PLAN_STATE_KIND, PLAN_STATE_ID)).toBeTruthy());
    expect(await s.storage.listAttempts({ lang: 'de' })).toEqual([]);
    expect(await s.storage.listRounds('de')).toEqual([]);
    expect(await s.storage.getItemStates('de')).toEqual([]);
  });

  it('介面上不出現「落後」「補」「streak」這類字，也沒有計時的東西', async () => {
    const s = services();
    await s.storage.setItemState(state('n001', { due: '2026-11-01', status: 'weak', reps: 0 }));
    for (const hash of ['#/', '#/de', '#/de/today', '#/de/sentences', '#/de/grammar', '#/de/errors', '#/de/plan', '#/de/texts', '#/de/text/tx001', '#/de/text/tx001?mode=retell', '#/de/text/tx001?mode=speak']) {
      const view = await open(s, hash);
      expect(document.body.textContent, hash).not.toMatch(/落後|逾期|補|欠|streak|XP|連續 ?\d+ ?天|排行|計時|倒數/i);
      expect(document.querySelector('progress, meter, [role="timer"]'), hash).toBeNull();
      view.unmount();
    }
  });
});
