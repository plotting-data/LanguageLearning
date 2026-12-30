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
  /** 把目前這一句念完（觸發 onend）。 */
  finish(): void;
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
    finish() {
      const u = queue.shift();
      u?.onend?.call(u, {} as SpeechSynthesisEvent);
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
      queue.length = 0;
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
      ({ text, lang: '', rate: 1, pitch: 1, volume: 1, voice: null, onend: null, onerror: null }) as unknown as SpeechSynthesisUtterance,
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
