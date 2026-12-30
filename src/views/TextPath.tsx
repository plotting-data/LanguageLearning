import { useEffect, useRef, useState } from 'preact/hooks';
import type { TextLine } from '../content/schema/shared';
import type { PathStage } from '../core/reading';
import { LineRow, Retell, Roleplay, canRoleplay, useStopWhenRemoved, type ReaderCore } from './TextReader';
import { STEP_TITLE, pathSteps, sayLineOf, type PathStep } from './textpath.logic';
import './views.css';

// 今天的路的第二、三步：把文章的讀、聽、重述、你來說接成一步一步。
//
// - 全程不用選：每個小步驟只有一顆主要的按鈕。
// - 每一段聲音都由那一步的按鈕開始（iOS：每次載入後的第一句要在點擊裡）。
// - 沒有計時，也不批改。和其他檢視一樣只拿資料和 callback：
//   做完了通知外面（onDone），紀錄由 src/app/ 寫。

export interface TextPathProps extends ReaderCore {
  /** 這一篇今天做第幾次：first 聽讀、again 只聽、retell 重述。 */
  stage: PathStage;
  /** 這一次的小步驟都走完了。 */
  onDone(): void;
}

// ───────── 聽：原文遮住，連播一遍 ─────────

function ListenStep({ props, again, nextLabel, onNext }: { props: ReaderCore; again: boolean; nextLabel: string; onNext(): void }) {
  const lines = props.text.lines;
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(new Set());
  useStopWhenRemoved(props.onStop);

  const play = () => {
    setStarted(true);
    props.onPlayAll(
      lines.map((line) => line.text),
      { line: setPlaying, done: () => setPlaying(null) },
    );
  };
  const stop = () => {
    props.onStop();
    setPlaying(null);
  };
  const playLabel = again ? '▶ 再聽一遍' : '▶ 聽一遍';

  return (
    <>
      <p class="view-note">{again ? '現在不看字，再聽一遍。' : '先不看字，聽一遍。聽不懂的地方先放著。'}</p>
      {/*
        兩顆按鈕的位置不變，只換哪一顆是主要的：還沒聽是「聽一遍」，按過之後是「下一步」。
        位置會換的話，在手機上連點兩下就把這一步跳過了。
      */}
      <div class="row">
        <button type="button" class={started ? 'btn wide' : 'btn pri wide'} onClick={play}>
          {playLabel}
        </button>
        {started && (
          <button type="button" class="btn" onClick={stop}>
            ■ 停止
          </button>
        )}
      </div>
      <div class="row">
        <button type="button" class={started ? 'btn pri wide' : 'btn wide'} onClick={onNext}>
          {nextLabel}
        </button>
      </div>
      <ol class="tlines">
        {lines.map((line, index) => (
          <LineRow
            key={index}
            lang={props.lang}
            line={line}
            index={index}
            shown={revealed.has(index)}
            withZh={false}
            playing={playing === index}
            selected={null}
            onSelect={() => undefined}
            onReveal={() => setRevealed(new Set([...revealed, index]))}
            onPlay={() => {
              setPlaying(null);
              props.onSpeak(line.text);
            }}
            gloss={props.gloss}
          />
        ))}
      </ol>
    </>
  );
}

// ───────── 讀：看字，不懂的點一下 ─────────

