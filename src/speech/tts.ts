// 語音：瀏覽器的 speechSynthesis。全站只有這個檔碰它。
//
// - 依語言列出裝置上的 voice。清單是非同步載入的（voiceschanged），有些瀏覽器不發事件，所以另外輪詢補抓。
// - iOS：每次載入後的第一句必須在點擊或按鍵的同步呼叫裡（speakNow）；之後的可以排隊（enqueue）。
// - 沒有該語言的 voice 時不發聲、回報狀態，由畫面顯示提示。
// - speechSynthesis 是注入的，測試用 mock。

export interface VoiceInfo {
  /** 設定裡存的是這個。 */
  uri: string;
  name: string;
  /** 例如 de-DE。 */
  lang: string;
  local: boolean;
}

export interface SpeakOptions {
  /** 例如 de-DE。 */
  locale: string;
  /** 指定 voice（VoiceInfo.uri）。沒給或裝置上沒有，就照 hints 挑；沒有 hints 就用這個語言的第一個。 */
  voiceUri?: string | undefined;
  /**
   * 指定的 voice 不能用時，照名字挑一個（和猜預設 voice 是同一套）。
   * 預設的 voice 是清單載入之後才猜、才存進設定的；在那之前念的第一句也要挑對，
   * 不然會落到清單的第一個，蘋果裝置上那常常是很機械的聲音。
   */
  hints?: Pick<VoiceHints, 'prefer' | 'avoid'> | undefined;
  /** 0.75／1／1.25。 */
  rate: number;
  /** 這一句開始念了。連播時用來標出念到哪一行。 */
  onStart?: (() => void) | undefined;
  /** 這一句結束了：念完、出錯、或被打斷，都只通知一次。 */
  onEnd?: (() => void) | undefined;
}

/** spoken：送出去念了。no-voice：這台裝置沒有這個語言的語音。unsupported：瀏覽器不支援。empty：沒有東西要念。 */
export type SpeakResult = 'spoken' | 'no-voice' | 'unsupported' | 'empty';

/** 猜預設 voice 的線索（和 packs/types.ts 的 SpeechHints 同形）。 */
export interface VoiceHints {
  locale: string;
  prefer: readonly string[];
  avoid?: readonly string[];
}

export interface SpeechEnv {
  synth: SpeechSynthesis | undefined;
  createUtterance: ((text: string) => SpeechSynthesisUtterance) | undefined;
  setInterval: (fn: () => void, ms: number) => unknown;
  clearInterval: (handle: unknown) => void;
}

export interface Tts {
  readonly supported: boolean;
  /** 這次載入後有沒有在使用者手勢裡發過聲（iOS 要先過這一關）。 */
  readonly unlocked: boolean;
  /** 這個語言的 voice：完全相符的地區在前，同語言其他地區在後。 */
  voices(locale: string): VoiceInfo[];
  /** 裝置上的 voice 清單載入了沒。還沒載入時 voices() 是空的，但不代表沒有語音。 */
  voicesLoaded(): boolean;
  /** voice 清單變動時通知。回傳取消的函式。 */
  onVoices(listener: () => void): () => void;
  /** 在點擊或按鍵的同步呼叫裡用：打斷正在念的，立刻念這一句。 */
  speakNow(text: string, options: SpeakOptions): SpeakResult;
  /** 接在目前這一句後面。給自動念與連播用；每次載入後的第一句不能走這裡。 */
  enqueue(text: string, options: SpeakOptions): SpeakResult;
  cancel(): void;
  dispose(): void;
}

function normalizeLang(lang: string): string {
  return lang.replace(/_/g, '-').toLowerCase();
}

function languageOf(lang: string): string {
  return normalizeLang(lang).split('-')[0] ?? '';
}

function toInfo(voice: SpeechSynthesisVoice): VoiceInfo {
  return {
    uri: voice.voiceURI || voice.name,
    name: voice.name,
    lang: voice.lang.replace(/_/g, '-'),
    local: voice.localService,
  };
}

/** 從清單裡挑出這個語言的 voice，完全相符的地區排前面。 */
export function voicesFor(all: readonly VoiceInfo[], locale: string): VoiceInfo[] {
  const want = normalizeLang(locale);
  const language = languageOf(locale);
  const exact = all.filter((v) => normalizeLang(v.lang) === want);
  const sameLanguage = all.filter((v) => normalizeLang(v.lang) !== want && languageOf(v.lang) === language);
  return [...exact, ...sameLanguage];
}

