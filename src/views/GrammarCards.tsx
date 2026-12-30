import type { Link } from '../content/schema/link';
import type { Grammar } from '../content/schema/shared';
import './views.css';

// 文法卡：依家族篩選。規則一直看得到；展開看說明、例句、相關的錯誤模式。
// 只看、只聽；「去練」是連到練習的連結。

export interface GrammarCardsProps {
  /** 例句是哪個語言（de、es…）。 */
  lang: string;
  cards: readonly Grammar[];
  /** 目前篩選的家族。 */
  family?: string | undefined;
  /** 只看這幾張（從週計畫連過來時）。 */
  ids?: readonly string[] | undefined;
  /** 換家族的網址；undefined 是全部。 */
  familyHref(family: string | undefined): string;
  /** 卡上的連結要去哪：去練是回合，去看是別的檢視。連不到就回 undefined。 */
  linkHref(link: Link): string | undefined;
  /** 相關的錯誤模式：名稱和對話批改的次數。 */
  errorOf(id: string): { label: string; count: number } | undefined;
  /** 念出例句。要在點擊的同步呼叫裡叫。 */
  onSpeak(text: string): void;
}

/** 家族和各有幾張，照內容裡出現的順序。 */
export function grammarFamilies(cards: readonly Grammar[]): { family: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const card of [...cards].sort((a, b) => a.order - b.order)) counts.set(card.family, (counts.get(card.family) ?? 0) + 1);
  return [...counts.entries()].map(([family, count]) => ({ family, count }));
}

/** 要顯示哪幾張：指定的 ids 優先，其次是家族。 */
export function filterGrammar(cards: readonly Grammar[], family?: string, ids?: readonly string[]): Grammar[] {
  const sorted = [...cards].sort((a, b) => a.order - b.order);
  if (ids && ids.length > 0) return sorted.filter((card) => ids.includes(card.id));
  if (family !== undefined) return sorted.filter((card) => card.family === family);
  return sorted;
}

function GrammarEntry({ card, props }: { card: Grammar; props: GrammarCardsProps }) {
  const errors = (card.errorIds ?? []).flatMap((id) => props.errorOf(id) ?? []);
  const href = card.link ? props.linkHref(card.link) : undefined;
  const hasMore = card.body !== undefined || card.examples.length > 0 || errors.length > 0;
  return (
    <li class="entry">
      <div class="entry-top">
        <div class="entry-main">
          <h3 class="entry-title">{card.title}</h3>
          <p class="entry-rule">{card.rule}</p>
          <p class="tags">
            {card.level !== undefined && <span class="tag">{card.level}</span>}
            {card.lesson !== undefined && <span class="tag">{card.lesson}</span>}
            {errors.length > 0 && <span class="tag err">錯過 {errors.reduce((n, e) => n + e.count, 0)} 次</span>}
          </p>
        </div>
        {href !== undefined && card.link !== undefined && (
          <a class="go" href={href}>
            {'drill' in card.link ? '去練 ›' : '去看 ›'}
          </a>
        )}
      </div>
      {hasMore && (
        <details class="more">
          <summary>說明與例句</summary>
          <div class="more-body">
            {card.body !== undefined && <p class="pre">{card.body}</p>}
            {card.examples.map((example) => (
              <div key={example.text} class="example">
                <div class="entry-main">
                  <p class="entry-de" lang={props.lang}>
                    {example.text}
                  </p>
                  <p class="entry-zh">{example.zh}</p>
                </div>
                <button type="button" class="say small" aria-label={`念：${example.text}`} onClick={() => props.onSpeak(example.text)}>
                  🔊
                </button>
              </div>
            ))}
            {errors.length > 0 && (
              <p class="drow">
                <span class="dlab">錯過</span>
                <span class="tags" style="margin-top:0">
                  {errors.map((e) => (
                    <span key={e.label} class="tag err">
                      {e.label} ×{e.count}
                    </span>
                  ))}
                </span>
              </p>
            )}
          </div>
        </details>
      )}
    </li>
  );
}

export function GrammarCards(props: GrammarCardsProps) {
  const families = grammarFamilies(props.cards);
  const picked = props.ids !== undefined && props.ids.length > 0;
  const shown = filterGrammar(props.cards, props.family, props.ids);
  // 顯示時照家族分組，組的順序和篩選鈕一樣。
  const groups = families.map(({ family }) => ({ family, cards: shown.filter((card) => card.family === family) })).filter((group) => group.cards.length > 0);

  return (
    <div class="stack">
      {picked ? (
        <p class="notice">
          只顯示指定的 {shown.length} 張。<a href={props.familyHref(undefined)}>看全部</a>
        </p>
      ) : (
        <nav class="chips" aria-label="家族">
          <a class="chip-link" href={props.familyHref(undefined)} aria-current={props.family === undefined ? 'true' : undefined}>
            全部 <span class="n">{props.cards.length}</span>
          </a>
          {families.map(({ family, count }) => (
            <a key={family} class="chip-link" href={props.familyHref(family)} aria-current={props.family === family ? 'true' : undefined}>
              {family} <span class="n">{count}</span>
            </a>
          ))}
        </nav>
      )}
      {groups.length === 0 && <p class="empty">沒有符合的文法卡。</p>}
      {groups.map((group) => (
        <section key={group.family} aria-label={group.family}>
          <div class="group-head">
            <h2>{group.family}</h2>
            <span class="n">{group.cards.length} 張</span>
          </div>
          <ul class="list">
            {group.cards.map((card) => (
              <GrammarEntry key={card.id} card={card} props={props} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