function ReadStep({ props, onNext }: { props: ReaderCore; onNext(): void }) {
  const lines = props.text.lines;
  const [selected, setSelected] = useState<{ line: number; token: number } | null>(null);
  const [withZh, setWithZh] = useState(false);
  useStopWhenRemoved(props.onStop);

  return (
    <>
      <p class="view-note">看著字讀一遍。不懂的字點一下看註解；每一行可以再聽一次。</p>
      <div class="row">
        <button type="button" class="btn" aria-pressed={withZh} onClick={() => setWithZh(!withZh)}>
          顯示中文
        </button>
      </div>
      <ol class="tlines">
        {lines.map((line, index) => (
          <LineRow
            key={index}
            lang={props.lang}
            line={line}
            index={index}
            shown
            withZh={withZh}
            playing={false}
            selected={selected?.line === index ? selected.token : null}
            onSelect={(token) => setSelected(token === null ? null : { line: index, token })}
            onReveal={() => undefined}
            onPlay={() => props.onSpeak(line.text)}
            gloss={props.gloss}
            onLookup={props.onLookup}
          />
        ))}
      </ol>
      {/* 讀完才按，所以放在最下面。 */}
      <div class="row">
        <button type="button" class="btn pri wide" onClick={onNext}>
          讀完了，再聽一遍
        </button>
      </div>
    </>
  );
}

// ───────── 外框：照順序走 ─────────

export function TextPath(props: TextPathProps) {
  const steps = pathSteps(props.stage, canRoleplay(props.text));
  const [at, setAt] = useState(0);
  const step = steps[Math.min(at, steps.length - 1)] as PathStep;
  const last = at >= steps.length - 1;
  const next = () => {
    if (last) props.onDone();
    else setAt(at + 1);
  };
  // 換小步驟時回到最上面（讀的那一步的按鈕在最下面，不捲回來會停在半路）。
  const top = useRef<HTMLParagraphElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else top.current?.scrollIntoView?.({ block: 'start' });
  }, [at]);

  return (
    <div class="stack">
      <p ref={top} class="path-step" aria-label={`第 ${at + 1} 個小步驟，共 ${steps.length} 個：${STEP_TITLE[step]}`}>
        <span class="path-count">
          {at + 1}／{steps.length}
        </span>
        {STEP_TITLE[step]}
      </p>
      {step === 'listen' && <ListenStep key="listen" props={props} again={false} nextLabel={last ? '聽完了' : '下一步'} onNext={next} />}
      {step === 'gist' && (
        <>
          <p class="view-note">先不看字，用中文說說看：這一篇在講什麼？說不完整沒關係，說了再看原文。</p>
          <div class="row">
            <button type="button" class="btn pri wide" onClick={next}>
              說了，看原文
            </button>
          </div>
        </>
      )}
      {step === 'read' && <ReadStep props={props} onNext={next} />}
      {step === 'relisten' && <ListenStep key="relisten" props={props} again nextLabel="聽完了" onNext={next} />}
      {step === 'roleplay' && <Roleplay props={props} onFinished={next} />}
      {step === 'retell' && (
        <>
          <Retell props={props} />
          <div class="row">
            <button type="button" class="btn pri wide" onClick={next}>
              說完了
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ───────── 第三步：說一句 ─────────

export interface SayStepProps {
  lang: string;
  text: { lines: readonly TextLine[]; say?: { line: number; hint?: string | undefined } | undefined };
  /** 念這一句。要在點擊的同步呼叫裡叫。 */
  onSpeak(text: string): void;
  /** 說了。 */
  onDone(): void;
}

/** 拿今天那一篇的一句，換成自己的事說出來。站不錄音、不批改。 */
export function SayStep({ lang, text, onSpeak, onDone }: SayStepProps) {
  const { index, hint } = sayLineOf(text);
  const line = text.lines[index] as TextLine;
  return (
    <div class="stack">
      <p class="view-note">拿今天這一篇的一句，換成你自己的事，說出來。說一句就好，站不批改。</p>
      <section class="card stack say-card">
        <p class="ttext" lang={lang}>
          {line.text}
        </p>
        <p class="tzh">{line.zh}</p>
        {hint !== undefined && <p class="view-note">提示：{hint}</p>}
        <div class="row">
          <button type="button" class="btn" onClick={() => onSpeak(line.text)}>
            ▶ 聽這一句
          </button>
        </div>
      </section>
      <div class="row">
        <button type="button" class="btn pri wide" onClick={onDone}>
          說了
        </button>
      </div>
    </div>
  );
}
