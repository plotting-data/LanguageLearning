import { AnswerField, useDraft } from '../../field';
import type { Drill, DrillViewProps } from '../../types';
import { PERSONS } from '../consts';
import type { Verb } from '../schema';
import { verbAnswer, verbLogic, type VerbPayload } from './verb.logic';
import './drills.css';

// 動詞反射的畫面：人稱 + 原形，打出變化形。沒有計時。

function VerbView({ q, phase, verdict, onAnswer }: DrillViewProps<VerbPayload, string>) {
  const p = q.payload;
  const asking = phase === 'ask';
  const [value, setValue] = useDraft(q.qid);

  const submit = (event: Event) => {
    event.preventDefault();
    if (asking) onAnswer(value);
  };

  return (
    <form class="drill verb" onSubmit={submit} autocomplete="off">
      <p class="drill-kind">動詞反射</p>
      <p class="drill-prompt de verb-prompt" lang="de">
        {p.personLabel} + {p.inf}
      </p>
      <p class="drill-sub">
        {p.zh} · {p.kindLabel}
      </p>
      <AnswerField
        qid={q.qid}
        active={asking}
        value={value}
        onInput={setValue}
        lang="de"
        placeholder="動詞變化"
        label={`打 ${p.personLabel} 的 ${p.inf}`}
      />
      {asking ? (
        <>
          <p class="drill-hint">只打變化形就好，前面加主詞也可以</p>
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
          <div class={`drill-result ${verdict.ok ? 'ok' : 'bad'}`} role="status">
            <p class="drill-verdict">{verdict.ok ? '✓ 正確' : '✗ 應為'}</p>
            <p class="drill-answer de" lang="de">
              {verbAnswer(p)}
            </p>
            <p class="verb-forms de" lang="de">
              {PERSONS.map((person) => (
                <span key={person} class={person === p.person ? 'now' : undefined}>
                  {person} {p.forms[person]}
                </span>
              ))}
            </p>
            {p.ipa && <p class="ipa">/{p.ipa}/</p>}
            {verdict.note && <p class="drill-note">{verdict.note}</p>}
          </div>
        )
      )}
    </form>
  );
}

export const verbDrill: Drill<Verb, VerbPayload, string> = { ...verbLogic, render: VerbView, browseBy: ['sets', 'kind'] };
