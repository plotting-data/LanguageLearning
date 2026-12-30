import { toDay } from '../../core/day';
import { ROUND_SIZE } from '../../core/round';
import type { LangId } from '../../core/types';
import { useApp } from '../context';
import { useLoad } from '../hooks';
import { hashFor } from '../router';
import { queryFromScope } from '../services/round';
import { scopeRows, summarizeLang } from '../services/summary';

// 一個語言的首頁：今天的複習，以及每個練習可以指定範圍練。

export function LangHome({ lang }: { lang: LangId }) {
  const { storage, content, clock } = useApp();
  const loaded = useLoad(
    async () => {
      const pack = await content.load(lang);
      return { pack, summary: await summarizeLang(storage, pack, toDay(clock.now())) };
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

  const { pack, summary } = loaded.value;
  const fillNote =
    summary.segmentTitle !== undefined
      ? `到期不滿 ${ROUND_SIZE} 題時，會加進週計畫「${summary.segmentTitle}」這一段裡還沒練過的題目。`
      : '';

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
            到期的題目混合出，最多 {ROUND_SIZE} 題。{fillNote}
          </p>
          <a class="btn pri" href={hashFor([lang, 'round'], { src: 'due' })}>
            複習一輪
          </a>
        </section>

        {pack.def.drills.map((drill) => (
          <section key={drill.id} aria-label={drill.label}>
            <h2 class="section-title">{drill.label}</h2>
            <div class="list">
              {scopeRows(pack, drill, summary.states).map((row) => (
                <a key={row.label} class="list-row" href={hashFor([lang, 'round'], queryFromScope(row.scope))}>
                  <span class="grow">{row.label}</span>
                  {row.weak > 0 && <span class="pill weak">弱 {row.weak}</span>}
                  <span class="muted small" aria-label={`練過 ${row.practiced} 題，共 ${row.total} 題`}>
                    {row.practiced}／{row.total}
                  </span>
                  <span class="chev" aria-hidden="true">
                    ›
                  </span>
                </a>
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
