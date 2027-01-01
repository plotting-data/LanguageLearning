import type { LangId, Settings } from '../../core/types';
import type { SpeechHints } from '../../packs/types';
import { guessVoice, type SpeakOptions, type Tts } from '../../speech/tts';
import type { StorageAdapter } from '../../storage/adapter';

// 語音和設定的接點：預設 voice 用名字猜一次並記住，之後只用存下來的。

/**
 * 猜預設 voice 是「讀設定、改其中一個語言、整份寫回去」，所以一個一個排著做。
 * 設定頁同時替每個語言猜一次；不排隊的話，後寫的那一個會把先寫的蓋掉。
 */
const guessQueue = new WeakMap<StorageAdapter, Promise<unknown>>();

/**
 * 這個語言要用哪個 voice。
 * - 設定裡有、裝置上也有：就用它。
 * - 設定裡沒有（或那個 voice 不在這台裝置上）：用名字猜一個，存進設定。
 * - voice 清單還沒載入：先回設定裡的（可能是 undefined），等清單來了再呼叫一次。
 */
export function ensureDefaultVoice(
  storage: StorageAdapter,
  tts: Tts,
  lang: LangId,
  hints: SpeechHints,
): Promise<string | undefined> {
  const run = async (): Promise<string | undefined> => {
    const settings = await storage.getSettings();
    const saved = settings.voices[lang];
    const voices = tts.voices(hints.locale);
    if (voices.length === 0) return saved;
    if (saved !== undefined && voices.some((v) => v.uri === saved)) return saved;
    const guess = guessVoice(voices, hints);
    if (!guess) return saved;
    await storage.patchSettings({ voices: { ...settings.voices, [lang]: guess.uri } });
    return guess.uri;
  };
  const next = (guessQueue.get(storage) ?? Promise.resolve()).then(run, run);
  // 這一次失敗不擋後面的。
  guessQueue.set(
    storage,
    next.catch(() => undefined),
  );
  return next;
}

/** 設定裡還沒有存這個語言的 voice（或存的那個不在這台裝置上）時，照語言包的線索挑，不是用清單的第一個。 */
export function speakOptions(settings: Settings, lang: LangId, hints: SpeechHints): SpeakOptions {
  return {
    locale: hints.locale,
    voiceUri: settings.voices[lang],
    rate: settings.rate,
    hints: { prefer: hints.prefer, ...(hints.avoid ? { avoid: hints.avoid } : {}) },
  };
}
