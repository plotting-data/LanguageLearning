import type { TextItem } from '../content/schema/shared';
import type { CoverageLevel } from '../core/coverage';
import { dayTitle, groupTexts } from './textlist.logic';
import './views.css';

// 文章清單：課堂的對話在最上面（最新的一組打開，舊的收成一行），其他的分兩級。點進去讀或聽。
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
  /** 哪幾篇是課堂的對話：自己一組，排在最上面。沒給就全部照難度分級。 */
  isClass?: ((id: string) => boolean) | undefined;
  /** 這週的對話是哪一篇：在清單上標出來，排在它那一組的第一個。沒有就不標。 */
  thisWeek?: string | undefined;
  /** 這個語言沒有逐字的註解（例如英文）：說明改成「點一行看它的中文和說明」。 */
  glossless?: boolean | undefined;
  /**
   * 類型的顯示名（pack.json 的 labels.sets）。有給、文章也標了類型（sets）的話，清單照類型分組，不照難度分級。
   * 沒給，或文章沒有標類型，照舊分兩級。
   */
  kinds?: Readonly<Record<string, string>> | undefined;
}

const CLASS_TITLE = '課堂的對話';

const LEVEL_TITLE: Record<number, string> = { 1: '第一級', 2: '第二級' };
const KIND_LABEL: Record<TextItem['kind'], string> = { dialogue: '對話', prose: '短文' };

export const COVERAGE_LABEL: Record<CoverageLevel, string> = { easy: '好讀', some: '有一點新', hard: '偏難' };
/** 標籤的樣式：好讀是綠的，有一點新是金的，偏難不上色（不當成警告）。 */
const COVERAGE_CLASS: Record<CoverageLevel, string> = { easy: 'pill known', some: 'pill due', hard: 'pill' };

export function textKindLabel(kind: TextItem['kind']): string {
  return KIND_LABEL[kind];
}

export function TextList({ texts, hrefFor, coverage, isClass, thisWeek, glossless, kinds }: TextListProps) {
  if (texts.length === 0) return <p class="empty">還沒有文章。</p>;

  const { classes, kinds: byKind = [], levels } = groupTexts(texts, isClass, thisWeek, kinds);
  const rows = (list: readonly TextItem[]) =>
    list.map((text) => <TextRow key={text.id} text={text} href={hrefFor(text.id)} badge={coverage?.get(text.id)} thisWeek={text.id === thisWeek} />);

  return (
    <div class="stack">
      <p class="view-note">
        {glossless === true ? '每篇都可以讀、聽、重述；對話可以「你來說」。點一行看它的中文和說明。' : '每篇都可以讀、聽、重述；對話可以「你來說」。點文章裡的字看註解。'}
      </p>
      {coverage !== undefined && (
        <p class="view-note">標示是照你已經會的字估的，只是參考。點過註解的字先算還不會；之後哪一天又讀到它而沒有點，才算會。</p>
      )}
      {classes.length > 0 && (
        <section aria-label={CLASS_TITLE}>
          <GroupHead title={CLASS_TITLE} count={classes.reduce((n, c) => n + c.texts.length, 0)} />
          <div class="list">
            {classes.map((c, i) => (
              <details key={c.day} class="scopes" open={i === 0}>
                <summary class="list-row">
                  <span class="grow">{dayTitle(c.day)}</span>
                  <span class="muted small">{c.texts.length} 篇</span>
                </summary>
                {rows(c.texts)}
              </details>
            ))}
          </div>
        </section>
      )}
      {byKind.map(({ kind, label, texts: list }) => (
        <section key={kind} aria-label={label}>
          <GroupHead title={label} count={list.length} />
          <div class="list">{rows(list)}</div>
        </section>
      ))}
      {levels.map(({ level, texts: list }) => {
        const title = LEVEL_TITLE[level] ?? `第 ${level} 級`;
        return (
          <section key={level} aria-label={title}>
            <GroupHead title={title} count={list.length} />
            <div class="list">{rows(list)}</div>
          </section>
        );
      })}
    </div>
  );
}

function GroupHead({ title, count }: { title: string; count: number }) {
  return (
    <div class="group-head">
      <h2>{title}</h2>
      <span class="n">{count} 篇</span>
    </div>
  );
}

/** 清單裡的一篇。 */
function TextRow({ text, href, badge, thisWeek }: { text: TextItem; href: string; badge: TextBadge | undefined; thisWeek: boolean }) {
  return (
    <a class="list-row" href={href}>
      <span class="grow">
        {text.title}
        <span class="muted small text-meta">
          {KIND_LABEL[text.kind]} · {text.lines.length} 行{badge !== undefined && badge.newWords > 0 ? ` · 新字 ${badge.newWords} 個` : ''}
        </span>
      </span>
      {thisWeek && <span class="pill">這週</span>}
      {badge !== undefined && <span class={COVERAGE_CLASS[badge.level]}>{COVERAGE_LABEL[badge.level]}</span>}
      <span class="chev" aria-hidden="true">
        ›
      </span>
    </a>
  );
}
