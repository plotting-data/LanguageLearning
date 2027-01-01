import { buildLoadedPack, type ContentService, type LoadedPack } from '../app/services/content';
import type { Chunk, ChunkUse, PackMeta, Phrase, TextItem } from '../content/schema/shared';
import type { ItemBase } from '../core/types';
import { enPack } from '../packs/en/index';
import { deContent } from './de-pack';
import { frContent } from './fr-pack';

// 測試用的英文語言包：語言包定義是真的那一份（src/packs/en），內容是編的小份假資料，不是站上的那一批。
// 三篇對話（兩篇教課、一篇開會）、六個說法（每個兩三個場合，有的是先聽對方講一句）、三個聽得懂就好的句子。
// 這一份要過得了英文自己的內容檢查（src/packs/en/schema.test.ts 會驗）。

function chunk(n: number, text: string, zh: string, from: string, kind: string, uses: ChunkUse[], extra: Partial<Chunk> = {}): Chunk {
  return { id: `k${n}`, type: 'chunk', text, zh, uses, from, sets: [kind], order: n, addedOn: '2027-01-01', rev: 1, ...extra };
}

function phrase(n: number, text: string, zh: string, from: string, kind: string, extra: Partial<Phrase> = {}): Phrase {
  return { id: `ph${n}`, type: 'phrase', text, zh, from, sets: [kind], order: n, addedOn: '2027-01-01', rev: 1, ...extra };
}

export const EN_TEXTS: TextItem[] = [
  {
    id: 'tx901',
    type: 'text',
    title: '這週過得怎麼樣',
    kind: 'dialogue',
    level: 1,
    role: 'A',
    lines: [
      { text: 'So, how was your week?', zh: '這週過得怎麼樣？', speaker: 'A', cue: '開場：問學生這週過得怎麼樣。' },
      { text: 'Busy. We had a big meeting on Monday.', zh: '很忙。我們星期一開了一個大會。', speaker: 'B' },
      { text: 'Oh? How did it go?', zh: '喔？結果怎麼樣？', speaker: 'A', cue: '接住他說的，追問結果。' },
      { text: 'Not great. Nobody liked my idea.', zh: '不太好。沒有人喜歡我的點子。', speaker: 'B' },
      { text: 'That sounds tough. What makes you say that?', zh: '聽起來不好受。怎麼說呢？', speaker: 'A', cue: '先表示聽到了，再請他多說一點。', note: 'What makes you say that? 比 Why? 軟。' },
      { text: 'Well, nobody said anything.', zh: '嗯，沒有人說話。', speaker: 'B' },
      { text: 'I see. Take your time and tell me what happened.', zh: '了解。慢慢來，告訴我發生了什麼事。', speaker: 'A', cue: '請他慢慢說。' },
    ],
    keywords: ['how did it go', 'what makes you say that', 'take your time'],
    say: { line: 3, hint: '換成你的學生上週說過的一件事，追問結果。' },
    sets: ['teach'],
    order: 901,
    addedOn: '2027-01-01',
    rev: 1,
  },
  {
    id: 'tx902',
    type: 'text',
    title: '交代一個活動',
    kind: 'dialogue',
    level: 1,
    role: 'A',
    lines: [
      { text: "Let's try something different today.", zh: '今天來試點不一樣的。', speaker: 'A', cue: '告訴學生今天要換個做法。' },
      { text: 'OK. What are we doing?', zh: '好。我們要做什麼？', speaker: 'B' },
      { text: "I'll give you a situation, and you tell me what you'd say.", zh: '我給你一個情境，你告訴我你會怎麼說。', speaker: 'A', cue: '一步一步說明活動怎麼做。' },
      { text: 'Just one sentence?', zh: '一句就好嗎？', speaker: 'B' },
      { text: 'Two or three is fine. Does that make sense?', zh: '兩三句都可以。這樣清楚嗎？', speaker: 'A', cue: '回答他，再確認他聽懂了。' },
      { text: 'Yes, I think so.', zh: '嗯，應該懂了。', speaker: 'B' },
    ],
    keywords: ["let's try something different", 'does that make sense', 'what are we doing'],
    say: { line: 1, hint: '換成你下一堂課想換的做法。' },
    sets: ['teach'],
    order: 902,
    addedOn: '2027-01-01',
    rev: 1,
  },
  {
    id: 'tx903',
    type: 'text',
    title: '會議：我插一句',
    kind: 'dialogue',
    level: 1,
    role: 'B',
    lines: [
      { text: 'So the launch is planned for March.', zh: '所以上線排在三月。', speaker: 'A' },
      { text: 'March is fine for us.', zh: '三月我們這邊可以。', speaker: 'C' },
      { text: 'Sorry, can I just jump in here?', zh: '不好意思，我可以插一句嗎？', speaker: 'B', cue: '兩個人一來一往，你有一件相關的事要補充。' },
      { text: 'Sure, go ahead.', zh: '當然，請說。', speaker: 'A' },
      { text: 'I think we need two more weeks for testing.', zh: '我覺得測試還需要兩個星期。', speaker: 'B', cue: '說出你的看法：測試的時間不夠。' },
    ],
    keywords: ['can I just jump in', 'go ahead', 'two more weeks'],
    say: { line: 5, hint: '換成你這週會議上想補充的一件事。' },
    sets: ['meet'],
    order: 903,
    addedOn: '2027-01-01',
    rev: 1,
  },
];

