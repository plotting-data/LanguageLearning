import type { ComponentChildren } from 'preact';
import type { LangId } from '../../core/types';
import type { Loadable } from '../hooks';
import { hashFor } from '../router';

// 檢視的畫面共用的外框：上面一條（返回、標題），下面是檢視本身。
// 檢視（src/views/）只拿資料和 callback；載入、網址、播音、存檔都在各自的畫面裡接。

export interface ViewShellProps {
  lang: LangId;
  title: string;
  /** 返回連結。沒給就回這個語言的首頁。 */
  back?: { href: string; label: string } | undefined;
  /** 這個語言的名稱。內容還沒載入時沒有。 */
  langName?: string | undefined;
  /** 這台裝置沒有這個語言的語音。 */
  noVoice?: boolean | undefined;
  children?: ComponentChildren;
}

export function ViewShell({ lang, title, back, langName, noVoice, children }: ViewShellProps) {
  return (
    <div class="page">
      <header class="topbar">
        <a class="back" href={back?.href ?? hashFor([lang])}>
          ‹ {back?.label ?? langName ?? '返回'}
        </a>
        <h1 class="title">{title}</h1>
      </header>
      <main class="stack">
        {noVoice === true && (
          <p class="notice">
            這台裝置沒有{langName ?? '這個語言的'}語音，所以沒有念出來。可以到系統設定下載語音。
          </p>
        )}
        {children}
      </main>
    </div>
  );
}

/** 載入中、載入失敗時的樣子。載入好了回 null，由畫面自己接著畫。 */
export function ViewPending({ lang, title, state }: { lang: LangId; title: string; state: Loadable<unknown> }) {
  if (state.status === 'ready') return null;
  return (
    <ViewShell lang={lang} title={title}>
      {state.status === 'loading' ? <p class="empty">載入中…</p> : <p class="notice bad">{state.error.message}</p>}
    </ViewShell>
  );
}
