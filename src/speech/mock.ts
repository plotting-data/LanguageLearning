import type { SpeechEnv } from './tts';

// 測試用的假 speechSynthesis。不發聲，只記下被要求念了什麼。

export interface SpokenRecord {
  text: string;
  lang: string;
  rate: number;
  voice: string | null;
}

export interface MockVoice {
  name: string;
  lang: string;
  voiceURI?: string;
  localService?: boolean;
}

export interface MockSpeech {
  env: SpeechEnv;
  /** 照順序記下每一句。 */
  spoken: SpokenRecord[];
  /** cancel() 被叫了幾次。 */
  cancels: number;
  /** 換掉 voice 清單。fire 為 true 時發出 voiceschanged。 */
  setVoices(voices: MockVoice[], fire?: boolean): void;
  /** 目前這一句開始念（觸發 onstart）。 */
  begin(): void;
  /** 把目前這一句念完（觸發 onend）。 */
  finish(): void;
  /** 還在排隊（含正在念）的句子。 */
  queued(): string[];
  /** 跑一次輪詢。 */
  tick(): void;
  /** 輪詢還開著嗎。 */
  polling(): boolean;
}

function toVoice(v: MockVoice): SpeechSynthesisVoice {
  return {
    name: v.name,
    lang: v.lang,
    voiceURI: v.voiceURI ?? `uri:${v.name}`,
    localService: v.localService ?? true,
    default: false,
  };
}

export function createMockSpeech(initial: MockVoice[] = [], options: { events?: boolean } = {}): MockSpeech {
  let voices = initial.map(toVoice);
  const queue: SpeechSynthesisUtterance[] = [];
  const handlers = new Set<() => void>();
  let intervalFn: (() => void) | undefined;
  const mock: MockSpeech = {
    env: undefined as unknown as SpeechEnv,
    spoken: [],
    cancels: 0,
    setVoices(next, fire = false) {
      voices = next.map(toVoice);
      if (fire) for (const h of [...handlers]) h();
    },
    begin() {
      const u = queue[0];
      u?.onstart?.call(u, {} as SpeechSynthesisEvent);
    },
    finish() {
      const u = queue.shift();
      u?.onend?.call(u, {} as SpeechSynthesisEvent);
    },
    queued() {
      return queue.map((u) => u.text);
    },
    tick() {
      intervalFn?.();
    },
    polling() {
      return intervalFn !== undefined;
    },
  };

  const synth = {
    get speaking() {
      return queue.length > 0;
    },
    get pending() {
      return queue.length > 1;
    },
    paused: false,
    onvoiceschanged: null,
    getVoices: () => voices,
    speak(u: SpeechSynthesisUtterance) {
      queue.push(u);
      mock.spoken.push({ text: u.text, lang: u.lang, rate: u.rate, voice: u.voice?.name ?? null });
    },
    cancel() {
      mock.cancels++;
      // 真的瀏覽器在取消時會對被打斷的句子發 error 事件。
      const dropped = queue.splice(0, queue.length);
      for (const u of dropped) u.onerror?.call(u, { error: 'canceled' } as SpeechSynthesisErrorEvent);
    },
    pause() {},
    resume() {},
    ...(options.events === false
      ? {}
      : {
          addEventListener: (_type: string, fn: () => void) => handlers.add(fn),
          removeEventListener: (_type: string, fn: () => void) => handlers.delete(fn),
        }),
  } as unknown as SpeechSynthesis;

  mock.env = {
    synth,
    createUtterance: (text) =>
      ({ text, lang: '', rate: 1, pitch: 1, volume: 1, voice: null, onstart: null, onend: null, onerror: null }) as unknown as SpeechSynthesisUtterance,
    setInterval: (fn) => {
      intervalFn = fn;
      return 1;
    },
    clearInterval: () => {
      intervalFn = undefined;
    },
  };
  return mock;
}

export const GERMAN_VOICES: MockVoice[] = [
  { name: 'Samantha', lang: 'en-US' },
  { name: 'Eddy (Deutsch (Deutschland))', lang: 'de-DE' },
  { name: 'Anna', lang: 'de-DE' },
  { name: 'Markus', lang: 'de-DE' },
  { name: 'Leonie', lang: 'de-AT' },
  { name: 'Mónica', lang: 'es-ES' },
];

/**
 * 法文的假清單，順序照蘋果裝置實際列的樣子：照字母排，最前面是那一組很機械的聲音，
 * 人聲只有 Thomas，排在後面；Jacques 是那一組機械聲裡的一個（法文（法國）沒有 Reed，那個位置是它）。
 * 加拿大腔的 Amélie 是另一個地區的人聲。
 */
export const FRENCH_VOICES: MockVoice[] = [
  { name: 'Amélie', lang: 'fr-CA' },
  { name: 'Eddy (French (France))', lang: 'fr-FR' },
  { name: 'Flo (French (France))', lang: 'fr-FR' },
  { name: 'Grandma (French (France))', lang: 'fr-FR' },
  { name: 'Grandpa (French (France))', lang: 'fr-FR' },
  { name: 'Jacques', lang: 'fr-FR' },
  { name: 'Rocko (French (France))', lang: 'fr-FR' },
  { name: 'Sandy (French (France))', lang: 'fr-FR' },
  { name: 'Shelley (French (France))', lang: 'fr-FR' },
  { name: 'Thomas', lang: 'fr-FR' },
];
