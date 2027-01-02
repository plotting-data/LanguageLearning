import { useRef, useState } from 'preact/hooks';
import { toDay, weekdayOf } from '../../core/day';
import { WEEK_ORDER, cycleSlot, nextSlot, slotOf } from '../../core/schedule';
import type { LangId, ScheduleSlot } from '../../core/types';
import { langName, type SitePage } from '../../packs/registry';
import { useApp } from '../context';
import { useCloudStatus, useForeground, useLoad } from '../hooks';
import { hashFor } from '../router';
import { needsSignIn } from '../services/cloud';
import { nextLine, startedToday } from '../services/steps';
import { loadHome, loadLangToday, type HomeModel, type LangRow } from '../services/today';
import { PathAction, PathDone, PathFrame, StepList, pathHrefs } from './Steps';
import './home.css';

// 首頁：今天是哪個語言，一顆按鈕，進去是固定的三步（LEARNING.md 第三節）。
//
// 由上到下三塊：今天、語言（一個語言一列，寫它今天的下一步）、這週（同一張也是週表）。
// 每個語言的三步隨時可以做：首頁最大的那一顆是週表排到的語言，別的語言從它那一列進語言首頁開始
// （docs/ARCHITECTURE.md 第 25 節）。
//
// 點了什麼都不會讓別的東西移位（第 21 節）：
// - 改週表的時候，今天那張卡停在進入修改前的樣子，按「改好了」才換。今天是哪個語言一換，
//   那張卡的高度就不一樣；不停住的話，正在點的那七格會跟著往上或往下跑。
// - 語言那幾列不看週表，永遠是同樣五個、同樣的順序、一樣高。
// - 會換字的地方（三步、語言那幾列、週表下面那一行）換的都是一樣高的東西；晚一點才載入的字，位置先留著。
// 不放練習的目錄、大的分數、累計的到期數；想自己挑練習從語言首頁進去。
//
// - 今天做到哪一步是從紀錄推導的（services/today.ts）。這個畫面只寫兩種東西：「今天碰過」和週表。
// - 回到前景就重算：手機上這個站常常整晚留在記憶體裡，隔天打開不能還是昨天的畫面。
// - 按鈕不等內容：「今天：德文」和按鈕只靠使用者的資料就出得來；三步的細節（今天幾題、
//   哪一篇）要等內容載入，晚一點才補上。語言那幾列也一樣：整列先可以按，「下一步」晚一點才補上。

const WEEKDAY_NAME = ['日', '一', '二', '三', '四', '五', '六'] as const;

function slotName(slot: ScheduleSlot): string {
  return slot === 'flex' ? '彈性' : langName(slot);
}

/** 週表一格裡寫的那一個字：德、法、英、日、西；彈性日是「彈」。 */
function slotShort(slot: ScheduleSlot): string {
  return [...slotName(slot)][0] ?? '';
}

