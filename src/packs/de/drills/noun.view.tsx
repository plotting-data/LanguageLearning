import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Drill, DrillViewProps } from '../../types';
import { ARTICLE } from '../consts';
import type { Noun } from '../schema';
import { nounLogic, type NounPayload } from './noun.logic';
import './noun.css';

// 名詞性別的畫面。只管這一題怎麼問、怎麼顯示正解；
// 「下一題」、結算、標記、念答案都是引擎（回合畫面）的事。

// 型別只收布林，但布林的 false 在有些環境會變成「拿掉這個屬性」，瀏覽器就回到預設（會檢查拼字）。
// 所以明確寫成字串 "false"。
const NO_SPELLCHECK = { spellcheck: 'false' } as unknown as { spellcheck: boolean };

function NounView({ q, phase, verdict, onAnswer }: DrillViewProps<NounPayload, string>) {
  const p = q.payload;
  const asking = phase === 'ask';
  const inputRef = useRef<HTMLInputElement>(null);

  // 輸入框的內容跟著題目走：換題就清空。
  // 同一個 input 一直留在畫面上（回饋時也在），手機的鍵盤才不會每題都收起來再打開。
  const [draft, setDraft] = useState({ qid: q.qid, value: '' });
  const value = draft.qid === q.qid ? draft.value : '';

  useLayoutEffect(() => {
    if (asking) inputRef.current?.focus();
  }, [q.qid, asking]);

  const submit = (event: Event) => {
    event.preventDefault();
    if (asking) onAnswer(value);
  };

  return (
    <form class="noun" onSubmit={submit} autocomplete="off">
      <p class="noun-zh">{p.zh}</p>
      <p class="noun-theme">{p.themeLabel}</p>
      <input
        ref={inputRef}
        class="field noun-input"
        type="text"
        lang="de"
        name="answer"
        enterkeyhint={asking ? 'go' : 'next'}
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        {...NO_SPELLCHECK}
        placeholder="der Tisch, Tische"
        aria-label="打冠詞加德文，可以加逗號和複數"
        aria-readonly={!asking}
        value={value}
        onInput={(event) => {
          // 回饋階段不讓改：把畫面上的字改回原樣。
          if (!asking) event.currentTarget.value = value;
          else setDraft({ qid: q.qid, value: event.currentTarget.value });
        }}
        onKeyDown={(event) => {
          // 輸入法選字用的 Enter 不算送出。
          if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) event.preventDefault();
        }}
      />
      {asking ? (
        <>
          <p class="noun-hint">打「冠詞 + 德文」，可以加「, 複數」</p>
          <div class="row">
            <button type="submit" class="btn pri wide">
              檢查
            </button>
            <button type="button" class="btn" onClick={() => onAnswer('')}>
              不知道
            </button>
          </div>
        </>
      ) : (
        verdict && (
          <div class={`noun-result ${verdict.ok ? 'ok' : 'bad'}`} role="status">
            <p class="noun-parts">
              {(verdict.parts ?? []).map((part) => (
                <span key={part.label} class={part.ok ? 'part-ok' : 'part-bad'}>
                  {part.label} {part.ok ? '✓' : '✗'}
                </span>
              ))}
            </p>
            <p class="noun-answer de" lang="de">
              <span class={`noun-article g-${p.gender}`}>{ARTICLE[p.gender]}</span> {p.de}
              {p.gender !== 'pl' && p.plural && <span class="noun-plural">, die {p.plural}</span>}
            </p>
            {p.fem && (
              <p class="noun-extra">
                女性形：
                <span class="de" lang="de">
                  die {p.fem}
                </span>
              </p>
            )}
            {p.ipa && <p class="ipa">/{p.ipa}/</p>}
            {verdict.note && <p class="noun-note">{verdict.note}</p>}
          </div>
        )
      )}
    </form>
  );
}

export const nounDrill: Drill<Noun, NounPayload, string> = { ...nounLogic, render: NounView, browseBy: 'theme' };