/**
 * 蘋果裝置上不是人聲的聲音。清單照字母排，它們常常排在最前面；
 * 名字在清單裡是「Eddy (德文（德國）)」這種樣子。每個語言挑聲音時都避開，語言包不用各自再列。
 *
 * 2027-01-01 用系統的識別碼對過（docs/ARCHITECTURE.md 第 21 節）：
 * - 每個語言都有的那一組（識別碼是 com.apple.eloquence.…）：八個名字。法文（法國）沒有 Reed，
 *   那個位置是 Jacques，所以 Jacques 也是這一組的，不是人聲。
 * - 英文（美國）另外有的：舊的合成聲音（Fred、Junior、Kathy、Ralph）和十五個搞笑的聲音。
 *   只避開那八個的話，美式英文第一個挑到的會是 Albert。
 */
export const ROBOTIC_VOICES = [
  'Eddy', 'Flo', 'Grandma', 'Grandpa', 'Jacques', 'Reed', 'Rocko', 'Sandy', 'Shelley',
  'Fred', 'Junior', 'Kathy', 'Ralph',
  'Albert', 'Bad News', 'Bahh', 'Bells', 'Boing', 'Bubbles', 'Cellos', 'Good News', 'Jester', 'Organ', 'Superstar', 'Trinoids', 'Whisper', 'Wobble', 'Zarvox',
] as const;

// 照名字的開頭比，後面不能再接字母：Florence、Morgan、Frederik 不算。
const ROBOTIC = new RegExp(`^(${ROBOTIC_VOICES.join('|')})(?![\\p{L}\\p{N}])`, 'iu');

/**
 * 這個聲音是不是機械聲。給名字就只看名字；給整個 voice 的話，識別碼（Safari 給的 voiceURI）
 * 裡看得出是那一組的也算，名字沒列到的也擋得到。
 */
export function isRoboticVoice(voice: string | { name: string; uri?: string | undefined }): boolean {
  const name = typeof voice === 'string' ? voice : voice.name;
  const uri = typeof voice === 'string' ? '' : (voice.uri ?? '');
  if (/com\.apple\.eloquence\./i.test(uri)) return true;
  return ROBOTIC.test(name.trim());
}

/** 聲音的品質：0 是下載的高級版（Premium），1 是優化版（Enhanced），2 是一般的。名字是照系統的語言顯示的。 */
export function voiceGrade(name: string): 0 | 1 | 2 {
  if (/premium|高級|高级/i.test(name)) return 0;
  if (/enhanced|優化|优化/i.test(name)) return 1;
  return 2;
}

/**
 * 用名字猜預設 voice。voices 要先用 voicesFor() 排好（完全相符的地區在前）。
 *
 * - 機械聲（ROBOTIC_VOICES）一律排除：這個語言只剩機械聲時才用它。
 * - 先找偏好的名字，照偏好的順序；同樣在偏好名單上的，下載的高品質版本排在一般的前面。
 * - 再找不在迴避名單裡的；都在迴避名單裡，就用第一個不是機械聲的。
 * - 完全相符的地區有人聲就不看其他地區。
 */
export function guessVoice(voices: readonly VoiceInfo[], hints: VoiceHints): VoiceInfo | undefined {
  if (voices.length === 0) return undefined;
  const want = normalizeLang(hints.locale);
  const exact = voices.filter((v) => normalizeLang(v.lang) === want);
  const avoid = (hints.avoid ?? []).map((a) => a.toLowerCase());
  for (const group of [exact, voices]) {
    const human = group.filter((v) => !isRoboticVoice(v));
    if (human.length === 0) continue;
    for (const grade of [0, 1, 2] as const) {
      for (const name of hints.prefer) {
        const hit = human.find((v) => voiceGrade(v.name) === grade && v.name.toLowerCase().includes(name.toLowerCase()));
        if (hit) return hit;
      }
    }
    const neutral = human.filter((v) => !avoid.some((a) => v.name.toLowerCase().includes(a)));
    // sort 是穩定的：同一級的照清單原本的順序。
    return [...(neutral.length > 0 ? neutral : human)].sort((x, y) => voiceGrade(x.name) - voiceGrade(y.name))[0];
  }
  // 這個語言只有機械聲。
  return exact[0] ?? voices[0];
}

const POLL_MS = 250;
const POLL_TIMES = 12;