/** 有語言包的語言：三步和那一顆按鈕。三步的字和按鈕在 Steps.tsx，語言首頁用的是同一份。 */
function PathBody({ model, foreground }: { model: HomeModel; foreground: number }) {
  const { storage, content } = useApp();
  const { lang, flex } = model.suggestion;
  const loaded = useLoad(
    () => loadLangToday({ storage, content }, lang, model.today, flex),
    [storage, content, lang, model.today, flex, foreground],
    // meta：登入後在背景抓到新的不公開教材時，今天的路跟著重算。
    ['itemState', 'rounds', 'packState', 'meta'],
  );
  const { review, text } = pathHrefs(lang);

  if (loaded.status !== 'ready') {
    // 內容還沒載入（或載不到）：先用使用者的資料就知道的事決定按鈕，不讓人等。
    return (
      <div class="stack today-pending">
        {/* 三步那幾列的位置先留著：載入之後補上去的時候，下面的東西不會往下跳。彈性日只有一列。 */}
        <div class={`steps-hold${flex ? ' one' : ''}`} aria-hidden="true" />
        {/* 下面兩格和載入之後的一樣高：載不到的時候，說明寫在那一行狀態字裡，不另外多一塊。 */}
        <PathFrame
          status={loaded.status === 'error' ? `內容沒有載入：${loaded.error.message}` : model.reviewedToday && !flex ? '今天算數了。' : undefined}
          bad={loaded.status === 'error'}
        >
          {!model.reviewedToday && (
            <a class="btn pri big" href={review}>
              開始
            </a>
          )}
          {model.reviewedToday && flex && <PathDone />}
          {model.reviewedToday && !flex && (
            <a class="btn pri big" href={text}>
              接著今天的下一步
            </a>
          )}
        </PathFrame>
      </div>
    );
  }

  return (
    <>
      <StepList today={loaded.value} />
      <PathAction today={loaded.value} lang={lang} />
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

/** 今天這個語言今天碰過了沒（作答、讀聽紀錄、「今天碰過」，任何一個）。 */
function touchedToday(model: HomeModel): boolean {
  return model.rows.find((row) => row.lang === model.suggestion.lang)?.daysSince === 0;
}

/**
 * 有語言包的語言：今天在別的地方練過（上課、對話），也可以記成今天碰過。
 * 是安靜的一行字，不是另一顆按鈕，不搶「開始」；按了之後換成一樣高的一行，下面的東西不會動。
 * 今天的複習做完了就不用：那時已經寫「今天算數了」。
 */
function TouchLine({ model, onTouch }: { model: HomeModel; onTouch(lang: LangId): void }) {
  if (model.reviewedToday) return null;
  if (touchedToday(model)) return <p class="muted small touch-line">今天碰過了。</p>;
  return (
    <button type="button" class="touch-line touch-btn" onClick={() => onTouch(model.suggestion.lang)}>
      在別的地方練過了？記成今天碰過
    </button>
  );
}

/**
 * 還沒有語言包的語言：練的地方不在站裡，回來記一筆就是這一天的紀錄，所以是一顆看得到的按鈕。
 * 不等按過「開」才出現：離開站再回來時畫面是重新載入的，記不得剛剛按過。
 */
function TouchButton({ model, onTouch }: { model: HomeModel; onTouch(lang: LangId): void }) {
  if (touchedToday(model)) return <p class="notice good touched">今天碰過了。</p>;
  return (
    <button type="button" class="btn" onClick={() => onTouch(model.suggestion.lang)}>
      記成今天碰過
    </button>
  );
}

/**
 * held：正在改週表。這張卡停在進入修改前的樣子（model 是那時候的那一份），不能按，顏色淡一點；
 * 按「改好了」才換成新的。
 */
function TodayCard({
  model,
  held,
  foreground,
  onTouch,
}: {
  model: HomeModel;
  held: boolean;
  foreground: number;
  onTouch(lang: LangId): void;
}) {
  const { suggestion, sitePage } = model;

  return (
    <section class={`card stack today${held ? ' held' : ''}`} aria-label="今天" inert={held}>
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
          <TouchButton model={model} onTouch={onTouch} />
        </>
      )}

      {!model.hasPack && sitePage === undefined && (
        <>
          <p class="muted small">{model.name}還在舊頁面練。練完回來，可以記成今天碰過。</p>
          {model.oldPage !== undefined ? (
            <a class="btn pri big" href={model.oldPage} target="_blank" rel="noopener noreferrer">
              開舊頁面
            </a>
          ) : (
            <a class="btn pri big" href={hashFor(['settings'])}>
              到設定貼上舊頁面的網址
            </a>
          )}
          <TouchButton model={model} onTouch={onTouch} />
        </>
      )}

      {model.anchor !== '' && <p class="muted small anchor">{model.anchor}</p>}
      {model.hasPack && <TouchLine model={model} onTouch={onTouch} />}
    </section>
  );
}

/**
 * 這週，同一張也是週表：七格，每一格寫星期幾和那天排的語言，碰過的那一天塗色。
 * 平常這七格不能按；按了「改週表」才變成按鈕，點一下換成下一個語言。
 * 這樣滑過去不會誤改，修改的時候別的東西也不會跟著移位。
 *
 * 七格下面永遠是一行字，換的只是內容：平常是這週的數字，修改時是怎麼改。
 * 週表整張還沒設定、這週也還沒有任何紀錄（剛開始用的裝置）時，那一行請使用者按「改週表」；
 * 已經有紀錄就照樣寫數字。三句都短到 320 寬的手機上也只有一行。
 */
function WeekCard({
  model,
  editing,
  onEdit,
  onCycle,
}: {
  model: HomeModel;
  editing: boolean;
  onEdit(editing: boolean): void;
  onCycle(weekday: number): void;
}) {
  const activeDays = model.week.filter((cell) => cell.active).length;
  const nothingYet = activeDays === 0 && model.weekTexts === 0 && model.weakToKnown === 0;
  const todayWeekday = weekdayOf(model.today);
  return (
    <section class="card stack week-card" aria-label="這週">
      <div class="row">
        <h2 class="card-title grow">這週</h2>
        {/* 按鈕上的字已經寫了現在是哪一種，不另外加「已按下」的狀態。 */}
        <button type="button" class="btn small-btn" onClick={() => onEdit(!editing)}>
          {editing ? '改好了' : '改週表'}
        </button>
      </div>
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
      <p class="muted small week-foot">
        {editing
          ? '點一格換成下一個語言，最後是彈性日。'
          : model.scheduleUnset && nothingYet
            ? '週表還是空的，按「改週表」設定。'
            : `這週碰了 ${activeDays} 天 · 聽讀 ${model.weekTexts} 篇 · 弱變會 ${model.weakToKnown} 個`}
      </p>
    </section>
  );
}

/** 名字後面的小字：上次碰是幾天前。今天碰過的那一列另外塗色。沒有任何紀錄就不寫。 */
function sinceNote(row: LangRow): string {
  if (row.daysSince === undefined) return '';
  return row.daysSince === 0 ? '今天碰過' : `${row.daysSince} 天前`;
}

