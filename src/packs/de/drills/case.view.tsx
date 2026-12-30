import { useState } from 'preact/hooks';
import { AnswerField, useDraft } from '../../field';
import type { Drill, DrillViewProps } from '../../types';
import { GENDER_NAME } from '../consts';
import type { CaseItem } from '../schema';
import { caseAsk, caseLogic, splitTemplate, type CasePayload } from './case.logic';
import './drills.css';

// 格填空的畫面。「提示」只是把選項列出來看，不能點選項作答（不做選擇模式）。

function CaseView({ q, phase, verdict, onAnswer }: DrillViewProps<CasePayload, string>) {
  const p = q.payload;
  const asking = phase === 'ask';
  const [value, setValue] = useDraft(q.qid);
  // 提示開在哪一題。換題就回到關著的。
  const [hintFor, setHintFor] = useState<string>();
  const hint = hintFor === q.qid;
  const [before, after] = splitTemplate(p.template);
  const ask = caseAsk(p.artType);

  const submit = (event: Event) => {
    event.preventDefault();
    if (asking) onAnswer(value);
  };

  return (
    <form class="drill case" onSubmit={submit} autocomplete="off">
      <p class="drill-kind">格填空 · 打{ask}</p>
      <p class="drill-prompt de case-sentence" lang="de">
        {before}
        <span class={`case-blank${asking ? '' : ' filled'}`}>{asking ? '\u00a0' : p.answer}</span>
        {after}
      </p>
      <p class="drill-sub">{p.zh}</p>
      <AnswerField qid={q.qid} active={asking} value={value} onInput={setValue} lang="de" placeholder={ask} label={`打空格裡的${ask}`} />
      {asking ? (
        <>
          {hint && (
            <p class="case-options" lang="de" aria-label="選項">
              {p.options.map((option) => (
                <span key={option}>{option}</span>
              ))}
            </p>
          )}
          <div class="row">
            <button type="submit" class="btn pri wide">
              檢查
            </button>
            {p.options.length > 0 && (
              <button type="button" class="btn" aria-pressed={hint} onClick={() => setHintFor(hint ? undefined : q.qid)}>
                提示
              </button>
            )}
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
              {p.answer}
            </p>
            <p class="drill-extra">
              <span class="drill-tag">{p.caseLabel}</span>
              {p.trigger}
            </p>
            <p class="drill-extra">
              <span class="de" lang="de">
                {p.noun}
              </span>
              （{GENDER_NAME[p.gender]}）
            </p>
            {verdict.note && <p class="drill-note">{verdict.note}</p>}
          </div>
        )
      )}
    </form>
  );
}

export const caseDrill: Drill<CaseItem, CasePayload, string> = { ...caseLogic, render: CaseView, browseBy: ['caseType', 'artType'] };
