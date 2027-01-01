import { useRef, useState } from 'preact/hooks';
import type { DayStep } from '../../core/daily';
import { toDay, weekdayOf } from '../../core/day';
import { WEEK_ORDER, cycleSlot, nextSlot, slotOf } from '../../core/schedule';
import type { LangId, ScheduleSlot } from '../../core/types';
import { langName, type SitePage } from '../../packs/registry';
import { useApp } from '../context';
import { useCloudStatus, useForeground, useLoad } from '../hooks';
import { hashFor } from '../router';
import { needsSignIn } from '../services/cloud';
import { roundLimits } from '../services/round';
import { loadHome, loadLangToday, type HomeModel, type LangRow, type LangToday } from '../services/today';
import './home.css';

// 首頁：今天是哪個語言，一顆按鈕，進去是固定的三步（LEARNING.md 第三節）。
//
// 由上到下三塊：今天、這週（同一張也是週表）、語言。每一塊的高度都不會因為點了什麼而改變
// （docs/ARCHITECTURE.md 第 21 節）。
// 不放練習的目錄、大的分數、累計的到期數；想自己挑練習從語言首頁進去。
//
// - 今天做到哪一步是從紀錄推導的（services/today.ts）。這個畫面只寫兩種東西：「今天碰過」和週表。
// - 回到前景就重算：手機上這個站常常整晚留在記憶體裡，隔天打開不能還是昨天的畫面。
// - 按鈕不等內容：「今天：德文」和按鈕只靠使用者的資料就出得來；三步的細節（今天幾題、
//   聽讀做到哪）要等內容載入，晚一點才補上。

const WEEKDAY_NAME = ['日', '一', '二', '三', '四', '五', '六'] as const;

function slotName(slot: ScheduleSlot): string {
  return slot === 'flex' ? '彈性' : langName(slot);
}

/** 週表一格裡寫的那一個字：德、法、英、日、西；彈性日是「彈」。 */
function slotShort(slot: ScheduleSlot): string {
  return [...slotName(slot)][0] ?? '';
}

/**
 * 三步的名字。第一步寫今天幾題：到一輪的上限就寫上限（德文 10），不到就寫實際的數字。
 * 不寫累計的到期數。今天沒有題可出時，第一步直接算做完，寫明原因。
 * 第三步看這個語言的主模式：說一句，或去看一段。
 */
function stepLabel(step: DayStep, path: LangToday): string {
  if (step.id === 'text') return '聽讀一篇';
  if (step.id === 'say') return '說一句';
  if (step.id === 'out') return '去看一段';
  if (!step.done) return `複習 ${Math.min(path.reviewCount, roundLimits(path.pack).size)} 題`;
  return path.reviewedToday ? '複習' : '今天沒有到期的題';
}

function Steps({ path }: { path: LangToday }) {
  return (
    <ol class="steps" aria-label="今天的步驟">
      {path.path.steps.map((step, i) => (
        <li key={step.id} class={`step${step.done ? ' done' : ''}`}>
          <span class="dot" aria-hidden="true" />
          <span>
            {['①', '②', '③'][i]} {stepLabel(step, path)}
          </span>
          <span class="sr-only">{step.done ? '（做完了）' : '（還沒做）'}</span>
        </li>
      ))}
    </ol>
  );
}

