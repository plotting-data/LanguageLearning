import { useState } from 'preact/hooks';
import type { Chunk } from '../../content/schema/shared';
import type { Drill, DrillViewProps } from '../types';
import { chunkLogic, type ChunkOptions, type ChunkPayload, type ChunkResponse } from './chunk.logic';
import '../drill.css';
import './chunk.css';

// 說出口的畫面（自評）：看情境（有的題先聽對方講一句）→ 說出口 →「看答案」→ 自己按「還沒」或「說出來了」。
//
// - 聲音由引擎播。對方先說的那一句：按「▶ 聽」時在同一個點擊裡通知引擎（onListen）；
//   上一題按完之後，引擎也會自己接著播這一題（promptPlayed）。示範在按「看答案」時由引擎念（onReveal）。這裡不碰語音。
// - 還沒看答案之前，畫面上只有情境；對方那一句是用聽的，看了答案才看得到字。
// - 自評只問示範裡加粗的那一塊說出來了沒：整句不用一模一樣。評得太鬆，這個說法會太早離開複習。
// - 版面是固定的三塊，和「聽懂」同一個做法，手機上連點兩下才不會做出沒打算做的事：
//     上面一塊的高度不看內容，只看螢幕（chunk.css）：還沒看答案是情境，看了是示範；太長就在那一塊裡面捲。
//     第一排：還沒看答案是「聽」（只看情境的題是空的），看了是「還沒／說出來了」。
//     第二排：還沒看答案是「看答案」，看了是一行字（只看粗體的那一塊）。
//   所以按完「說出來了」，下一題同一個位置是「再聽一次」或空的，不是「看答案」；
//   在「看答案」上連點兩下，第二下落在那一行字上，不會落在評分的按鈕上。
// - 按完之後引擎直接出下一題，所以這個畫面沒有回饋階段要顯示。

export interface ChunkViewOptions extends ChunkOptions {
  /** 這個語言的代碼（en、ja…），標在那一句上，瀏覽器才知道怎麼斷字、選字型。 */
  lang: string;
  /** 語言首頁把這個練習依哪些條件分組列出（例如 sets：照類型）。 */
  browseBy?: readonly string[];
}

function makeView(lang: string, label: string) {
  return function ChunkView({ q, phase, onAnswer, onReveal, onListen, promptPlayed }: DrillViewProps<ChunkPayload, ChunkResponse>) {
    const p = q.payload;
    // 自己按過「聽」的是哪一題、答案開在哪一題。換題就回到還沒聽、蓋著的。
    const [heardFor, setHeardFor] = useState<string>();
    const [revealedFor, setRevealedFor] = useState<string>();
    /** 這一題是先聽對方講一句再接話。 */
    const audio = p.heard !== undefined;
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

    const wait = !audio ? '先說出口，再看答案。' : heard ? '換你接話。說出口，再看答案。' : '按「聽」，聽對方說了什麼。';

    return (
      <div class="drill chunk">
        <p class="drill-kind">
          {label} · {audio ? '先聽對方說什麼，再接話' : '看情境，先說出口'}
        </p>
        <div class="chunk-stage">
          {!revealed ? (
            <div class="chunk-ask">
              <p class="chunk-cue">{p.cue}</p>
              <p class="chunk-wait">{wait}</p>
            </div>
          ) : (
            <div class="drill-result plain" role="status">
              {p.heard !== undefined && (
                <p class="drill-extra chunk-heard">
                  對方說：
                  <span lang={lang}>{p.heard.text}</span>
                </p>
              )}
              <p class="drill-answer chunk-answer" lang={lang}>
                {p.parts.map((part, i) => (part.marked ? <strong key={i}>{part.text}</strong> : part.text))}
              </p>
              <p class="drill-extra chunk-zh">{p.zh}</p>
              {p.plain !== undefined && (
                <p class="drill-note">
                  直白的說法也可以：
                  <span lang={lang}>{p.plain}</span>
                </p>
              )}
              <p class="drill-note">
                這一塊：
                <span lang={lang}>{p.chunk}</span>（{p.chunkZh}）
              </p>
              {p.note !== undefined && <p class="drill-note">{p.note}</p>}
            </div>
          )}
        </div>
        {!revealed ? (
          <>
            <div class="row chunk-row">
              {audio ? (
                <button type="button" class={heard ? 'btn wide' : 'btn pri wide'} onClick={listen}>
                  {heard ? '▶ 再聽一次' : '▶ 聽'}
                </button>
              ) : (
                <span class="chunk-gap" aria-hidden="true" />
              )}
            </div>
            <div class="row chunk-row">
              <button type="button" class={!audio || heard ? 'btn pri wide' : 'btn wide'} onClick={reveal}>
                看答案
              </button>
            </div>
          </>
        ) : (
          phase === 'ask' && (
            <>
              <div class="row chunk-row" role="group" aria-label="粗體的那一塊說出來了嗎">
                <button type="button" class="btn wide rate-bad" onClick={() => rate(false)}>
                  ✗ 還沒
                </button>
                <button type="button" class="btn wide rate-ok" onClick={() => rate(true)}>
                  ✓ 說出來了
                </button>
              </div>
              <div class="row chunk-row">
                <p class="chunk-criterion">只看粗體的那一塊：說出來了嗎？</p>
              </div>
            </>
          )
        )}
      </div>
    );
  };
}

/** 一個語言的「說出口」練習。語言包給 id、名字和語言代碼，其他都共用。 */
export function chunkDrill(options: ChunkViewOptions): Drill<Chunk, ChunkPayload, ChunkResponse> {
  const drill: Drill<Chunk, ChunkPayload, ChunkResponse> = { ...chunkLogic(options), render: makeView(options.lang, options.label) };
  if (options.browseBy !== undefined) drill.browseBy = options.browseBy;
  return drill;
}
