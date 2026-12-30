import { toDay } from '../../core/day';
import type { LangId } from '../../core/types';
import { AVAILABLE_LANGS } from '../../packs/registry';
import { useApp } from '../context';
import { useLoad } from '../hooks';
import { hashFor } from '../router';
import { ROUND_SIZE } from '../../core/round';
import { summarizeLang } from '../services/summary';

// 首頁。1A 只有語言卡片和到期數；
// 週表、今天建議哪個語言、幾天沒碰、可理解度在 1C。

function LangCard({ lang, name }: { lang: LangId; name: string }) {
  const { storage, content, clock } = useApp();
  const summary = useLoad(
    async () => summarizeLang(storage, await content.load(lang), toDay(clock.now())),
    [storage, content, clock, lang],
    ['itemState', 'packState'],
  );

  return (
    <section class="card stack" aria-label={name}>
      <div class="row">
        <h2 class="card-title grow">{name}</h2>
        {summary.status === 'ready' && <span class="pill due">到期 {summary.value.due}</span>}
      </div>
      {summary.status === 'error' && <p class="notice bad">{summary.error.message}</p>}
      <p class="muted small">複習一輪：到期的題目混合出，最多 {ROUND_SIZE} 題。</p>
      <div class="row">
        <a class="btn pri wide" href={hashFor([lang, 'round'], { src: 'due' })}>
          開始
        </a>
        <a class="btn" href={hashFor([lang])}>
          {name}首頁
        </a>
      </div>
    </section>
  );
}

export function Home() {
  return (
    <div class="page">
      <header class="topbar">
        <h1 class="title">語言練習</h1>
        <a class="side" href={hashFor(['settings'])}>
          設定
        </a>
      </header>
      <main class="stack">
        {AVAILABLE_LANGS.map((l) => (
          <LangCard key={l.id} lang={l.id} name={l.name} />
        ))}
      </main>
    </div>
  );
}
