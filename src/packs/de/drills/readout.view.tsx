import type { ComponentType } from 'preact';
import { AnswerField, useDraft } from '../../field';
import type { Drill, DrillViewProps } from '../../types';
import type { NumberItem, TimeItem } from '../schema';
import { numberLogic, timeLogic, type ReadoutPayload } from './readout.logic';
import './drills.css';

// 時間、數字的畫面：上面一個大大的數字，下面打德文。兩個練習共用。

function makeReadoutView(config: { kind: string; placeholder: string; label: string }): ComponentType<DrillViewProps<ReadoutPayload, string>> {
  return function ReadoutView({ q, phase, verdict, onAnswer }) {
    const p = q.payload;
    const asking = phase === 'ask';
    const [value, setValue] = useDraft(q.qid);

    const submit = (event: Event) => {
      event.preventDefault();
      if (asking) onAnswer(value);
    };

    return (
      <form class="drill readout" onSubmit={submit} autocomplete="off">
        <p class="drill-kind">{config.kind}</p>
        <p class="drill-prompt readout-display">{p.display}</p>
        {p.hint && <p class="drill-sub">{p.hint}</p>}
        <AnswerField qid={q.qid} active={asking} value={value} onInput={setValue} lang="de" placeholder={config.placeholder} label={config.label} />
        {asking ? (
          <div class="row">
            <button type="submit" class="btn pri wide">
              檢查
            </button>
            <button type="button" class="btn" onClick={() => onAnswer('')}>
              不知道
            </button>
          </div>
        ) : (
          verdict && (
            <div class={`drill-result ${verdict.ok ? 'ok' : 'bad'}`} role="status">
              <p class="drill-verdict">{verdict.ok ? '✓ 正確' : '✗ 應為'}</p>
              <p class="drill-answer de" lang="de">
                {p.answer}
              </p>
              {p.alt.length > 0 && (
                <p class="drill-extra">
                  也可以：
                  <span class="de" lang="de">
                    {p.alt.join(' ／ ')}
                  </span>
                </p>
              )}
              {verdict.note && <p class="drill-note">{verdict.note}</p>}
            </div>
          )
        )}
      </form>
    );
  };
}

export const timeDrill: Drill<TimeItem, ReadoutPayload, string> = {
  ...timeLogic,
  render: makeReadoutView({ kind: '時間 · 打德文說法', placeholder: 'halb sechs', label: '打這個時間的德文說法' }),
};

export const numberDrill: Drill<NumberItem, ReadoutPayload, string> = {
  ...numberLogic,
  render: makeReadoutView({ kind: '數字 · 打德文', placeholder: 'zweiundfünfzig', label: '打這個數字的德文' }),
};
