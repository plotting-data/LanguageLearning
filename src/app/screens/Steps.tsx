import type { ComponentChildren } from 'preact';
import type { LangId } from '../../core/types';
import { backQuery, type Back } from '../back';
import { hashFor } from '../router';
import { stepWords } from '../services/steps';
import type { LangToday } from '../services/today';
import './steps.css';

// 今天的三步那幾列，和下面那一顆主要的按鈕。首頁今天那張卡、語言首頁最上面那張卡共用
// （docs/ARCHITECTURE.md 第 25 節）。字從 services/steps.ts 來；做到哪是從紀錄推導的，這裡不寫任何東西。
//
// 三步下面固定是兩格（PathFrame）：一行狀態字、一格按鈕。兩格的高度不變，換的只是裡面的東西，
// 所以內容晚一點才載入、或做到哪裡變了，這張卡都一樣高，下面的東西不會被推著走。

const STEP_NUMBER = ['①', '②', '③'] as const;

/**
 * 今天的路的兩個網址：第一步（複習一輪）、第二三步（今天這一篇）。
 * back：從哪裡開始的，做完、離開就回那裡（src/app/back.ts）。沒給是從首頁今天那張卡開始的，回首頁。
 */
export function pathHrefs(lang: LangId, back?: Back | undefined): { review: string; text: string } {
  const extra = backQuery(back);
  return { review: hashFor([lang, 'round'], { src: 'due', path: '1', ...extra }), text: hashFor([lang, 'today'], extra) };
}

export interface StepListProps {
  today: LangToday;
  /** 一列兩行（語言首頁）：多一行小字。沒給就是一列一行（首頁）。 */
  rich?: boolean | undefined;
  /** 實際到期幾題；比這一輪出的多時，第一步的小字會交代。 */
  dueTotal?: number | undefined;
}

/** 做完的那一列，前面的號碼換成勾：不只靠底色分。 */
export function StepList({ today, rich, dueTotal }: StepListProps) {
  const steps = today.path.steps;
  return (
    <ol class={`steps${steps.length === 1 ? ' one' : ''}${rich === true ? ' rich' : ''}`} aria-label="今天的步驟">
      {steps.map((step, i) => {
        const words = stepWords(step, today, rich === true ? { dueTotal } : { compact: true });
        return (
          <li key={step.id} class={`step${step.done ? ' done' : ''}`}>
            <span class="step-mark" aria-hidden="true">
              {step.done ? '✓' : STEP_NUMBER[i]}
            </span>
            <span class="step-text">
              <span class="step-label">{words.label}</span>
              {words.detail !== undefined && <span class="step-detail">{words.detail}</span>}
            </span>
            <span class="sr-only">{step.done ? '（做完了）' : '（還沒做）'}</span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * 三步下面固定的兩格。
 * - status：一行狀態字（「今天算數了。」），沒有就空著，位置照留。bad 是出了差錯時的一行（內容沒有載入）。
 * - children：那一格裡放的東西，一顆主要的按鈕，或做完之後一樣高的一塊（PathDone）。
 */
export function PathFrame({ status, bad, children }: { status?: string | undefined; bad?: boolean | undefined; children?: ComponentChildren }) {
  const shown = status !== undefined && status !== '';
  return (
    <>
      <p class={`path-status${bad === true ? ' bad' : ''}`} role={shown ? 'status' : undefined} aria-hidden={shown ? undefined : 'true'}>
        {shown ? status : '\u00a0'}
      </p>
      <div class="path-slot">{children}</div>
    </>
  );
}

/** 都做完了：放在按鈕那一格，和按鈕一樣高，不是按鈕。 */
export function PathDone() {
  return <p class="path-done">今天做完了。</p>;
}

/**
 * 三步下面的那一顆：按鈕的字跟著進度，「開始」→「接著聽今天這一篇」→「接著說一句」（或「接著去看一段」）。
 * 都做完就沒有按鈕，那一格換成「今天做完了」。每個畫面只有這一顆主要的。
 */
export function PathAction({ today, lang, back }: { today: LangToday; lang: LangId; back?: Back | undefined }) {
  const { path } = today;
  const href = pathHrefs(lang, back);
  // 新題要等那一篇聽讀過的語言（pack.json 的 review.afterText；英文）：沒有題可以複習是常態，第一天就是。
  // 第一步照規則直接算做完，但今天什麼都還沒做的時候不說「今天算數了」：做了聽讀才說。
  // 沒有開這一條的語言（德文、法文）照舊。
  const nothingYet = today.pack.meta.review?.afterText === true && !today.reviewedToday && today.text?.main?.done !== true;
  const counted = !path.allDone && path.counted && path.next !== 'review' && !nothingYet;
  return (
    <PathFrame status={counted ? '今天算數了。' : undefined}>
      {path.allDone && <PathDone />}
      {path.next === 'review' && (
        <a class="btn pri big" href={href.review}>
          開始
        </a>
      )}
      {path.next === 'text' && (
        <a class="btn pri big" href={href.text}>
          接著聽今天這一篇
        </a>
      )}
      {path.next === 'say' && (
        <a class="btn pri big" href={href.text}>
          接著說一句
        </a>
      )}
      {path.next === 'out' && (
        <a class="btn pri big" href={href.text}>
          接著去看一段
        </a>
      )}
    </PathFrame>
  );
}