export function createTts(env: SpeechEnv): Tts {
  const { synth, createUtterance } = env;
  const supported = synth !== undefined && createUtterance !== undefined;
  const listeners = new Set<() => void>();
  // 念到一半的 utterance 要有人拿著，不然有些瀏覽器會把它回收掉，結束事件就不來了。
  const active = new Set<SpeechSynthesisUtterance>();
  let unlocked = false;
  let lastCount = -1;
  let pollHandle: unknown;
  let polls = 0;

  const rawVoices = (): SpeechSynthesisVoice[] => {
    if (!synth) return [];
    try {
      return synth.getVoices() ?? [];
    } catch {
      return [];
    }
  };

  const notifyIfChanged = () => {
    const count = rawVoices().length;
    if (count === lastCount) return;
    lastCount = count;
    for (const fn of [...listeners]) fn();
  };

  const stopPolling = () => {
    if (pollHandle !== undefined) env.clearInterval(pollHandle);
    pollHandle = undefined;
  };

  if (synth) {
    lastCount = rawVoices().length;
    if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', notifyIfChanged);
    else synth.onvoiceschanged = notifyIfChanged;
    // Safari 有時不發 voiceschanged：開頭幾秒輪詢補抓。
    pollHandle = env.setInterval(() => {
      polls++;
      notifyIfChanged();
      if (polls >= POLL_TIMES) stopPolling();
    }, POLL_MS);
  }

  const speak = (text: string, options: SpeakOptions, interrupt: boolean): SpeakResult => {
    if (!synth || !createUtterance) return 'unsupported';
    const content = text.trim();
    if (content === '') return 'empty';

    const all = rawVoices();
    const candidates = voicesFor(all.map(toInfo), options.locale);
    // 清單載入了、但裡面沒有這個語言：不要用別的語言的聲音亂念。
    // 清單還是空的（還沒載入）就照念，讓瀏覽器依 lang 自己挑。
    if (all.length > 0 && candidates.length === 0) return 'no-voice';

    const utterance = createUtterance(content);
    utterance.lang = options.locale;
    utterance.rate = options.rate;
    // 指定的 voice 要是這個語言的才用；不然照名字的線索挑，沒有線索就用這個語言的第一個。
    const fallback = options.hints ? guessVoice(candidates, { locale: options.locale, ...options.hints }) : candidates[0];
    const chosen = candidates.find((v) => v.uri === options.voiceUri)?.uri ?? fallback?.uri;
    const voice = chosen === undefined ? undefined : all.find((v) => (v.voiceURI || v.name) === chosen);
    if (voice) utterance.voice = voice;

    let ended = false;
    const release = () => {
      active.delete(utterance);
      if (ended) return;
      ended = true;
      options.onEnd?.();
    };
    utterance.onstart = () => options.onStart?.();
    utterance.onend = release;
    utterance.onerror = release;
    active.add(utterance);

    try {
      // 沒在念的時候不要叫 cancel()：有些 Safari 會連接下來那一句一起取消。
      if (interrupt && (synth.speaking || synth.pending)) synth.cancel();
      synth.speak(utterance);
    } catch {
      release();
      return 'unsupported';
    }
    if (interrupt) unlocked = true;
    return 'spoken';
  };

  return {
    supported,
    get unlocked() {
      return unlocked;
    },
    voices(locale) {
      return voicesFor(rawVoices().map(toInfo), locale);
    },
    voicesLoaded() {
      return rawVoices().length > 0;
    },
    onVoices(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    speakNow(text, options) {
      return speak(text, options, true);
    },
    enqueue(text, options) {
      return speak(text, options, false);
    },
    cancel() {
      try {
        // 和 speakNow 一樣：沒在念、也沒有排隊的，就不去叫 cancel()（有些 Safari 會連接下來那一句一起取消）。
        // 文章換模式時都會來這裡停一次，大部分時候其實沒有東西在念。
        if (synth && (synth.speaking || synth.pending)) synth.cancel();
      } catch {
        // 不支援就算了
      }
      active.clear();
    },
    dispose() {
      stopPolling();
      listeners.clear();
      if (synth) {
        if (typeof synth.removeEventListener === 'function') synth.removeEventListener('voiceschanged', notifyIfChanged);
        else synth.onvoiceschanged = null;
      }
    },
  };
}

/** 瀏覽器的實際環境。不支援語音的瀏覽器會得到一個 supported 為 false 的 Tts。 */
export function browserSpeechEnv(): SpeechEnv {
  const hasSynth = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const hasUtterance = typeof SpeechSynthesisUtterance !== 'undefined';
  return {
    synth: hasSynth ? window.speechSynthesis : undefined,
    createUtterance: hasUtterance ? (text) => new SpeechSynthesisUtterance(text) : undefined,
    setInterval: (fn, ms) => window.setInterval(fn, ms),
    clearInterval: (handle) => window.clearInterval(handle as number),
  };
}
