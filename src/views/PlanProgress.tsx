import { groupRows, rowNote, shares, textCounts, visitName, type PlanReview, type PlanTextRow } from './planprogress.logic';
import './views.css';

// 計畫做到哪：文章照走的順序、每一篇三次做了幾次；複習哪一天到期幾題、穩了幾題
// （docs/ARCHITECTURE.md 25.5）。
//
// 只顯示事實。不預估哪一天學完、不和別的日子比、沒有分數，後面的文章也不鎖：每一列都點得開。
// 檢視只拿算好的資料和連結的網址；怎麼分組、每一列寫什麼字在 planprogress.logic.ts。

export interface MeterProps {
  label: string;
  /** 右邊寫的總數，例如「20 篇」。 */
  total: string;
  /** 比例條的第一段（走完的、穩了的）和第二段（進行中的、正在記的）各多少。 */
  done: number;
  doing: number;
  /** 整條是多少。 */
  sum: number;
  /** 比例條下面那一行字：數字都在這裡，比例條只是幫忙看的。 */
  note: string;
}

/** 一條比例條加一行字。語言首頁的「計畫到哪裡」也用這一個。 */
export function Meter({ label, total, done, doing, sum, note }: MeterProps) {
  const [a = 0, b = 0] = shares([done, doing], sum);
  return (
    <div class="meter">
      <div class="meter-head">
        <span class="grow">{label}</span>
        <span class="muted small">{total}</span>
      </div>
      <div class="meter-bar" aria-hidden="true">
        <span class="meter-done" style={{ width: `${a}%` }} />
        <span class="meter-doing" style={{ width: `${b}%` }} />
      </div>
      <p class="muted small meter-note">{note}</p>
    </div>
  );
}

export interface PlanProgressProps {
  /** 文章照走的順序。這個語言沒有文章就是空的，那一塊不出現。 */
  texts: readonly PlanTextRow[];
  /** 聽讀要不要開口：第三次叫重述還是重聽。 */
  produce: boolean;
  /** 一篇文章的網址。 */
  hrefFor(id: string): string;
  review: PlanReview;
  /** 複習那一塊下面的說明，一句一段：一輪怎麼出、新題從哪裡來。由畫面照語言包組好。 */
  reviewNotes: readonly string[];
}

function TextRow({ row, produce, href }: { row: PlanTextRow; produce: boolean; href: string }) {
  return (
    <a class="list-row plan-text" href={href}>
      <span class="dots" role="img" aria-label={`三次做了 ${row.visits} 次`}>
        {[0, 1, 2].map((i) => (
          <i key={i} class={i < row.visits ? 'on' : ''} />
        ))}
      </span>
      <span class="grow">
        {row.title}
        <span class="muted small text-meta">{rowNote(row, produce)}</span>
      </span>
      {/* 今天已經做了的那一篇不再掛標記：那一行字已經寫「今天做了」。 */}
      {row.mark === 'now' && !row.doneToday && <span class="pill known">現在</span>}
      {row.mark === 'before' && !row.doneToday && <span class="pill due">今天先做</span>}
      {row.mark === 'next' && <span class="pill">下一篇</span>}
      <span class="chev" aria-hidden="true">
        ›
      </span>
    </a>
  );
}

export function PlanProgress({ texts, produce, hrefFor, review, reviewNotes }: PlanProgressProps) {
  const groups = groupRows(texts);
  const counts = textCounts(texts);
  const rows = (list: readonly PlanTextRow[]) => list.map((row) => <TextRow key={row.id} row={row} produce={produce} href={hrefFor(row.id)} />);
  const practiced = review.stable + review.learning;

  return (
    <div class="stack plan-progress">
      <p class="view-note">
        文章照順序一篇一篇來，每一篇在不同的日子做三次：聽讀、只聽、{visitName('retell', produce)}。練過的題目會排進複習，隔幾天再考一次。
      </p>

      {texts.length > 0 && (
        <section aria-label="文章">
          <div class="group-head">
            <h2>文章</h2>
            <span class="n">
              走完 {counts.finished}／{counts.total} 篇
            </span>
          </div>
          <div class="list">
            {groups.finished.length > 0 && (
              <details class="scopes">
                <summary class="list-row">
                  <span class="grow">走完的</span>
                  <span class="muted small">{groups.finished.length} 篇</span>
                </summary>
                {rows(groups.finished)}
              </details>
            )}
            {rows(groups.current)}
            {rows(groups.upcoming)}
            {groups.later.length > 0 && (
              <details class="scopes">
                <summary class="list-row">
                  <span class="grow">還有</span>
                  <span class="muted small">{groups.later.length} 篇</span>
                </summary>
                {rows(groups.later)}
              </details>
            )}
          </div>
        </section>
      )}

      <section aria-label="複習">
        <div class="group-head">
          <h2>複習</h2>
          <span class="n">練過 {practiced} 題</span>
        </div>
        <div class="list">
          <div class="list-row">
            <span class="grow">
              今天到期
              {review.byDrill.length > 0 && (
                <span class="muted small text-meta">{review.byDrill.map((d) => `${d.label} ${d.n}`).join('、')}</span>
              )}
            </span>
            <span class={`pill${review.today > 0 ? ' due' : ''}`}>{review.today} 題</span>
          </div>
          <div class="list-row">
            <span class="grow">明天</span>
            <span class="muted small">{review.tomorrow} 題</span>
          </div>
          <div class="list-row">
            <span class="grow">接下來一週</span>
            <span class="muted small">{review.week} 題</span>
          </div>
          <div class="list-row plan-meter">
            <Meter
              label="題目"
              total={`${practiced + review.unseen} 題`}
              done={review.stable}
              doing={review.learning}
              sum={practiced + review.unseen}
              note={`穩了 ${review.stable}・正在記 ${review.learning}・還沒見過 ${review.unseen}`}
            />
          </div>
        </div>
        {reviewNotes.map((note) => (
          <p key={note} class="view-note plan-note">
            {note}
          </p>
        ))}
      </section>
    </div>
  );
}
