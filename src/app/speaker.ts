import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { LangId } from '../core/types';
import type { SpeechHints } from '../packs/types';
import { useApp } from './context';
import { useSettings } from './hooks';
import { ensureDefaultVoice, speakOptions } from './services/speech';

// 檢視的播音。檢視自己碰不到語音，只拿到這裡的三個 callback。
//
// - speak：念一句。要在點擊的同步呼叫裡叫（iOS 每次載入後的第一句一定要這樣）。
// - playAll：連播。第一句 speakNow、其餘 enqueue，全部在同一個點擊裡排好；
//   靠語音事件知道念到哪一句，沒有計時器。
// - 離開畫面時自動停。

export interface PlayHandlers {
  /** 第 index 句開始念了。 */
  line?(index: number): void;
  /** 全部念完了。被打斷或按停止就不會通知。 */
  done?(): void;
}

export interface Speaker {
  /** voice：對話裡第幾個說話者的聲音（0 或沒給是主要的聲音）。語言包有列其他說話者的聲音才有差別。 */
  speak(text: string, voice?: number): void;
  /** voices：每一句各是第幾個說話者的聲音，和 texts 一一對應。 */
  playAll(texts: readonly string[], on?: PlayHandlers, voices?: readonly (number | undefined)[]): void;
  stop(): void;
  /** 這台裝置沒有這個語言的語音，所以沒有念出來。 */
  noVoice: boolean;
}

export function useSpeaker(lang: LangId, hints: SpeechHints | undefined): Speaker {
  const { storage, tts } = useApp();
  const [settings] = useSettings();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const hintsRef = useRef(hints);
  hintsRef.current = hints;
  const [noVoice, setNoVoice] = useState(false);
  // 每次開始念或停止就加一。舊的那一輪連播之後才到的事件靠它認出來、不理會。
  const run = useRef(0);

  // 每次要念之前替這個語言決定預設的聲音（services/speech.ts）。voice 清單是非同步來的，來了再看一次。
  useEffect(() => {
    if (!hints) return;
    const guess = () => void ensureDefaultVoice(storage, tts, lang, hints).catch(() => undefined);
    guess();
    return tts.onVoices(guess);
  }, [storage, tts, lang, hints]);

  // 離開畫面就停，不要在下一個畫面繼續念。
  // 用 layout effect：它的收尾在畫面拿掉的當下就跑，一般的 effect 會晚一點。
  useLayoutEffect(
    () => () => {
      run.current++;
      tts.cancel();
    },
    [tts],
  );

  const speak = useCallback(
    (text: string, voice?: number) => {
      const current = settingsRef.current;
      const currentHints = hintsRef.current;
      if (!current || !currentHints) return;
      run.current++;
      if (tts.speakNow(text, speakOptions(current, lang, currentHints, voice)) === 'no-voice') setNoVoice(true);
    },
    [tts, lang],
  );

  const playAll = useCallback(
    (texts: readonly string[], on: PlayHandlers = {}, voices: readonly (number | undefined)[] = []) => {
      const current = settingsRef.current;
      const currentHints = hintsRef.current;
      if (!current || !currentHints) return;
      const token = ++run.current;
      const live = () => token === run.current;
      let spoken = 0;
      texts.forEach((text, index) => {
        const last = index === texts.length - 1;
        const options = {
          ...speakOptions(current, lang, currentHints, voices[index]),
          onStart: () => {
            if (live()) on.line?.(index);
          },
          onEnd: () => {
            if (live() && last) on.done?.();
          },
        };
        const result = spoken === 0 ? tts.speakNow(text, options) : tts.enqueue(text, options);
        if (result === 'spoken') spoken++;
        if (result === 'no-voice') setNoVoice(true);
      });
      // 一句都沒念出去（沒有語音、或沒有東西要念）：不會有任何事件，直接算結束。
      if (spoken === 0 && live()) on.done?.();
    },
    [tts, lang],
  );

  const stop = useCallback(() => {
    run.current++;
    tts.cancel();
  }, [tts]);

  return useMemo(() => ({ speak, playAll, stop, noVoice }), [speak, playAll, stop, noVoice]);
}
