import type { TextItem } from '../../content/schema/shared';
import { toDay } from '../../core/day';
import { pathPlan } from '../../core/path';
import type { LangId } from '../../core/types';
import { Resources } from '../../views/Resources';
import { useApp } from '../context';
import { useLoad } from '../hooks';
import { hashFor } from '../router';
import { queryFromScope, roundLimits } from '../services/round';
import { scopeRows, summarizeLang, type ScopeRow } from '../services/summary';

// 一個語言的首頁：今天的複習、讀與聽、各個檢視的入口，以及每個練習可以指定範圍練。
// 完整的首頁（今天建議、週表）在 1C。

/** 檢視的入口。語言包有對應的內容才列。 */
const VIEW_LINKS: readonly { type: string; path: string; label: string; note: string }[] = [
  { type: 'sentence', path: 'sentences', label: '句子庫', note: '我寫的、課本的句子' },
  { type: 'grammar', path: 'grammar', label: '文法卡', note: '規則、例句、去練' },
  { type: 'error', path: 'errors', label: '錯誤模式', note: '對話批改和練習各錯幾次' },
];

export function LangHome({ lang }: { lang: LangId }) {
  const { storage, content, clock } = useApp();
  const loaded = useLoad(
    async () => {
      const pack = await content.load(lang);
      // 文章是為了最下面「網路上的資源」裡每個單元配的影片：第三步是「去看一段」的語言（法文）有配；
      // 第三步是說一句的語言，pack.json 有寫 out（站外連結可以連到哪些主機）的也可能有配（英文之後的單元）。
      // 兩個都不是的（德文）不用為這個多載一個檔。
      // 載不到就當成沒有影片：這一頁主要是「複習一輪」和各個入口，不能因為最下面那一區整頁開不起來。
      const withVideos = pack.def.files.text !== undefined && (pathPlan(pack.def.mainMode).third === 'out' || pack.meta.out !== undefined);
      const texts = withVideos ? await content.loadItems(lang, 'text').then((items) => items as readonly TextItem[], () => []) : [];
      return { pack, texts, summary: await summarizeLang(storage, pack, toDay(clock.now())) };
    },
    [storage, content, clock, lang],
    ['itemState', 'packState'],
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

  const { pack, texts, summary } = loaded.value;
  // 每個單元配的影片照單元的順序列；沒有連結的不列。
  const videos = [...texts]
    .sort((a, b) => a.order - b.order)
    .flatMap((text) => (text.out?.url !== undefined ? [{ unit: text.title, title: text.out.title, url: text.out.url }] : []));
  // 一輪幾題、幾題新的，看語言包（德文是 10 和 3）。
  // 新題：核心集裡還沒練過的先進來，再來才是週計畫目前這一段的。
  const limits = roundLimits(pack);
  const fillNote =
    summary.segmentTitle !== undefined
      ? `新題一輪最多 ${limits.newPerRound} 題，核心集之外的從週計畫「${summary.segmentTitle}」這一段來。`
      : `新題一輪最多 ${limits.newPerRound} 題。`;
  // 新題要等它出自的那一篇聽讀過的語言（pack.json 的 review.afterText；英文）：寫明，不然會以為少了題目。
  const afterTextNote = pack.meta.review?.afterText === true ? '一篇聽讀過之後，隔天起那一篇的新題才會進來。' : '';
  // 沒有逐字註解的語言（英文）：讀的時候是點一行看中文和說明。
  const readNote =
    pack.def.lexicon === undefined
      ? '短文和對話。每行可以播，點一行看中文和說明；也可以重述，或在對話裡當其中一個人。'
      : '短文和對話。每行可以播，點字看註解；也可以重述，或在對話裡當其中一個人。';
  const views = VIEW_LINKS.filter((view) => pack.def.files[view.type] !== undefined);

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
        <section class="card stack" aria-label="今天的複習">
          <div class="row">
            <h2 class="card-title grow">今天的複習</h2>
            <span class="pill due">到期 {summary.due}</span>
          </div>
          <p class="muted small">
            到期的題目混合出，最多 {limits.size} 題，核心集的先出。{fillNote}
            {afterTextNote}
          </p>
          <a class="btn pri" href={hashFor([lang, 'round'], { src: 'due' })}>
            複習一輪
          </a>
        </section>

        {pack.def.files.text !== undefined && (
          <section class="card stack" aria-label="讀與聽">
            <h2 class="card-title">讀與聽</h2>
            <p class="muted small">{readNote}</p>
            <a class="btn" href={hashFor([lang, 'texts'])}>
              文章
            </a>
          </section>
        )}

        {/* 沒有任何檢視的語言（法文沒有句子庫、文法卡、週計畫）就不放這一塊。 */}
        {(views.length > 0 || pack.plan) && (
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
            {pack.plan && (
              <a class="list-row" href={hashFor([lang, 'plan'])}>
                <span class="grow">週計畫</span>
                {summary.segmentTitle !== undefined && <span class="muted small">目前：{summary.segmentTitle}</span>}
                <span class="chev" aria-hidden="true">
                  ›
                </span>
              </a>
            )}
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
