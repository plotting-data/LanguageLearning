import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import './drill.css';

// 打字題共用的輸入框。每個語言的每個打字練習都用這一個，行為才會一致：
// - 關掉自動修正、自動大寫、拼字檢查（不然手機會把德文改掉）。
// - 輸入法選字用的 Enter 不算送出。
// - 回饋時字留著，但不能改。
// - 同一種練習連著出時是同一個 <input>，換題只清空，手機的鍵盤才不會每題收起來再打開。

// 型別只收布林，但布林的 false 在有些環境會變成「拿掉這個屬性」，瀏覽器就回到預設（會檢查拼字）。
// 所以明確寫成字串 "false"。
const NO_SPELLCHECK = { spellcheck: 'false' } as unknown as { spellcheck: boolean };

/** 輸入框的內容跟著題目走：換題就清空。 */
export function useDraft(qid: string): [string, (value: string) => void] {
  const [draft, setDraft] = useState({ qid, value: '' });
  const value = draft.qid === qid ? draft.value : '';
  return [value, (next) => setDraft({ qid, value: next })];
}

export interface AnswerFieldProps {
  /** 這一題的鍵。換題時把游標放回來。 */
  qid: string;
  /** 作答中才能改。 */
  active: boolean;
  value: string;
  onInput(value: string): void;
  /** 輸入內容的語言，例如 de。 */
  lang: string;
  /** 給螢幕閱讀器的說明。 */
  label: string;
  placeholder?: string;
  class?: string;
}

export function AnswerField({ qid, active, value, onInput, lang, label, placeholder, class: extra }: AnswerFieldProps) {
  const ref = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    if (active) ref.current?.focus();
  }, [qid, active]);

  return (
    <input
      ref={ref}
      class={`field answer-field${extra ? ` ${extra}` : ''}`}
      type="text"
      lang={lang}
      name="answer"
      enterkeyhint={active ? 'go' : 'next'}
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      {...NO_SPELLCHECK}
      placeholder={placeholder}
      aria-label={label}
      aria-readonly={!active}
      value={value}
      onInput={(event) => {
        // 回饋階段不讓改：把畫面上的字改回原樣。
        if (!active) event.currentTarget.value = value;
        else onInput(event.currentTarget.value);
      }}
      onKeyDown={(event) => {
        // 輸入法選字用的 Enter 不算送出。
        if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) event.preventDefault();
      }}
    />
  );
}