/** 有語言包的語言：三步和那一顆按鈕。 */
function PathBody({ model, foreground }: { model: HomeModel; foreground: number }) {
  const { storage, content } = useApp();
  const { lang, flex } = model.suggestion;
  const loaded = useLoad(
    () => loadLangToday({ storage, content }, lang, model.today, flex),
    [storage, content, lang, model.today, flex, foreground],
    // meta：登入後在背景抓到新的不公開教材時，今天的路跟著重算。
    ['itemState', 'rounds', 'packState', 'meta'],
  );
  const review = hashFor([lang, 'round'], { src: 'due', path: '1' });
  const text = hashFor([lang, 'today']);

  if (loaded.status !== 'ready') {
    // 內容還沒載入（或載不到）：先用使用者的資料就知道的事決定按鈕，不讓人等。
    return (
      <div class="stack today-pending">
        {loaded.status === 'error' && <p class="notice bad">內容沒有載入：{loaded.error.message}</p>}
        {!model.reviewedToday && (
          <a class="btn pri big" href={review}>
            開始
          </a>
        )}
        {model.reviewedToday && flex && <p class="notice good">今天做完了。</p>}
        {model.reviewedToday && !flex && (
          <>
            <p class="notice good">今天算數了。</p>
            <a class="btn pri big" href={text}>
              接著今天的下一步
            </a>
          </>
        )}
      </div>
    );
  }

  const { path } = loaded.value;
  return (
    <>
      <Steps path={loaded.value} />
      {path.allDone && <p class="notice good">今天做完了。</p>}
      {!path.allDone && path.counted && path.next !== 'review' && <p class="notice good">今天算數了。</p>}
      {path.next === 'review' && (
        <a class="btn pri big" href={review}>
          開始
        </a>
      )}
      {path.next === 'text' && (
        <a class="btn pri big" href={text}>
          接著聽今天這一篇
        </a>
      )}
      {path.next === 'say' && (
        <a class="btn pri big" href={text}>
          接著說一句
        </a>
      )}
      {path.next === 'out' && (
        <a class="btn pri big" href={text}>
          接著去看一段
        </a>
      )}
    </>
  );
}

/**
 * 站裡的獨立靜態頁（日文的行前八天，docs/ARCHITECTURE.md 第 19 節）的網址：站的根加上登記的路徑，不寫死。
 *
 * 連到它的連結一律在同一個視窗開，不加 target：加到主畫面的 app 有自己的一份儲存和離線快取，
 * 開新視窗可能跳到瀏覽器那一邊，那一頁的進度就接不上，離線也打不開。
 */
function sitePageHref(page: SitePage): string {
  return `${import.meta.env.BASE_URL}${page.path}`;
}

function TodayCard({ model, foreground, onTouch }: { model: HomeModel; foreground: number; onTouch(lang: LangId): void }) {
  const { suggestion, sitePage } = model;
  const lang = suggestion.lang;
  // 還沒有語言包的語言：按了「開舊頁面」之後，多一顆「記成今天碰過」。
  const [opened, setOpened] = useState(false);
  const touchedToday = model.rows.find((row) => row.lang === lang)?.daysSince === 0;

  return (
    <section class="card stack today" aria-label="今天">
      <div class="row">
        <h2 class="card-title grow">今天：{model.name}</h2>
        {suggestion.flex && <span class="pill">彈性日</span>}
        {!model.hasPack && <span class="pill">{sitePage !== undefined ? sitePage.label : '舊頁面'}</span>}
      </div>

      {model.hasPack && <PathBody model={model} foreground={foreground} />}

      {!model.hasPack && sitePage !== undefined && (
        <>
          {/* 標題已經寫了是哪個語言。這一句在 360 寬的手機上剛好一行，再長就會折出兩個字的第二行。 */}
          <p class="muted small">先練「{sitePage.label}」。練完回來，可以記成今天碰過。</p>
          <a class="btn pri big" href={sitePageHref(sitePage)}>
            開{sitePage.label}
          </a>
          {touchedToday && <p class="notice good">今天碰過了。</p>}
          {/* 不等按過「開」：離開站再回來時畫面是重新載入的，記不得剛剛按過。 */}
          {!touchedToday && (
            <button type="button" class="btn" onClick={() => onTouch(lang)}>
              記成今天碰過
            </button>
          )}
        </>
      )}

      {!model.hasPack && sitePage === undefined && (
        <>
          <p class="muted small">{model.name}還在舊頁面練。練完回來，可以記成今天碰過。</p>
          {model.oldPage !== undefined ? (
            <a class="btn pri big" href={model.oldPage} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)}>
              開舊頁面
            </a>
          ) : (
            <a class="btn pri big" href={hashFor(['settings'])}>
              到設定貼上舊頁面的網址
            </a>
          )}
          {touchedToday && <p class="notice good">今天碰過了。</p>}
          {opened && !touchedToday && (
            <button type="button" class="btn" onClick={() => onTouch(lang)}>
              記成今天碰過
            </button>
          )}
        </>
      )}

      {model.anchor !== '' && <p class="muted small anchor">{model.anchor}</p>}
    </section>
  );
}

