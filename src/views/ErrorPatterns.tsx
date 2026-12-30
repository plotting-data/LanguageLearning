import type { ErrorPattern } from '../content/schema/shared';
import './views.css';

// 錯誤模式：同一張表列出每個模式在對話批改錯幾次、在練習錯幾次。
// 歸不到模式的練習錯題依練習另外列。只統計、不出題；「去練」是連結。

/** 練習裡的一筆錯題。 */
export interface PracticeMistake {
  typed: string;
  expected: string;
  day: string;
}

export interface ErrorRow {
  pattern: ErrorPattern;
  /** 對話批改錯幾次。 */
  chat: number;
  /** 練習錯幾次。這個模式沒有比對規則就是 undefined（不是 0）。 */
  practice: number | undefined;
  /** 練習裡最近錯的幾筆。 */
  recent: readonly PracticeMistake[];
  /** 拿這個模式的範圍去練的網址。沒有比對規則就沒有。 */
  practiceHref?: string | undefined;
}

export interface UnmatchedRow {
  /** 練習的名稱。 */
  label: string;
  count: number;
  recent: readonly PracticeMistake[];
  href?: string | undefined;
}

export interface ErrorPatternsProps {
  /** 例子是哪個語言（de、es…）。 */
  lang: string;
  rows: readonly ErrorRow[];
  unmatched: readonly UnmatchedRow[];
  /** 相關文法卡的標題。 */
  grammarTitle(id: string): string | undefined;
  /** 去看那幾張文法卡的網址。 */
  grammarHref(ids: readonly string[]): string;
}

/** 依家族分組：家族照內容裡出現的順序，組裡次數多的在前。 */
export function groupErrorRows(rows: readonly ErrorRow[]): { family: string; rows: ErrorRow[] }[] {
  const groups = new Map<string, ErrorRow[]>();
  for (const row of [...rows].sort((a, b) => a.pattern.order - b.pattern.order)) {
    const list = groups.get(row.pattern.family);
    if (list) list.push(row);
    else groups.set(row.pattern.family, [row]);
  }
  const total = (row: ErrorRow) => row.chat + (row.practice ?? 0);
  return [...groups.entries()].map(([family, list]) => ({ family, rows: list.sort((a, b) => total(b) - total(a)) }));
}

function Mistakes({ list, lang }: { list: readonly PracticeMistake[]; lang: string }) {
  return (
    <>
      {list.map((m, i) => (
        <p key={i} class="fix">
          <span class="struck" lang={lang}>
            {m.typed.trim() === '' ? '（沒有作答）' : m.typed}
          </span>
          <span class="arrow">→</span>
          <span lang={lang}>{m.expected}</span>
          <span class="date">{m.day.slice(5)}</span>
        </p>
      ))}
    </>
  );
}

function PatternRow({ row, props }: { row: ErrorRow; props: ErrorPatternsProps }) {
  const p = row.pattern;
  const cards = (p.grammarIds ?? []).flatMap((id) => {
    const title = props.grammarTitle(id);
    return title === undefined ? [] : [{ id, title }];
  });
  return (
    <tr>
      <td>
        <details class="more" style="margin-top:0">
          <summary>
            <span class="err-label">{p.label}</span>
          </summary>
          <div class="more-body">
            <p>{p.rule}</p>
            {p.tip !== undefined && (
              <p class="drow">
                <span class="dlab">提醒</span>
                <span>{p.tip}</span>
              </p>
            )}
            <p class="view-note">對話批改</p>
            {p.examples.map((example, i) => (
              <p key={i} class="fix">
                <span class="struck" lang={props.lang}>
                  {example.wrong}
                </span>
                <span class="arrow">→</span>
                <span lang={props.lang}>{example.right}</span>
                <span class="date">{example.date.slice(5)}</span>
              </p>
            ))}
            {row.recent.length > 0 && (
              <>
                <p class="view-note">練習裡最近錯的</p>
                <Mistakes list={row.recent} lang={props.lang} />
              </>
            )}
            {cards.length > 0 && (
              <p>
                <a href={props.grammarHref(cards.map((c) => c.id))}>文法卡：{cards.map((c) => c.title).join('、')} ›</a>
              </p>
            )}
            {row.practiceHref !== undefined && (
              <p>
                <a href={row.practiceHref}>去練這一類 ›</a>
              </p>
            )}
          </div>
        </details>
      </td>
      <td class="num">{row.chat}</td>
      <td class={`num${row.practice === undefined ? ' none' : ''}`} aria-label={row.practice === undefined ? '沒有對應的練習' : undefined}>
        {row.practice ?? '—'}
      </td>
    </tr>
  );
}

export function ErrorPatterns(props: ErrorPatternsProps) {
  const groups = groupErrorRows(props.rows);
  const chatTotal = props.rows.reduce((n, row) => n + row.chat, 0);
  const practiceTotal = props.rows.reduce((n, row) => n + (row.practice ?? 0), 0);

  return (
    <div class="stack">
      <p class="view-note">
        錯一次很正常，同一類錯第二次才是要練的。「對話批改」是在對話裡被改過的次數；「練習」是這個站的練習裡，答錯的題落在這一類的次數（結算時改標成「會」的不算）。「—」是這一類沒有對應的練習。
      </p>
      {props.rows.length === 0 ? (
        <p class="empty">還沒有錯誤模式。</p>
      ) : (
        <table class="err-table">
          <thead>
            <tr>
              <th scope="col">模式</th>
              <th scope="col" class="num">
                對話批改
              </th>
              <th scope="col" class="num">
                練習
              </th>
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.family}>
              <tr class="family">
                <th colSpan={3} scope="rowgroup">
                  {group.family}
                </th>
              </tr>
              {group.rows.map((row) => (
                <PatternRow key={row.pattern.id} row={row} props={props} />
              ))}
            </tbody>
          ))}
          <tfoot>
            <tr>
              <th scope="row">合計</th>
              <td class="num">{chatTotal}</td>
              <td class="num">{practiceTotal}</td>
            </tr>
          </tfoot>
        </table>
      )}

      <section aria-label="歸不到模式的練習錯題">
        <div class="group-head">
          <h2>歸不到模式的練習錯題</h2>
        </div>
        {props.unmatched.length === 0 ? (
          <p class="view-note">目前沒有。</p>
        ) : (
          <ul class="list">
            {props.unmatched.map((row) => (
              <li key={row.label} class="entry">
                <div class="entry-top">
                  <div class="entry-main">
                    <p class="entry-title">
                      {row.label}　{row.count} 次
                    </p>
                  </div>
                  {row.href !== undefined && (
                    <a class="go" href={row.href}>
                      去練 ›
                    </a>
                  )}
                </div>
                <details class="more">
                  <summary>最近錯的</summary>
                  <div class="more-body">
                    <Mistakes list={row.recent} lang={props.lang} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
