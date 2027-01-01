import { useState } from 'preact/hooks';
import type { Phrase } from '../../content/schema/shared';
import type { Drill, DrillViewProps } from '../types';
import { listenLogic, type ListenOptions, type ListenPayload, type ListenResponse } from './listen.logic';
import '../drill.css';
import './listen.css';

// 先播音再作答的畫面（自評）：「▶ 聽」→ 想意思 →「看答案」→ 自己按「沒聽懂」或「聽懂了」。
//
// - 聲音由引擎播：按「▶ 聽」時在同一個點擊裡通知引擎（onListen）；
//   上一題按完之後，引擎也會自己接著播這一題（promptPlayed）。這裡不碰語音。
// - 還沒看答案之前，畫面上沒有這一句的字，也沒有中文。
// - 版面是固定的三塊，手機上連點兩下才不會做出沒打算做的事：
//     上面一塊固定高度（listen.css）：還沒看答案是一行提示，看了是答案；答案太長就在那一塊裡面捲。
//     第一排：還沒看答案是「聽」，看了是「沒聽懂／聽懂了」。
//     第二排：「看答案」，看了就沒有。
//   按完聽懂了沒，下一題的同一個位置是「再聽一次」，不是「看答案」：連點兩下最多再聽一次，不會把下一題翻開。
//   「聽」和「看答案」的位置也不變，只換哪一顆是主要的。
// - 按完聽懂了沒，引擎直接出下一題，所以這個畫面沒有回饋階段要顯示。

export interface ListenViewOptions extends ListenOptions {
  /** 這個語言的代碼（fr、ja…），標在那一句上，瀏覽器才知道怎麼斷字、選字型。 */
  lang: string;
  /** 語言首頁把這個練習依哪些條件分組列出（例如 sets：照類型）。沒寫就只列「全部」。 */
  browseBy?: readonly string[];
}

function makeView(lang: string, label: string) {
  return function ListenView({ q, phase, onAnswer, onReveal, onListen, promptPlayed }: DrillViewProps<ListenPayload, ListenResponse>) {
    const p = q.payload;
    // 自己按過「聽」的是哪一題、答案開在哪一題。換題就回到還沒聽、蓋著的。
    const [heardFor, setHeardFor] = useState<string>();
    const [revealedFor, setRevealedFor] = useState<string>();
    const heard = heardFor === q.qid || promptPlayed === true;
    const revealed = revealedFor === q.qid || phase === 'feedback';

    const listen = () => {
      // 沒念出去（這台裝置沒有語音）就不算聽過：提示和主要的按鈕不變。
      if (onListen?.() !== false) setHeardFor(q.qid);
    };
    const reveal = () => {
      if (revealed) return;
      setRevealedFor(q.qid);
      onReveal?.();
    };
    const rate = (ok: boolean) => {
      if (phase === 'ask') onAnswer({ ok });
    };

    return (
      <div class="drill listen">
        <p class="drill-kind">{label} · 先聽，想想是什麼意思</p>
        <div class="listen-stage">
          {!revealed ? (
            <p class="listen-wait">{heard ? '聽到了什麼？想好了再看答案。' : '按「聽」，先不看字。'}</p>
          ) : (
            <div class="drill-result plain" role="status">
              <p class="drill-answer listen-answer" lang={lang}>
                {p.text}
              </p>
              <p class="drill-extra listen-zh">{p.zh}</p>
              {p.spoken !== undefined && <p class="drill-note">口語：{p.spoken}</p>}
              {p.note !== undefined && <p class="drill-note">{p.note}</p>}
            </div>
          )}
        </div>
        {!revealed ? (
          <>
            <div class="row">
              <button type="button" class={heard ? 'btn wide' : 'btn pri wide'} onClick={listen}>
                {heard ? '▶ 再聽一次' : '▶ 聽'}
              </button>
            </div>
            <div class="row">
              <button type="button" class={heard ? 'btn pri wide' : 'btn wide'} onClick={reveal}>
                看答案
              </button>
            </div>
          </>
        ) : (
          phase === 'ask' && (
            <div class="row" role="group" aria-label="自己判斷">
              <button type="button" class="btn wide rate-bad" onClick={() => rate(false)}>
                ✗ 沒聽懂
              </button>
              <button type="button" class="btn wide rate-ok" onClick={() => rate(true)}>
                ✓ 聽懂了
              </button>
            </div>
          )
        )}
      </div>
    );
  };
}

/** 一個語言的「聽懂」練習。語言包給 id、名字和語言代碼，其他都共用。 */
export function listenDrill(options: ListenViewOptions): Drill<Phrase, ListenPayload, ListenResponse> {
  const drill: Drill<Phrase, ListenPayload, ListenResponse> = { ...listenLogic(options), render: makeView(options.lang, options.label) };
  if (options.browseBy !== undefined) drill.browseBy = options.browseBy;
  return drill;
}
