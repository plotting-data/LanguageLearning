import { useState } from 'preact/hooks';
import type { Sentence } from '../content/schema/shared';
import { countBySource, groupSentences, type SentenceGroup, type SourceFilter } from './sentences.logic';
import './views.css';

// 句子庫：我寫的（修正後的句子，展開看原本怎麼寫、為什麼改）和課本的句子。
// 只看、只聽；不出題、不寫作答紀錄。「去練」是連到句子練習的連結。

export interface SentenceLibraryProps {
  /** 句子是哪個語言（de、es…），標在句子上，字型和報讀才會對。 */
  lang: string;
  sentences: readonly Sentence[];
  /** 目前的來源篩選。 */
  source: SourceFilter;
  /** 換篩選的網址。 */
  sourceHref(source: SourceFilter): string;
  /** 來源的顯示名：我寫的、課本。 */
  sourceLabel(source: string): string;
  /** 文法標籤的顯示名。 */
  tagLabel(tag: string): string;
  /** 錯誤模式的名稱。 */
  errorLabel(id: string): string | undefined;
  /** 拿這一組句子去練的網址。 */
  practiceHref(where: { source: string; lesson?: string }): string;
  /** 念出這一句。要在點擊的同步呼叫裡叫。 */
  onSpeak(text: string): void;
}

const FILTER_LABEL: Record<SourceFilter, string> = { all: '全部', own: '我寫的', textbook: '課本' };

function SentenceEntry({ s, props }: { s: Sentence; props: SentenceLibraryProps }) {
  const errors = (s.errorIds ?? []).flatMap((id) => props.errorLabel(id) ?? []);
  const hasMore = s.original !== undefined || s.why !== undefined || s.note !== undefined || s.written !== undefined;
  return (
    <li class="entry">
      <div class="entry-top">
        <div class="entry-main">
          <p class="entry-de" lang={props.lang}>
            {s.text}
          </p>
          <p class="entry-zh">{s.zh}</p>
          {(s.tags.length > 0 || errors.length > 0 || s.original !== undefined) && (
            <p class="tags">
              {s.original !== undefined && <span class="tag own">有修正</span>}
              {errors.map((label) => (
                <span key={label} class="tag err">
                  {label}
                </span>
              ))}
              {s.tags.map((tag) => (
                <span key={tag} class="tag">
                  {props.tagLabel(tag)}
                </span>
              ))}
            </p>
          )}
        </div>
        <button type="button" class="say" aria-label={`念：${s.text}`} onClick={() => props.onSpeak(s.text)}>
          🔊
        </button>
      </div>
      {hasMore && (
        <details class="more">
          <summary>{s.original !== undefined ? '原句與說明' : '說明'}</summary>
          <div class="more-body">
            {s.original !== undefined && (
              <p class="drow">
                <span class="dlab">原本寫</span>
                <span class="struck" lang={props.lang}>
                  {s.original}
                </span>
              </p>
            )}
            {s.why !== undefined && (
              <p class="drow">
                <span class="dlab">為什麼改</span>
                <span>{s.why}</span>
              </p>
            )}
            {s.note !== undefined && (
              <p class="drow">
                <span class="dlab">備註</span>
                <span>{s.note}</span>
              </p>
            )}
            {s.written !== undefined && (
              <p class="drow">
                <span class="dlab">寫於</span>
                <span>{s.written}</span>
              </p>
            )}
          </div>
        </details>
      )}
    </li>
  );
}

function groupTitle(group: SentenceGroup, props: SentenceLibraryProps): string {
  const source = props.sourceLabel(group.source);
  return group.lesson !== undefined ? `${source} ${group.lesson}` : source;
}

export function SentenceLibrary(props: SentenceLibraryProps) {
  const [query, setQuery] = useState('');
  const counts = countBySource(props.sentences);
  const groups = groupSentences(props.sentences, props.source, query);

  return (
    <div class="stack">
      <nav class="chips" aria-label="來源">
        {(Object.keys(FILTER_LABEL) as SourceFilter[]).map((filter) => (
          <a key={filter} class="chip-link" href={props.sourceHref(filter)} aria-current={props.source === filter ? 'true' : undefined}>
            {FILTER_LABEL[filter]} <span class="n">{counts[filter]}</span>
          </a>
        ))}
      </nav>
      <input
        class="field"
        type="search"
        placeholder="搜尋句子（德文或中文）"
        aria-label="搜尋句子"
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        value={query}
        onInput={(event) => setQuery(event.currentTarget.value)}
      />
      {groups.length === 0 && <p class="empty">沒有符合的句子。</p>}
      {groups.map((group) => (
        <section key={group.key} aria-label={groupTitle(group, props)}>
          <div class="group-head">
            <h2>{groupTitle(group, props)}</h2>
            <span class="n">{group.items.length} 句</span>
            <a href={props.practiceHref(group.lesson !== undefined ? { source: group.source, lesson: group.lesson } : { source: group.source })}>去練 ›</a>
          </div>
          <ul class="list">
            {group.items.map((s) => (
              <SentenceEntry key={s.id} s={s} props={props} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
