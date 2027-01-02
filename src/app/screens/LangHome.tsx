import type { TextItem } from '../../content/schema/shared';
import { toDay } from '../../core/day';
import type { LangId } from '../../core/types';
import { Meter } from '../../views/PlanProgress';
import { textCounts } from '../../views/planprogress.logic';
import { Resources } from '../../views/Resources';
import { useApp } from '../context';
import { useForeground, useLoad } from '../hooks';
import { hashFor } from '../router';
import { loadLangProgress } from '../services/progress';
import { queryFromScope } from '../services/round';
import { scopeRows, summarizeLang, type ScopeRow } from '../services/summary';
import { loadLangToday } from '../services/today';
import { PathAction, StepList } from './Steps';
import './langhome.css';

// 一個語言的首頁（docs/ARCHITECTURE.md 第 25 節）。由上到下：
// 1. 今天可以做的：這個語言今天的三步和一顆主要的按鈕。不看週表：不管今天排到誰、是不是彈性日，
//    這裡都是完整的三步，隨時可以開始。從這裡開始的，做完、離開回這一頁（網址帶 back=lang）。
//    今天的複習做過一輪、還有到期的題：下面多一顆次要的「再複習一輪」（每日的上限是建議，可以手動繼續）。
// 2. 計畫到哪裡：文章走到哪、題目穩了幾題；連到計畫頁。
// 3. 自己挑著練：文章、各個檢視、每個練習可以指定範圍練。平常收著。
// 4. 網路上的資源。
//
// 這一頁只讀：今天做到哪是從紀錄推導的（services/today.ts），數字是 services/progress.ts 算的。

/** 檢視的入口。語言包有對應的內容才列。 */
const VIEW_LINKS: readonly { type: string; path: string; label: string; note: string }[] = [
  { type: 'sentence', path: 'sentences', label: '句子庫', note: '我寫的、課本的句子' },
  { type: 'grammar', path: 'grammar', label: '文法卡', note: '規則、例句、去練' },
  { type: 'error', path: 'errors', label: '錯誤模式', note: '對話批改和練習各錯幾次' },
];

/**
 * 「自己挑著練」展開過的語言。展開之後挑一個範圍去練、練完回來，不用再點一次。
 * 只記在記憶體裡：重新載入就回到收著的樣子，不是使用者的資料，不存。
 */
const pickOpen = new Set<LangId>();

