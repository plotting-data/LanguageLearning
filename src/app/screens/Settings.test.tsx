import { fireEvent, screen, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { dePack } from '../../packs/de/index';
import { attempt, state } from '../../storage/contract';
import { MemoryStorage } from '../../storage/memory';
import { makeServices, renderWith, type TestServices } from '../../test/harness';
import { App, applyTheme } from '../App';
import { Settings } from './Settings';

async function shown(services: TestServices) {
  renderWith(services, <Settings />);
  await waitFor(() => expect(screen.getByRole('checkbox', { name: '答完念一次正解' })).toBeTruthy());
}

/** 在「匯入…」選一個檔。 */
function pickFile(text: string, name = 'langapp-2026-12-30.json'): void {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([text], name, { type: 'application/json' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  fireEvent.change(input);
}

async function exportedFrom(seed: (s: MemoryStorage) => Promise<void>): Promise<string> {
  const source = new MemoryStorage();
  await seed(source);
  return JSON.stringify(await source.exportAll({ appVersion: 'test', now: '2026-12-29T12:00:00.000Z' }));
}

describe('設定：語音', () => {
  it('列出這台裝置的德文 voice，預設用名字猜的那個', async () => {
    const services = makeServices();
    await shown(services);
    const select = (await screen.findByRole('combobox')) as HTMLSelectElement;
    await waitFor(() => expect(select.value).toBe('uri:Anna'));
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual([
      'Eddy (Deutsch (Deutschland))（de-DE）',
      'Anna（de-DE）',
      'Markus（de-DE）',
      'Leonie（de-AT）',
    ]);
  });

  it('自己選的會記住', async () => {
    const services = makeServices();
    await shown(services);
    const select = (await screen.findByRole('combobox')) as HTMLSelectElement;
    await waitFor(() => expect(select.value).toBe('uri:Anna'));
    fireEvent.change(select, { target: { value: 'uri:Markus' } });
    await waitFor(async () => expect((await services.storage.getSettings()).voices.de).toBe('uri:Markus'));
  });

  it('試聽：用選定的 voice 和語速念一句', async () => {
    const services = makeServices();
    await services.storage.patchSettings({ rate: 1.25 });
    await shown(services);
    await waitFor(async () => expect((await services.storage.getSettings()).voices.de).toBe('uri:Anna'));
    await waitFor(() => expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('uri:Anna'));
    fireEvent.click(screen.getByRole('button', { name: /試聽/ }));
    expect(services.speech.spoken).toEqual([{ text: dePack.speech.sample, lang: 'de-DE', rate: 1.25, voice: 'Anna' }]);
  });

  it('沒有德文語音：顯示提示，不報錯', async () => {
    const services = makeServices({ voices: [{ name: 'Samantha', lang: 'en-US' }] });
    await shown(services);
    expect(await screen.findByText(/這台裝置沒有德文語音/)).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('voice 清單晚一點才來：來了就出現', async () => {
    const services = makeServices({ voices: [] });
    await shown(services);
    expect(await screen.findByText(/正在讀取這台裝置的語音/)).toBeTruthy();
    services.speech.setVoices([{ name: 'Anna', lang: 'de-DE' }], true);
    await waitFor(() => expect(screen.getByRole('combobox')).toBeTruthy());
    await waitFor(async () => expect((await services.storage.getSettings()).voices.de).toBe('uri:Anna'));
  });

  it('語速只有 0.75／1／1.25 三段', async () => {
    const services = makeServices();
    await shown(services);
    const group = screen.getByRole('group', { name: '語速' });
    expect(Array.from(group.querySelectorAll('button')).map((b) => b.textContent)).toEqual(['0.75', '1', '1.25']);
    fireEvent.click(screen.getByRole('button', { name: '0.75' }));
    await waitFor(async () => expect((await services.storage.getSettings()).rate).toBe(0.75));
    await waitFor(() => expect(screen.getByRole('button', { name: '0.75' }).getAttribute('aria-pressed')).toBe('true'));
  });

  it('「答完念一次正解」開關', async () => {
    const services = makeServices();
    await shown(services);
    const box = screen.getByRole('checkbox', { name: '答完念一次正解' }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    await waitFor(async () => expect((await services.storage.getSettings()).speakAnswer).toBe(false));
  });
});

describe('設定：匯入', () => {
  it('選檔後先看到筆數，選「合併」才匯入', async () => {
    const services = makeServices();
    await services.storage.recordAnswer({ attempt: attempt('local-1', { itemId: 'n009' }), state: state('n009') });
    const text = await exportedFrom(async (s) => {
      await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
      await s.recordAnswer({ attempt: attempt('a2', { itemId: 'n002' }), state: state('n002') });
    });
    await shown(services);
    pickFile(text);

    expect(await screen.findByText('langapp-2026-12-30.json')).toBeTruthy();
    expect(screen.getByText(/題目狀態 2 · 作答紀錄 2/)).toBeTruthy();
    expect(screen.getByText(/格式版本 1/)).toBeTruthy();
    // 還沒按之前什麼都沒動。
    expect(await services.storage.getItemStates('de')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: '合併' }));
    expect(await screen.findByText(/合併完成/)).toBeTruthy();
    expect((await services.storage.getItemStates('de')).map((s) => s.itemId).sort()).toEqual(['n001', 'n002', 'n009']);
    expect(screen.getByText(/題目狀態 3 · 作答紀錄 3/)).toBeTruthy();
  });

  it('「覆蓋」要再確認一次；確認後原本的資料換掉', async () => {
    const services = makeServices();
    await services.storage.recordAnswer({ attempt: attempt('local-1', { itemId: 'n009' }), state: state('n009') });
    const text = await exportedFrom(async (s) => {
      await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
    });
    await shown(services);
    pickFile(text);
    fireEvent.click(await screen.findByRole('button', { name: '覆蓋…' }));
    expect(await screen.findByText(/不能復原/)).toBeTruthy();
    expect(await services.storage.getItemStates('de')).toHaveLength(1);
    expect((await services.storage.getItemStates('de'))[0]?.itemId).toBe('n009');

    fireEvent.click(screen.getByRole('button', { name: '確定覆蓋' }));
    expect(await screen.findByText(/覆蓋完成/)).toBeTruthy();
    expect((await services.storage.getItemStates('de')).map((s) => s.itemId)).toEqual(['n001']);
  });

  it('可以取消，什麼都不動', async () => {
    const services = makeServices();
    const text = await exportedFrom(async (s) => {
      await s.recordAnswer({ attempt: attempt('a1'), state: state('n001') });
    });
    await shown(services);
    pickFile(text);
    fireEvent.click(await screen.findByRole('button', { name: '取消' }));
    await waitFor(() => expect(screen.queryByText('langapp-2026-12-30.json')).toBeNull());
    expect(await services.storage.getItemStates('de')).toEqual([]);
  });

  it('不是這個站的匯出檔：說明原因，不匯入', async () => {
    const services = makeServices();
    await shown(services);
    pickFile('{"statuses":{"n001":"weak"}}');
    expect(await screen.findByText(/不是這個站的匯出檔/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: '合併' })).toBeNull();
  });

  it('版本比站新：請使用者先更新', async () => {
    const services = makeServices();
    const text = await exportedFrom(async () => {});
    await shown(services);
    pickFile(JSON.stringify({ ...(JSON.parse(text) as object), version: 99 }));
    expect(await screen.findByText(/請先更新這個站再匯入/)).toBeTruthy();
  });
});

describe('外觀', () => {
  beforeEach(() => {
    document.head.innerHTML =
      '<meta name="theme-color" content="#F3F4F6" media="(prefers-color-scheme: light)">' +
      '<meta name="theme-color" content="#141821" media="(prefers-color-scheme: dark)">';
    delete document.documentElement.dataset.theme;
  });

  const colors = () => Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')).map((m) => m.content);

  it('applyTheme：強制深色或淺色；跟系統時不設', () => {
    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(colors()).toEqual(['#141821', '#141821']);
    applyTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(colors()).toEqual(['#F3F4F6', '#F3F4F6']);
    applyTheme('auto');
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(colors()).toEqual(['#F3F4F6', '#141821']);
  });

  it('在設定頁選深色，整個站跟著變', async () => {
    const services = makeServices();
    window.location.hash = '#/settings';
    renderWith(services, <App />);
    fireEvent.click(await screen.findByRole('button', { name: '深色' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    expect((await services.storage.getSettings()).theme).toBe('dark');
  });
});

describe('路由', () => {
  it('首頁列出德文和到期數；開始按鈕直接進今天的複習', async () => {
    const services = makeServices();
    await services.storage.setItemState(state('n001', { due: '2026-12-30' }));
    window.location.hash = '#/';
    renderWith(services, <App />);
    expect(await screen.findByText('到期 1')).toBeTruthy();
    expect(screen.getByRole('link', { name: '開始' }).getAttribute('href')).toBe('#/de/round?src=due');
  });

  it('德文首頁列出各主題與練過的題數', async () => {
    const services = makeServices();
    await services.storage.setItemState(state('n001', { status: 'weak', reps: 0, due: '2026-12-31' }));
    window.location.hash = '#/de';
    renderWith(services, <App />);
    const row = (await screen.findByText('家具')).closest('a');
    expect(row?.getAttribute('href')).toBe('#/de/round?drill=de.noun&theme=furniture');
    expect(row?.textContent).toContain('弱 1');
    expect(row?.textContent).toContain('1／6');
    expect(screen.getByText('到期 0')).toBeTruthy();
  });

  it('沒有這一頁：給一條回首頁的路', async () => {
    const services = makeServices();
    window.location.hash = '#/nope/whatever';
    renderWith(services, <App />);
    expect(await screen.findByText('沒有這一頁。')).toBeTruthy();
  });

  it('介面上不出現「落後」「補」「streak」這類字', async () => {
    const services = makeServices();
    await services.storage.setItemState(state('n001', { due: '2026-11-01', status: 'weak', reps: 0 }));
    for (const hash of ['#/', '#/de', '#/settings']) {
      window.location.hash = hash;
      const view = renderWith(services, <App />);
      await waitFor(() => expect(document.querySelector('.topbar')).toBeTruthy());
      await waitFor(() => expect(document.body.textContent).not.toContain('載入中'));
      expect(document.body.textContent).not.toMatch(/落後|逾期|補|欠|streak|XP|連續 ?\d+ ?天|排行/i);
      view.unmount();
    }
  });
});