/**
 * 這週，同一張也是週表：七格，每一格寫星期幾和那天排的語言，碰過的那一天塗色。
 * 平常這七格不能按；按了「改週表」才變成按鈕，點一下換成下一個語言。
 * 這樣滑過去不會誤改，修改的時候別的東西也不會跟著移位。
 */
function WeekCard({ model, onCycle }: { model: HomeModel; onCycle(weekday: number): void }) {
  const [editing, setEditing] = useState(false);
  const activeDays = model.week.filter((cell) => cell.active).length;
  const todayWeekday = weekdayOf(model.today);
  return (
    <section class="card stack week-card" aria-label="這週">
      <div class="row">
        <h2 class="card-title grow">這週</h2>
        <button type="button" class="btn small-btn" aria-pressed={editing} onClick={() => setEditing(!editing)}>
          {editing ? '改好了' : '改週表'}
        </button>
      </div>
      {model.scheduleUnset && !editing && (
        <p class="notice">週表還是空的。按「改週表」設定星期幾練哪個語言；還沒設定的日子是彈性日，只做德文複習。</p>
      )}
      {!editing && (
        <ol class="week" aria-label={`這週碰了 ${activeDays} 天`}>
          {model.week.map((cell) => {
            const weekday = weekdayOf(cell.day);
            const slot = slotOf(model.schedule, weekday);
            return (
              <li key={cell.day} class={`week-cell${cell.active ? ' on' : ''}${cell.today ? ' today' : ''}${slot === 'flex' ? ' flex' : ''}`}>
                <span class="week-day" aria-hidden="true">
                  {WEEKDAY_NAME[weekday]}
                </span>
                <span class="week-slot" aria-hidden="true">
                  {slotShort(slot)}
                </span>
                <span class="sr-only">
                  週{WEEKDAY_NAME[weekday]}：{slotName(slot)}，{cell.active ? '有碰' : '沒有紀錄'}
                  {cell.today ? '（今天）' : ''}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {editing && (
        <div class="week schedule" role="group" aria-label="週表：點一格換成下一個語言">
          {WEEK_ORDER.map((weekday) => {
            const slot = slotOf(model.schedule, weekday);
            return (
              <button
                key={weekday}
                type="button"
                class={`week-cell schedule-cell${weekday === todayWeekday ? ' today' : ''}${slot === 'flex' ? ' flex' : ''}`}
                aria-label={`週${WEEKDAY_NAME[weekday]}：${slotName(slot)}。點一下換成${slotName(nextSlot(slot))}`}
                onClick={() => onCycle(weekday)}
              >
                <span class="week-day">{WEEKDAY_NAME[weekday]}</span>
                <span class="week-slot">{slotShort(slot)}</span>
              </button>
            );
          })}
        </div>
      )}
      {editing ? (
        <p class="muted small">點一格就換成下一個語言；最後一個是彈性日。</p>
      ) : (
        <p class="muted small">
          這週碰了 {activeDays} 天 · 聽讀 {model.weekTexts} 篇 · 弱變會 {model.weakToKnown} 個
        </p>
      )}
    </section>
  );
}

/** 語言小格下面那一行小字：有語言包的寫幾天沒碰，沒有的寫它開的是什麼。 */
function chipNote(row: LangRow): string {
  if (row.daysSince === 0) return '今天碰過';
  if (row.hasPack) return row.daysSince === undefined ? '' : `${row.daysSince} 天沒碰`;
  return row.sitePage !== undefined ? row.sitePage.label : '舊頁面';
}

/**
 * 語言：一排五個小格，永遠是同樣五個、同樣的順序（packs/registry.ts 的 LANGS）。
 * 有語言包的到語言首頁；站裡有一頁可以開的（日文的行前八天）在同一個視窗開它；
 * 其他的開貼過的舊頁面（新分頁），沒貼就到設定。
 */
function LangChips({ rows }: { rows: readonly LangRow[] }) {
  return (
    <nav class="card stack" aria-label="語言">
      <h2 class="card-title">語言</h2>
      <ul class="lang-chips">
        {rows.map((row) => {
          const note = chipNote(row);
          const body = (
            <>
              <span class="chip-name">{row.name}</span>
              <span class="chip-note">{note}</span>
            </>
          );
          const cls = `lang-chip${row.daysSince === 0 ? ' on' : ''}`;
          return (
            <li key={row.lang}>
              {row.hasPack ? (
                <a class={cls} href={hashFor([row.lang])} aria-label={note === '' ? row.name : `${row.name}，${note}`}>
                  {body}
                </a>
              ) : row.sitePage !== undefined ? (
                <a class={cls} href={sitePageHref(row.sitePage)} aria-label={`${row.name}，開${row.sitePage.label}`}>
                  {body}
                </a>
              ) : row.oldPage !== undefined ? (
                <a class={cls} href={row.oldPage} target="_blank" rel="noopener noreferrer" aria-label={`${row.name}，開舊頁面`}>
                  {body}
                </a>
              ) : (
                <a class={cls} href={hashFor(['settings'])} aria-label={`${row.name}，到設定貼上舊頁面的網址`}>
                  {body}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * 不公開的教材登入失效時的一行小字。只有這種情況才出現：它需要使用者自己重新登入。
 * 離線、雲端暫時連不上都不提，那不用她做什麼。不是按鈕，也不擋任何東西。
 */
function CloudNote() {
  const status = useCloudStatus();
  if (!status || !needsSignIn(status)) return null;
  return (
    <p class="muted small cloud-note">
      不公開的教材沒有更新：要重新登入。現在照樣可以練。
      <a href={hashFor(['settings'])}>到設定</a>
    </p>
  );
}

export function Home() {
  const { storage, clock } = useApp();
  const foreground = useForeground();
  const loaded = useLoad(
    () => loadHome({ storage, clock }),
    [storage, clock, foreground],
    ['itemState', 'attempts', 'rounds', 'packState', 'touches', 'settings'],
  );
  const [saveError, setSaveError] = useState<string>();
  const fail = (error: unknown) => setSaveError(error instanceof Error ? error.message : String(error));

  // 記在按下去的那一天，不是畫面上次算的那一天（畫面可能是昨天留下來的）。
  const onTouch = (lang: LangId) => {
    setSaveError(undefined);
    const now = clock.now();
    storage.touch({ lang, day: toDay(now), how: 'tick', at: now.toISOString() }).catch(fail);
  };

  // 週表：一格一格排隊寫，每一次都從存著的那一張改，不是從畫面上那一張。
  // 連點兩格、或同一格連點兩下，都不會有一下不見。
  const writes = useRef<Promise<void>>(Promise.resolve());
  const onCycle = (weekday: number) => {
    setSaveError(undefined);
    writes.current = writes.current
      .then(async () => {
        const current = (await storage.getSettings()).schedule;
        await storage.patchSettings({ schedule: cycleSlot(current, weekday) });
      })
      .catch(fail);
  };

  return (
    <div class="page home">
      <header class="topbar">
        <h1 class="title">語言練習</h1>
        <a class="side" href={hashFor(['settings'])}>
          設定
        </a>
      </header>
      <main class="stack">
        {loaded.status === 'loading' && <p class="empty">載入中…</p>}
        {loaded.status === 'error' && <p class="notice bad">{loaded.error.message}</p>}
        {saveError !== undefined && <p class="notice bad">沒有存成功：{saveError}</p>}
        {loaded.status === 'ready' && (
          <>
            <TodayCard model={loaded.value} foreground={foreground} onTouch={onTouch} />
            <WeekCard model={loaded.value} onCycle={onCycle} />
            <LangChips rows={loaded.value.rows} />
          </>
        )}
        <CloudNote />
      </main>
    </div>
  );
}
