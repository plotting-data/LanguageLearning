import type { Link } from '../content/schema/link';
import type { Plan, PlanSegment, PlanTask } from '../content/schema/shared';
import { currentSegmentIndex, segmentPassed, type PlanDone } from '../core/plan';
import './views.css';

// 週計畫：分段的打勾清單。進度制，不看日曆：一段的驗收勾了才進下一段。
// 這裡不顯示日期，也不顯示還有幾項沒勾這類計數。
// 驗收文字裡寫的條件（例如「2 秒內答」）原樣顯示，由使用者自己判斷後打勾；站不計時。

export interface PlanChecklistProps {
  plan: Plan;
  /** 勾選紀錄：taskId → 勾的那天。 */
  done: PlanDone;
  /** 每日加練今天做過了沒，和 plan.daily 同一個順序。 */
  dailyDone: readonly boolean[];
  /** 任務種類的顯示名：動詞、名詞、驗收… */
  kindLabel(kind: string): string;
  /** 任務的連結要去哪：去練是回合，去看是別的檢視。連不到就回 undefined。 */
  linkHref(link: Link): string | undefined;
  /** 勾或取消勾一項。 */
  onToggle(taskId: string, checked: boolean): void;
}

type SegmentState = 'passed' | 'now' | 'later';

function TaskRow({ task, state, props }: { task: PlanTask; state: SegmentState; props: PlanChecklistProps }) {
  const checked = props.done[task.id] !== undefined;
  const href = task.link ? props.linkHref(task.link) : undefined;
  const inputId = `task-${task.id}`;
  const kind = props.kindLabel(task.kind);
  // 文字本身就以種類開頭（「驗收:…」「名詞:…」）的，不再多標一次。
  const showKind = !task.label.startsWith(kind);
  return (
    <div class={`task${checked ? ' done' : ''}${task.kind === 'check' ? ' check' : ''}`}>
      <input
        id={inputId}
        type="checkbox"
        checked={checked}
        // 之後的段只能看，還不能勾。
        disabled={state === 'later'}
        onChange={(event) => props.onToggle(task.id, event.currentTarget.checked)}
      />
      <label for={inputId}>
        {showKind && <span class="tag">{kind}</span>}
        {showKind && ' '}
        {task.label}
        {task.note !== undefined && <span class="task-note">{task.note}</span>}
      </label>
      {href !== undefined && task.link !== undefined && (
        <a class="go" href={href}>
          {'drill' in task.link ? '去練 ›' : '去看 ›'}
        </a>
      )}
    </div>
  );
}

function Segment({ segment, index, state, props }: { segment: PlanSegment; index: number; state: SegmentState; props: PlanChecklistProps }) {
  return (
    <details class={`segment${state === 'now' ? ' now' : ''}`} open={state === 'now'}>
      <summary>
        <span class="segment-n">第 {index + 1} 段</span>
        <span class="segment-title">{segment.title}</span>
        {state === 'now' && <span class="pill due">目前</span>}
        {state === 'passed' && <span class="pill known">驗收過了</span>}
      </summary>
      {segment.note !== undefined && <p class="segment-note">{segment.note}</p>}
      {segment.tasks.map((task) => (
        <TaskRow key={task.id} task={task} state={state} props={props} />
      ))}
    </details>
  );
}

export function PlanChecklist(props: PlanChecklistProps) {
  const { plan, done } = props;
  const current = currentSegmentIndex(plan, done);
  const allPassed = plan.segments.every((segment) => segmentPassed(segment, done));

  return (
    <div class="stack">
      {plan.daily.length > 0 && (
        <section aria-label="每日加練">
          <div class="group-head">
            <h2>每日加練</h2>
          </div>
          <ul class="list">
            {plan.daily.map((daily, i) => {
              const href = props.linkHref(daily.link);
              return (
                <li key={daily.label} class="entry">
                  <div class="entry-top">
                    <div class="entry-main">
                      <p class="entry-title">{daily.label}</p>
                      {daily.note !== undefined && <p class="entry-zh">{daily.note}</p>}
                    </div>
                    {props.dailyDone[i] === true && <span class="pill known">今天做過 ✓</span>}
                    {href !== undefined && (
                      <a class="go" href={href}>
                        去練 ›
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section class="stack" aria-label="週計畫">
        <div class="group-head">
          <h2>週計畫</h2>
          <span class="n">照進度走，不看日期</span>
        </div>
        {allPassed && <p class="notice good">每一段的驗收都勾了。</p>}
        {plan.segments.map((segment, index) => {
          const state: SegmentState = allPassed || index < current ? 'passed' : index === current ? 'now' : 'later';
          return <Segment key={segment.id} segment={segment} index={index} state={state} props={props} />;
        })}
      </section>

      {plan.notes !== undefined && <p class="view-note pre">{plan.notes}</p>}
    </div>
  );
}