export const EN_CHUNKS: Chunk[] = [
  chunk(901, 'how did it go', '追問事情的結果', 'tx901', 'teach', [
    { cue: '學生說他星期一開了一個大會。追問結果。', text: 'Oh? *How did it go?*', zh: '喔？結果怎麼樣？', plain: 'Was it good?' },
    { cue: '聽學生說了什麼，接一句，追問結果。', heard: { text: 'I had my presentation yesterday.' }, text: 'Oh, right! *How did it go?*', zh: '喔，對！結果怎麼樣？' },
    { cue: '學生提到他上週去面試。追問結果。', text: 'The interview! *How did it go?*', zh: '那個面試！結果怎麼樣？' },
  ]),
  chunk(
    902,
    'what makes you say that',
    '請對方多說一點理由',
    'tx901',
    'teach',
    [
      { cue: '學生說會議很糟，就停住了。請他多說一點。', text: 'That sounds tough. *What makes you say that?*', zh: '聽起來不好受。怎麼說呢？', plain: 'Why?' },
      { cue: '聽學生說了什麼，請他多說一點理由。', heard: { text: "I think my manager doesn't trust me." }, text: 'Hmm. *What makes you say that?*', zh: '嗯。怎麼說呢？' },
    ],
    { note: '比 Why? 軟，不像在質問。' },
  ),
  chunk(903, 'take your time', '不用急，慢慢來', 'tx901', 'teach', [
    { cue: '學生想不出那個字，開始緊張。', text: '*Take your time.* There is no rush.', zh: '慢慢來，不急。' },
    { cue: '學生說他需要想一下。', heard: { text: 'Sorry, let me think.' }, text: 'Of course. *Take your time.*', zh: '當然。慢慢來。' },
  ]),
  chunk(904, 'does that make sense', '確認對方聽懂了', 'tx902', 'teach', [
    { cue: '你剛說明完一個活動。確認學生聽懂了。', text: 'So that is the plan. *Does that make sense?*', zh: '所以就是這樣。這樣清楚嗎？', plain: 'Do you understand?' },
    { cue: '你解釋完一個字的用法。確認他聽懂了。', text: '*Does that make sense* so far?', zh: '到這裡清楚嗎？' },
  ]),
  chunk(905, "let's try something different", '提議換個做法', 'tx902', 'teach', [
    { cue: '今天想換個活動。開口提議。', text: "*Let's try something different* today.", zh: '今天來試點不一樣的。' },
    { cue: '同一個練習卡住了。提議換個做法。', text: "OK, *let's try something different*.", zh: '好，我們換個做法。' },
  ]),
  chunk(906, 'can I just jump in', '有禮貌地插話', 'tx903', 'meet', [
    { cue: '兩個同事一來一往，你有一件相關的事要補充。', text: 'Sorry, *can I just jump in* here?', zh: '不好意思，我可以插一句嗎？', plain: 'Excuse me, I want to say something.' },
    { cue: '聽同事說了什麼，你發現時程有問題，要插話。', heard: { text: 'When does it go live?', say: 'When does it go lyve?' }, text: '*Can I just jump in?* I think there is a problem.', zh: '我可以插一句嗎？我覺得有個問題。' },
  ]),
];

export const EN_PHRASES: Phrase[] = [
  phrase(901, 'Nobody liked my idea.', '沒有人喜歡我的點子。', 'tx901', 'teach'),
  phrase(902, 'What are we doing?', '我們要做什麼？', 'tx902', 'teach', { note: '學生在問接下來的活動。' }),
  phrase(903, 'Sure, go ahead.', '當然，請說。', 'tx903', 'meet'),
];

export const EN_META: PackMeta = {
  schemaVersion: 1,
  lang: 'en',
  name: '英文',
  themes: [],
  tags: {},
  labels: { sets: { teach: '教課', meet: '開會' } },
  core: { limit: 60, ids: ['k901', 'k902', 'k903', 'ph901', 'k904', 'k905', 'ph902', 'k906', 'ph903'] },
  review: { size: 10, newPerRound: 3, afterText: true },
  out: { title: '找一段真的英文，聽三到五分鐘。', hosts: ['www.youtube.com'] },
};

/** 站上那幾個 JSON 檔的樣子：內容檢查吃的就是這個。 */
export function enFiles(): Record<string, unknown> {
  return JSON.parse(JSON.stringify({ pack: EN_META, chunks: EN_CHUNKS, phrases: EN_PHRASES, texts: EN_TEXTS })) as Record<string, unknown>;
}

/** 有練習在用的型態是說法和小句子。meta 可以換掉（例如拿掉「新題等那一篇聽讀過」）。 */
export function enLoaded(meta: PackMeta = EN_META, chunks: readonly Chunk[] = EN_CHUNKS, phrases: readonly Phrase[] = EN_PHRASES): LoadedPack {
  return buildLoadedPack(
    enPack,
    meta,
    undefined,
    new Map<string, readonly ItemBase[]>([
      ['chunk', chunks],
      ['phrase', phrases],
    ]),
  );
}

export function enContent(pack: LoadedPack = enLoaded(), extra: Readonly<Record<string, readonly ItemBase[]>> = { text: EN_TEXTS }): ContentService {
  return { load: async () => pack, loadItems: async (_lang, type) => extra[type] ?? pack.itemsOf(type) };
}

/** 德文、法文、英文都有的內容服務：照語言給對應的那一包。首頁、設定這種跨語言的畫面用。 */
export function threeContent(de: ContentService = deContent(), fr: ContentService = frContent(), en: ContentService = enContent()): ContentService {
  const of = (lang: string) => (lang === 'en' ? en : lang === 'fr' ? fr : de);
  return { load: (lang) => of(lang).load(lang), loadItems: (lang, type) => of(lang).loadItems(lang, type) };
}