export function LangHome({ lang }: { lang: LangId }) {
  const { storage, content, clock } = useApp();
  const foreground = useForeground();
  const loaded = useLoad(
    async () => {
      const pack = await content.load(lang);
      const day = toDay(clock.now());
      // 文章載不到就當成沒有文章：三步只剩第一步、最下面少了每個單元配的影片，但這一頁照樣開得起來。
      const texts =
        pack.def.files.text !== undefined ? await content.loadItems(lang, 'text').then((items) => items as readonly TextItem[], () => []) : [];
      // 一律是完整的三步（flex: false）：每個語言的三步不看週表。
      const today = await loadLangToday({ storage, content }, lang, day, false, { pack, texts });
      return {
        pack,
        texts,
        today,
        summary: await summarizeLang(storage, pack, day),
        progress: await loadLangProgress(storage, today, day),
      };
    },
    // foreground：回到前景就重算，隔天打開不能還是昨天的三步。
    [storage, content, clock, lang, foreground],
    // meta：登入後在背景抓到新的不公開教材時，今天這一篇跟著重算。
    ['itemState', 'packState', 'rounds', 'meta'],
  );

  if (loaded.status === 'loading') {
    return (
      <div class="page">
        <p class="empty">載入中…</p>
      </div>
    );
  }
  if (loaded.status === 'error') {
    return (
      <div class="page">
        <header class="topbar">
          <a class="back" href={hashFor([])}>
            ‹ 首頁
          </a>
        </header>
        <p class="notice bad">{loaded.error.message}</p>
      </div>
    );
  }

  const { pack, texts, today, summary, progress } = loaded.value;
  // 每個單元配的影片照單元的順序列；沒有連結的不列。
  const videos = [...texts]
    .sort((a, b) => a.order - b.order)
    .flatMap((text) => (text.out?.url !== undefined ? [{ unit: text.title, title: text.out.title, url: text.out.url }] : []));
  // 沒有逐字註解的語言（英文）：讀的時候是點一行看中文和說明。
  const readNote =
    pack.def.lexicon === undefined
      ? '短文和對話。每行可以播，點一行看中文和說明；也可以重述，或在對話裡當其中一個人。'
      : '短文和對話。每行可以播，點字看註解；也可以重述，或在對話裡當其中一個人。';
  const views = VIEW_LINKS.filter((view) => pack.def.files[view.type] !== undefined);
  const counts = textCounts(progress.rows);
  const { stable, learning, unseen } = progress.review;

  return (
    <div class="page">
      <header class="topbar">
        <a class="back" href={hashFor([])}>
          ‹ 首頁
        </a>
        <h1 class="title">{pack.def.name}</h1>
        <a class="side" href={hashFor(['settings'])}>
          設定
        </a>
      </header>
      <main class="stack">
        <section class="card stack" aria-label="今天可以做的">
          <div class="row">
            <h2 class="card-title grow">今天可以做的</h2>
            <span class="pill due">到期 {summary.due}</span>
          </div>
          <StepList today={today} rich dueTotal={summary.due} />
          <PathAction today={today} lang={lang} back="lang" />
          {/* 一輪的上限是建議的量，不是門檻：做過一輪還有到期的，想繼續就從這裡再開一輪。 */}
          {today.reviewedToday && summary.due > 0 && (
            <a class="btn" href={hashFor([lang, 'round'], { src: 'due' })}>
              到期的還有 {summary.due} 題，再複習一輪
            </a>
          )}
        </section>

        <section class="card stack" aria-label="計畫到哪裡">
          <h2 class="card-title">計畫到哪裡</h2>
          {counts.total > 0 && (
            <Meter
              label="文章"
              total={`${counts.total} 篇`}
              done={counts.finished}
              doing={counts.started}
              sum={counts.total}
              note={`走完 ${counts.finished}・進行中 ${counts.started}・還沒開 ${counts.unopened}`}
            />
          )}
          <Meter
            label="題目"
            total={`${stable + learning + unseen} 題`}
            done={stable}
            doing={learning}
            sum={stable + learning + unseen}
            note={`穩了 ${stable}・正在記 ${learning}・還沒見過 ${unseen}`}
          />
          {/* 德文：核心集以外的新題從週計畫目前這一段來；在哪一段要到計畫頁最下面勾。 */}
          {summary.segmentTitle !== undefined && <p class="muted small">核心集之外的新題，從週計畫「{summary.segmentTitle}」這一段來。</p>}
          <a class="btn" href={hashFor([lang, 'plan'])}>
            看整個計畫
          </a>
        </section>

        <details
          class="pick"
          open={pickOpen.has(lang)}
          onToggle={(event) => {
            if (event.currentTarget.open) pickOpen.add(lang);
            else pickOpen.delete(lang);
          }}
        >
          <summary class="list-row">
            <span class="grow">自己挑著練</span>
            <span class="muted small">文章、各種練習</span>
          </summary>
          <div class="stack pick-body">
            {/* 不走三步、單獨開一輪今天的複習：想多做幾輪，或只想做複習的時候。 */}
            <section aria-label="今天的複習">
              <h2 class="section-title">今天的複習</h2>
              <div class="list">
                <a class="list-row" href={hashFor([lang, 'round'], { src: 'due' })}>
                  <span class="grow">複習一輪</span>
                  <span class="muted small">不走三步，只做複習</span>
                  <span class="chev" aria-hidden="true">
                    ›
                  </span>
                </a>
              </div>
            </section>
            {pack.def.files.text !== undefined && (
              <section aria-label="讀與聽">
                <h2 class="section-title">讀與聽</h2>
                <div class="list">
                  <a class="list-row" href={hashFor([lang, 'texts'])}>
                    <span class="grow">文章</span>
                    <span class="chev" aria-hidden="true">
                      ›
                    </span>
                  </a>
                </div>
                <p class="muted small pick-note">{readNote}</p>
              </section>
            )}

            {/* 沒有任何檢視的語言（法文沒有句子庫、文法卡）就不放這一塊。 */}
            {views.length > 0 && (
              <section aria-label="檢視">
                <h2 class="section-title">看</h2>
                <div class="list">
                  {views.map((view) => (
                    <a key={view.path} class="list-row" href={hashFor([lang, view.path])}>
                      <span class="grow">{view.label}</span>
                      <span class="muted small">{view.note}</span>
                      <span class="chev" aria-hidden="true">
                        ›
                      </span>
                    </a>
                  ))}
                </div>
              </section>
            )}

            {pack.def.drills.map((drill) => {
              const [all, ...scopes] = scopeRows(pack, drill, summary.states);
              // 一題都還沒有的練習不列（英文的「聽懂」在還沒有小句子的時候）：列出來點進去是空的。
              if (!all || all.total === 0) return null;
              return (
                <section key={drill.id} aria-label={drill.label}>
                  <h2 class="section-title">{drill.label}</h2>
                  <div class="list">
                    <ScopeLink lang={lang} row={all} />
                    {scopes.length > 0 && (
                      <details class="scopes">
                        <summary class="list-row">
                          <span class="grow">依範圍</span>
                          <span class="muted small">{scopes.length} 個</span>
                        </summary>
                        {scopes.map((row) => (
                          <ScopeLink key={row.label} lang={lang} row={row} />
                        ))}
                      </details>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </details>

        <Resources langName={pack.def.name} videos={videos} links={pack.meta.resources?.items ?? []} />
      </main>
    </div>
  );
}

/** 一個範圍：點了就用這個範圍開一輪。 */
function ScopeLink({ lang, row }: { lang: LangId; row: ScopeRow }) {
  return (
    <a class="list-row" href={hashFor([lang, 'round'], queryFromScope(row.scope))}>
      <span class="grow">{row.label}</span>
      {row.weak > 0 && <span class="pill weak">弱 {row.weak}</span>}
      <span class="muted small" aria-label={`練過 ${row.practiced} 題，共 ${row.total} 題`}>
        {row.practiced}／{row.total}
      </span>
      <span class="chev" aria-hidden="true">
        ›
      </span>
    </a>
  );
}
