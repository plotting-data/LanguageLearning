import { GITHUB_API } from '../cloud/github';
import type { CloudFetch, CloudResponse } from '../cloud/types';
import { PRIVATE_ORDER_START } from '../content/private';
import type { PrivatePack } from '../content/schema/private';
import type { Sentence, TextItem } from '../content/schema/shared';

// 測試用的雲端：一個照 GitHub 的樣子回應的假 fetch，加上一小包編出來的「不公開教材」。
// 這裡的句子都是測試用自己編的，不是任何課本或講義的句子。鑰匙也是編的。

export const TEST_REPO = 'someone/site-private';
export const TEST_KEY = 'not-a-real-key-just-for-tests';

const common = { addedOn: '2026-12-31', rev: 1 };

export function privateSentence(id: string, n: number): Sentence {
  return {
    id,
    type: 'sentence',
    text: `Der Test Nummer ${n} ist grün.`,
    zh: `第 ${n} 個測試是綠的。`,
    source: 'textbook',
    tags: [],
    lesson: 'L1',
    order: PRIVATE_ORDER_START + n,
    ...common,
  };
}

export function privateText(id: string, n: number): TextItem {
  return {
    id,
    type: 'text',
    title: `測試用的對話 ${n}`,
    kind: 'dialogue',
    level: 2,
    lines: [
      { text: 'Ist der Test grün?', zh: '測試是綠的嗎？', speaker: 'A' },
      { text: 'Ja, er ist grün.', zh: '是，是綠的。', speaker: 'B' },
    ],
    listOnly: true,
    order: PRIVATE_ORDER_START + n,
    ...common,
  };
}

export function privatePack(over: Partial<PrivatePack> = {}): PrivatePack {
  return {
    format: 'langapp.private',
    version: 1,
    lang: 'de',
    updated: '2026-12-31',
    week: ['ptx001'],
    core: ['ps001'],
    items: { sentence: [privateSentence('ps001', 1), privateSentence('ps002', 2)], text: [privateText('ptx001', 1)] },
    ...over,
  };
}

export interface FakeCloudState {
  online: boolean;
  /** 鑰匙還有效。 */
  keyValid: boolean;
  /** 那個教材庫讀得到。 */
  repoReadable: boolean;
  /** 開鑰匙的時候有給「Contents：唯讀」。沒給的話看得到 repo，但讀不到裡面的檔。 */
  contentsAllowed: boolean;
  /** 每個語言的檔：沒有就是 404。 */
  files: Record<string, { etag: string; body: unknown } | undefined>;
  /** 讓請求停住，直到這個 Promise 完成。 */
  hold: Promise<void> | undefined;
}

/** 一個假的 GitHub：只認一個教材庫和一把鑰匙。可以隨時改它的狀態。 */
export function fakeCloud(): { state: FakeCloudState; calls: { url: string; headers: Record<string, string> }[]; fetchImpl: CloudFetch } {
  const state: FakeCloudState = {
    online: true,
    keyValid: true,
    repoReadable: true,
    contentsAllowed: true,
    files: { de: { etag: '"v1"', body: privatePack() } },
    hold: undefined,
  };
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const reply = (status: number, body?: unknown, etag?: string): CloudResponse => ({
    status,
    headers: { get: (name) => (name.toLowerCase() === 'etag' ? (etag ?? null) : null) },
    json: async () => {
      if (body === undefined) throw new Error('no body');
      return JSON.parse(JSON.stringify(body));
    },
  });
  const fetchImpl: CloudFetch = async (url, init) => {
    calls.push({ url, headers: init.headers });
    if (state.hold) await state.hold;
    if (!state.online) throw new TypeError('Failed to fetch');
    if (init.headers.Authorization !== `Bearer ${TEST_KEY}` || !state.keyValid) return reply(401);
    const base = `${GITHUB_API}/repos/${TEST_REPO}`;
    if (!url.startsWith(base) || !state.repoReadable) return reply(404);
    if (url === base) return reply(200, { private: true });
    if (!state.contentsAllowed) return reply(403);
    const lang = /\/contents\/([a-z]+)\/pack\.json$/.exec(url)?.[1];
    const file = lang !== undefined ? state.files[lang] : undefined;
    if (!file) return reply(404);
    if (init.headers['If-None-Match'] === file.etag) return reply(304);
    return reply(200, file.body, file.etag);
  };
  return { state, calls, fetchImpl };
}