/** 讀螢幕的人聽到的一句話：語言、上次碰是幾天前、下一步或按了會開什麼。畫面上那幾段字黏在一起念不清楚。 */
function rowLabel(row: LangRow, what: string): string {
  return [row.name, sinceNote(row), what].filter((part) => part !== '').join('，');
}

function RowName({ row }: { row: LangRow }) {
  const since = sinceNote(row);
  return (
    <span class="lang-name">
      {row.name}
      {since !== '' && <span class="lang-since">{since}</span>}
    </span>
  );
}

/**
 * 有語言包的語言那一列：到語言首頁。第二行寫這個語言今天的下一步，照完整的三步算，不看週表
 * （和語言首頁最上面那張卡同一份）。
 *
 * 下一步要等那個語言的內容載入：整列不等它就可以按，那一行和右邊標籤的位置先留著。
 * 載不到就空著，不擋別的。不寫累計的到期數：第一步寫的是這一輪出幾題。
 */
function PackRow({ row, day, foreground }: { row: LangRow; day: string; foreground: number }) {
  const { storage, content } = useApp();
  const loaded = useLoad(
    () => loadLangToday({ storage, content }, row.lang, day, false),
    [storage, content, row.lang, day, foreground],
    ['itemState', 'rounds', 'packState', 'meta'],
  );
  const today = loaded.status === 'ready' ? loaded.value : undefined;
  const done = today?.path.allDone === true;
  const next = today ? nextLine(today) : '';
  return (
    <a class={`lang-row${row.daysSince === 0 ? ' on' : ''}`} href={hashFor([row.lang])} aria-label={rowLabel(row, next)}>
      <span class="lang-main">
        <RowName row={row} />
        <span class="lang-next">{next}</span>
      </span>
      {today ? (
        <span class={`pill lang-tag${done ? ' known' : ''}`}>{done ? '做完了' : startedToday(today) ? '接著' : '開始'}</span>
      ) : (
        <span class="pill lang-tag hold" aria-hidden="true" />
      )}
    </a>
  );
}

/**
 * 還沒有語言包的語言那一列：站裡有一頁可以開的（日文的行前八天）在同一個視窗開它；
 * 其他的開貼過的舊頁面（新分頁），沒貼就到設定。第二行寫它開的是什麼。
 */
function OtherRow({ row }: { row: LangRow }) {
  const cls = `lang-row${row.daysSince === 0 ? ' on' : ''}`;
  const chev = (
    <span class="chev" aria-hidden="true">
      ›
    </span>
  );
  if (row.sitePage !== undefined) {
    return (
      <a class={cls} href={sitePageHref(row.sitePage)} aria-label={rowLabel(row, `開${row.sitePage.label}`)}>
        <span class="lang-main">
          <RowName row={row} />
          <span class="lang-next">{row.sitePage.label}</span>
        </span>
        <span class="pill lang-tag">打開</span>
      </a>
    );
  }
  if (row.oldPage !== undefined) {
    return (
      <a class={cls} href={row.oldPage} target="_blank" rel="noopener noreferrer" aria-label={rowLabel(row, '開舊頁面（新分頁）')}>
        <span class="lang-main">
          <RowName row={row} />
          <span class="lang-next">舊頁面（開新分頁）</span>
        </span>
        {chev}
      </a>
    );
  }
  return (
    <a class={cls} href={hashFor(['settings'])} aria-label={rowLabel(row, '到設定貼上舊頁面的網址')}>
      <span class="lang-main">
        <RowName row={row} />
        <span class="lang-next">到設定貼上舊頁面的網址</span>
      </span>
      {chev}
    </a>
  );
}

/**
 * 語言：一個語言一列，永遠是同樣五個、同樣的順序（packs/registry.ts 的 LANGS），不看週表。
 * 每個語言今天都可以做：整列是一個連結，有語言包的到它的語言首頁，最上面就是今天的三步。
 * 列裡沒有按鈕：「今天碰過」只在今天那張卡上記。
 */
function LangRows({ rows, day, foreground }: { rows: readonly LangRow[]; day: string; foreground: number }) {
  return (
    <nav aria-label="語言">
      <h2 class="section-title">每個語言，今天都可以做</h2>
      <ul class="list lang-rows">
        {rows.map((row) => (
          <li key={row.lang}>{row.hasPack ? <PackRow row={row} day={day} foreground={foreground} /> : <OtherRow row={row} />}</li>
        ))}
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
  // 正在改週表：今天那張卡用的是進入修改前的那一份，按「改好了」才換成新的。
  const [editing, setEditing] = useState(false);
  const heldToday = useRef<HomeModel | undefined>(undefined);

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
            <TodayCard model={(editing ? heldToday.current : undefined) ?? loaded.value} held={editing} foreground={foreground} onTouch={onTouch} />
            <LangRows rows={loaded.value.rows} day={loaded.value.today} foreground={foreground} />
            <WeekCard
              model={loaded.value}
              editing={editing}
              onEdit={(next) => {
                heldToday.current = next ? loaded.value : undefined;
                setEditing(next);
              }}
              onCycle={onCycle}
            />
          </>
        )}
        <CloudNote />
      </main>
    </div>
  );
}
