import { AnswerField, useDraft } from '../../field';
import type { Drill, DrillViewProps } from '../../types';
import { ARTICLE } from '../consts';
import type { Noun } from '../schema';
import { nounLogic, type NounPayload } from './noun.logic';
import './noun.css';

// 名詞性別的畫面。只管這一題怎麼問、怎麼顯示正解；
// 「下一題」、結算、標記、念答案都是引擎（回合畫面）的事。

function NounView({ q, phase, verdict, onAnswer }: DrillViewProps<NounPayload, string>) {
  const p = q.payload;
  const asking = phase === 'ask';
  const [value, setValue] = useDraft(q.qid);

  const submit = (event: Event) => {
    event.preventDefault();
    if (asking) onAnswer(value);
  };

  return (
    <form class="noun" onSubmit={submit} autocomplete="off">
      <p class="noun-zh">{p.zh}</p>
      <p class="noun-theme">{p.themeLabel}</p>
      <AnswerField
        qid={q.qid}
        active={asking}
        value={value}
        onInput={setValue}
        lang="de"
        class="noun-input"
        placeholder="der Tisch, Tische"
        label="打冠詞加德文，可以加逗號和複數"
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

export const nounDrill: Drill<Noun, NounPayload, string> = { ...nounLogic, render: NounView, browseBy: ['theme'] };
