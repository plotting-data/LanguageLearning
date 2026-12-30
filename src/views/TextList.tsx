import type { TextItem } from '../content/schema/shared';
import './views.css';

// 文章清單：分兩級。點進去讀或聽。

export interface TextListProps {
  texts: readonly TextItem[];
  /** 一篇文章的網址。 */
  hrefFor(id: string): string;
}

const LEVEL_TITLE: Record<number, string> = { 1: '第一級', 2: '第二級' };
const KIND_LABEL: Record<TextItem['kind'], string> = { dialogue: '對話', prose: '短文' };

export function textKindLabel(kind: TextItem['kind']): string {
  return KIND_LABEL[kind];
}

export function TextList({ texts, hrefFor }: TextListProps) {
  const sorted = [...texts].sort((a, b) => a.order - b.order);
  const levels = [...new Set(sorted.map((t) => t.level))].sort((a, b) => a - b);

  if (sorted.length === 0) return <p class="empty">還沒有文章。</p>;

  return (
    <div class="stack">
      <p class="view-note">每篇都可以讀、聽、重述；對話可以「你來說」。點文章裡的字看註解。</p>
      {levels.map((level) => {
        const list = sorted.filter((t) => t.level === level);
        return (
          <section key={level} aria-label={LEVEL_TITLE[level] ?? `第 ${level} 級`}>
            <div class="group-head">
              <h2>{LEVEL_TITLE[level] ?? `第 ${level} 級`}</h2>
              <span class="n">{list.length} 篇</span>
            </div>
            <div class="list">
              {list.map((text) => (
                <a key={text.id} class="list-row" href={hrefFor(text.id)}>
                  <span class="grow">{text.title}</span>
                  <span class="muted small">
                    {KIND_LABEL[text.kind]} · {text.lines.length} 行
                  </span>
                  <span class="chev" aria-hidden="true">
                    ›
                  </span>
                </a>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
