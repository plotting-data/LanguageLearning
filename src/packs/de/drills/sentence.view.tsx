import { useState } from 'preact/hooks';
import type { Sentence } from '../../../content/schema/shared';
import { AnswerField, useDraft } from '../../field';
import type { Drill, DrillViewProps } from '../../types';
import { matchesSentence, sentenceLogic, type SentencePayload, type SentenceResponse } from './sentence.logic';
import './drills.css';

// 句子的畫面（自評）：題目 → 說或打 →「看答案」→ 自己按「錯」或「對」。
// 按「看答案」時在同一個點擊裡通知引擎（onReveal），引擎負責念出句子；這裡不碰語音。
// 按完對或錯，引擎直接出下一題，所以這個畫面沒有回饋階段要顯示。

function SentenceView({ q, phase, onAnswer, onReveal }: DrillViewProps<SentencePayload, SentenceResponse>) {
  const p = q.payload;
  const [value, setValue] = useDraft(q.qid);
  // 答案開在哪一題。換題就回到蓋著的。
  const [revealedFor, setRevealedFor] = useState<string>();
  const revealed = revealedFor === q.qid || phase === 'feedback';
  const typed = value.trim();

  const reveal = (event: Event) => {
    event.preventDefault();
    if (revealed) return;
    setRevealedFor(q.qid);
    onReveal?.();
  };

  const rate = (ok: boolean) => {
    if (phase === 'ask') onAnswer({ typed: value, ok });
  };

  return (
    <form class="drill sentence" onSubmit={reveal} autocomplete="off">
      <p class="drill-kind">句子 · 說或打出德文</p>
      <p class="drill-prompt sentence-prompt">{p.prompt}</p>
      <p class="drill-sub">{p.sourceLabel}</p>
      <AnswerField
        qid={q.qid}
        active={!revealed}
        value={value}
        onInput={setValue}
        lang="de"
        placeholder="可以不打，說出來就好"
        label="打出這一句德文（可以不打）"
      />
      {!revealed ? (
        <div class="row">
          <button type="submit" class="btn pri wide">
            看答案
          </button>
        </div>
      ) : (
        <>
          <div class="drill-result plain" role="status">
            <p class="drill-answer sentence-answer de" lang="de">
              {p.text}
            </p>
            {p.fromCue && <p class="drill-extra">{p.zh}</p>}
            {typed !== '' && (
              <p class="drill-extra">
                你打的：
                <span class="de" lang="de">
                  {typed}
                </span>
                {matchesSentence(typed, p.text) && '（和答案一樣）'}
              </p>
            )}
            {p.original && (
              <p class="drill-note">
                原本寫：
                <span class="de" lang="de">
                  {p.original}
                </span>
              </p>
            )}
            {p.why && <p class="drill-note">為什麼改：{p.why}</p>}
            {p.note && <p class="drill-note">{p.note}</p>}
          </div>
          {phase === 'ask' && (
            <div class="row" role="group" aria-label="自己判斷">
              <button type="button" class="btn wide rate-bad" onClick={() => rate(false)}>
                ✗ 錯
              </button>
              <button type="button" class="btn wide rate-ok" onClick={() => rate(true)}>
                ✓ 對
              </button>
            </div>
          )}
        </>
      )}
    </form>
  );
}

export const sentenceDrill: Drill<Sentence, SentencePayload, SentenceResponse> = {
  ...sentenceLogic,
  render: SentenceView,
  browseBy: ['source', 'lesson'],
};
