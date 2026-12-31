import type { TextItem } from '../content/schema/shared';
import type { CoverageLevel } from '../core/coverage';
import './views.css';

// 文章清單：分兩級。點進去讀或聽。
// 每一篇可以標可理解度（好讀、有一點新、偏難）和還不會的字有幾個。只是參考，不擋任何一篇。

export interface TextBadge {
  level: CoverageLevel;
  /** 還不會的字有幾個（不重複）。 */
  newWords: number;
}

export interface TextListProps {
  texts: readonly TextItem[];
  /** 一篇文章的網址。 */
  hrefFor(id: string): string;
  /** 每一篇的可理解度。鍵是文章的 id；沒給或還沒算好就不標。 */
  coverage?: ReadonlyMap<string, TextBadge> | undefined;
  /** 這週的對話：在清單上標出來。沒有就是空的。 */
  lead?: readonly string[] | undefined;
}

const LEVEL_TITLE: Record<number, string> = { 1: '第一級', 2: '第二級' };
const KIND_LABEL: Record<TextItem['kind'], string> = { dialogue: '對話', prose: '短文' };

export const COVERAGE_LABEL: Record<CoverageLevel, string> = { easy: '好讀', some: '有一點新', hard: '偏難' };
/** 標籤的樣式：好讀是綠的，有一點新是金的，偏難不上色（不當成警告）。 */
const COVERAGE_CLASS: Record<CoverageLevel, string> = { easy: 'pill known', some: 'pill due', hard: 'pill' };

export function textKindLabel(kind: TextItem['kind']): string {
  return KIND_LABEL[kind];
}

export function TextList({ texts, hrefFor, coverage, lead }: TextListProps) {
  const sorted = [...texts].sort((a, b) => a.order - b.order);
  const levels = [...new Set(sorted.map((t) => t.level))].sort((a, b) => a - b);

  if (sorted.length === 0) return <p class="empty">還沒有文章。</p>;

  return (
    <div class="stack">
      <p class="view-note">每篇都可以讀、聽、重述；對話可以「你來說」。點文章裡的字看註解。</p>
      {coverage !== undefined && (
        <p class="view-note">標示是照你已經會的字估的，只是參考。點過註解的字先算還不會；之後哪一天又讀到它而沒有點，才算會。</p>
      )}
      {levels.map((level) => {
        const list = sorted.filter((t) => t.level === level);
        return (
          <section key={level} aria-label={LEVEL_TITLE[level] ?? `第 ${level} 級`}>
            <div class="group-head">
              <h2>{LEVEL_TITLE[level] ?? `第 ${level} 級`}</h2>
              <span class="n">{list.length} 篇</span>
            </div>
            <div class="list">
              {list.map((text) => {
                const badge = coverage?.get(text.id);
                return (
                  <a key={text.id} class="list-row" href={hrefFor(text.id)}>
                    <span class="grow">
                      {text.title}
                      <span class="muted small text-meta">
                        {KIND_LABEL[text.kind]} · {text.lines.length} 行{badge !== undefined && badge.newWords > 0 ? ` · 新字 ${badge.newWords} 個` : ''}
                      </span>
                    </span>
                    {lead?.includes(text.id) === true && <span class="pill">這週</span>}
                    {badge !== undefined && <span class={COVERAGE_CLASS[badge.level]}>{COVERAGE_LABEL[badge.level]}</span>}
                    <span class="chev" aria-hidden="true">
                      ›
                    </span>
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
