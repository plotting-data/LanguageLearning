import type { LangId, Settings } from '../../core/types';
import type { SpeechHints } from '../../packs/types';
import { castVoices, guessVoice, isRoboticVoice, sameLocale, voiceGrade, type SpeakOptions, type Tts, type VoiceInfo } from '../../speech/tts';
import type { StorageAdapter } from '../../storage/adapter';

// 語音和設定的接點：每個語言用哪個聲音。
//
// 設定裡存的聲音有兩種來源，站對它們不一樣：
// - 使用者在這台裝置的設定頁自己選的：站不動它。
// - 站照名字挑的預設：站只會把它換成更好的（機械聲換成人聲、別的地區換成對的地區、
//   一般的換成下載的高品質版本）。
//
// 哪一個是自己選的，記在只屬於這台裝置的一筆紀錄（不進匯出檔，匯入也不動）：聲音的識別碼每台裝置
// 不一樣，從別台匯入的設定裡選的那一個，在這台不算數。
//
// 兩件事是為了聲音的清單不可靠的時候（手機上清單有時晚到、有時不完整）：
// - 站挑的時候只存人聲。這個語言一時只看得到機械聲，這一次照樣念，但不存：清單完整之後才不會卡在它上面。
// - 存著的聲音一時不在清單上，不蓋掉它：這一次用挑到的念，等它回來。

/**
 * 「讀設定、改其中一個語言、整份寫回去」要一個一個排著做。
 * 設定頁同時替每個語言挑一次；不排隊的話，後寫的那一個會把先寫的蓋掉。
 */
const writeQueue = new WeakMap<StorageAdapter, Promise<unknown>>();

function queued<T>(storage: StorageAdapter, run: () => Promise<T>): Promise<T> {
  const next = (writeQueue.get(storage) ?? Promise.resolve()).then(run, run);
  // 這一次失敗不擋後面的。
  writeQueue.set(
    storage,
    next.catch(() => undefined),
  );
  return next;
}

/** 只屬於這台裝置的一筆紀錄：每個語言，使用者在這台的設定頁自己選的是哪一個聲音。 */
const VOICE_CHOSEN_KEY = 'voiceChosen';

async function chosenHere(storage: StorageAdapter): Promise<Partial<Record<LangId, string>>> {
  const value = await storage.getLocal(VOICE_CHOSEN_KEY);
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Partial<Record<LangId, string>> = {};
  for (const [lang, uri] of Object.entries(value)) if (typeof uri === 'string') out[lang as LangId] = uri;
  return out;
}

/** 越小越好：先看是不是人聲，再看地區對不對，再看品質。和 guessVoice 挑的先後一致。 */
function rank(voice: VoiceInfo, locale: string): number {
  return (isRoboticVoice(voice) ? 100 : 0) + (sameLocale(voice.lang, locale) ? 0 : 10) + voiceGrade(voice);
}

/**
 * 現在會用哪個聲音念：存著的那個在這台裝置上就用它，不然照線索挑。
 * 和 tts 念的時候自己挑的是同一套；設定頁用它顯示現在選的是哪一個。
 */
export function voiceInUse(voices: readonly VoiceInfo[], saved: string | undefined, hints: SpeechHints): VoiceInfo | undefined {
  return voices.find((v) => v.uri === saved) ?? guessVoice(voices, hints);
}

/**
 * 替這個語言決定預設的聲音，需要的話存進設定。回傳現在會用的那一個。
 *
 * - voice 清單還沒載入（或這台裝置沒有這個語言的聲音）：什麼都不做，等清單來了再呼叫一次。
 * - 還沒存過：照線索挑一個；挑到人聲才存。
 * - 存著的那個現在不在清單上：不蓋掉，這一次用挑到的。
 * - 存著的是使用者在這台裝置自己選的：不動。
 * - 存著的是站挑的：現在挑得到更好的就換（見上面）。沒有更好的就留著，不會因為清單換了順序就換來換去。
 */
export function ensureDefaultVoice(
  storage: StorageAdapter,
  tts: Tts,
  lang: LangId,
  hints: SpeechHints,
): Promise<string | undefined> {
  return queued(storage, async () => {
    const settings = await storage.getSettings();
    const saved = settings.voices[lang];
    const voices = tts.voices(hints.locale);
    if (voices.length === 0) return saved;
    const guess = guessVoice(voices, hints);
    if (guess === undefined) return saved;
    const save = async () => {
      await storage.patchSettings({ voices: { ...settings.voices, [lang]: guess.uri } });
      return guess.uri;
    };

    const current = saved === undefined ? undefined : voices.find((v) => v.uri === saved);
    if (current === undefined) {
      if (saved === undefined && !isRoboticVoice(guess)) return save();
      return guess.uri;
    }
    if (guess.uri === saved || isRoboticVoice(guess)) return saved;
    if (rank(guess, hints.locale) >= rank(current, hints.locale)) return saved;
    if ((await chosenHere(storage))[lang] === saved) return saved;
    return save();
  });
}

/**
 * 使用者在設定頁自己選了一個聲音：存進設定，並記下這是在這台裝置自己選的，站之後不會換掉它。
 * 先寫設定、再記：設定沒寫成功就不記。
 */
export function chooseVoice(storage: StorageAdapter, lang: LangId, uri: string): Promise<void> {
  return queued(storage, async () => {
    const settings = await storage.getSettings();
    await storage.patchSettings({ voices: { ...settings.voices, [lang]: uri } });
    await storage.setLocal(VOICE_CHOSEN_KEY, { ...(await chosenHere(storage)), [lang]: uri });
  });
}

/**
 * 設定裡還沒有存這個語言的 voice（或存的那個不在這台裝置上）時，照語言包的線索挑，不是用清單的第一個。
 *
 * slot：對話裡第幾個說話者（0 或沒給是主要的聲音）。語言包有列其他說話者的聲音（speech.cast）才有作用：
 * 第 1 個起的人用別的人聲。沒列的語言（德文、法文）不管給什麼，每一句都是主要的聲音。
 */
export function speakOptions(settings: Settings, lang: LangId, hints: SpeechHints, slot?: number): SpeakOptions {
  return {
    locale: hints.locale,
    voiceUri: settings.voices[lang],
    rate: settings.rate,
    hints: { prefer: hints.prefer, ...(hints.avoid ? { avoid: hints.avoid } : {}) },
    ...(hints.cast !== undefined && slot !== undefined && slot > 0 ? { cast: hints.cast, slot } : {}),
  };
}

/**
 * 對話裡其他說話者現在會用哪幾個聲音（不含主要的那一個），最多 others 個。
 * 語言包沒有列（speech.cast）就是空的；這台裝置只有一個人聲時也是空的。設定頁用它顯示。
 */
export function otherVoicesInUse(voices: readonly VoiceInfo[], saved: string | undefined, hints: SpeechHints, others = 2): VoiceInfo[] {
  if (hints.cast === undefined) return [];
  const main = voiceInUse(voices, saved, hints);
  const all = castVoices(voices, main, hints.cast, others + 1).slice(1);
  // 人聲不夠分的時候會輪回主要的那一個或重複：只列真的不一樣的。
  const seen = new Set([main?.uri]);
  return all.filter((v) => !seen.has(v.uri) && (seen.add(v.uri), true));
}
