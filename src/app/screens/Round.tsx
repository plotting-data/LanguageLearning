import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { toDay } from '../../core/day';
import { effectiveOk, finalResults, isRoundComplete, newItemScore, roundScore } from '../../core/round';
import { suggestFor } from '../../core/schedule';
import type { LangId, Status } from '../../core/types';
import { backLink, backOf, backQuery } from '../back';
import { useApp } from '../context';
import { useSettings } from '../hooks';
import { hashFor } from '../router';
import type { LoadedPack } from '../services/content';
import { prepareRound, requestFromQuery, type RoundItem, type RoundRequest, type RoundSession } from '../services/round';
import { ensureDefaultVoice, speakOptions } from '../services/speech';
import './round.css';

// 一輪練習的畫面：作答 → 回饋 → … → 結算。
// 這裡是「引擎」的畫面部分：下一題、結算、只重測錯題、標弱／標會、念答案。
// 這一題怎麼問、怎麼顯示正解，交給 drill 的 render。
// 沒有計時器、倒數、速度分數。
//
// 先播音再作答的練習（drill.say(q, 'prompt') 回的不是 null）：題目的聲音由這裡播。
// - 練習的「▶ 聽」按了通知這裡（onListen），在同一個點擊裡念。
// - 換到下一題的那一下（上一題按完對錯、或按「下一題」），在同一個點擊裡接著念下一題。
//   所以一輪的第一題要自己按「▶ 聽」（iOS 每次載入後的第一句一定要在點擊裡），之後聲音先出來。
// - 題目的聲音不看「答完念一次正解」那個開關：它是題目。
//
// 網址帶 path=1 的是「今天的路」的第一步：結算頁主要的按鈕是接第二步（聽今天這一篇），
// 「只重測錯題」放在旁邊。彈性日只有第一步，所以主要的按鈕是「今天先到這裡」。
// 多帶 back=lang 的是從語言首頁開始的：離開、做完回語言首頁，而且不看週表，主要的按鈕一律是接第二步
// （每個語言的三步隨時可以做，docs/ARCHITECTURE.md 25.6）。back=plan 是從計畫頁開始的，回計畫頁；
// 不是今天的路的一輪（指定範圍）帶了 back=plan 也一樣回計畫頁。back 只決定往哪裡走，出哪些題、記什麼都一樣。

type Stage =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'empty'; pack: LoadedPack; request: RoundRequest }
  | { kind: 'active'; pack: LoadedPack; session: RoundSession };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function RoundScreen({ lang, query }: { lang: LangId; query: Readonly<Record<string, string>> }) {
  const app = useApp();
  const { storage, tts, content, clock, rng, newId, update } = app;
  const [settings] = useSettings();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [stage, setStage] = useState<Stage>({ kind: 'loading' });
  const [, rerender] = useReducer((n: number, _action: number) => n + 1, 0);
  // 沒念出去的原因：這台裝置沒有這個語言的語音（no-voice），或瀏覽器根本不能念（unsupported）。
  const [silent, setSilent] = useState<'no-voice' | 'unsupported'>();
  const [saveError, setSaveError] = useState<string>();
  // 自評的練習：答案開在哪一題（qid）。開著的時候這裡放「再念一次」。
  const [revealed, setRevealed] = useState<string>();
  // 先播音再作答：題目的聲音已經由這裡自己播過的是哪一題（qid）。一輪的第一題不會有。
  const [prompted, setPrompted] = useState<string>();
  const keeperRef = useRef<HTMLInputElement>(null);
  const startToken = useRef(0);
  const queryKey = JSON.stringify(query);

  const start = useCallback(
    async (request: RoundRequest | null) => {
      const token = ++startToken.current;
      setStage({ kind: 'loading' });
      setSaveError(undefined);
      // 新的一輪從「答案都還蓋著」開始（重測時會再出同一題）。
      setRevealed(undefined);
      setPrompted(undefined);
      try {
        if (!request) throw new Error('看不懂網址裡指定的範圍。');
        const pack = await content.load(lang);
        const session = await prepareRound({ storage, clock, rng, newId }, pack, request);
        if (token !== startToken.current) return;
        setStage(session ? { kind: 'active', pack, session } : { kind: 'empty', pack, request });
      } catch (error) {
        if (token === startToken.current) setStage({ kind: 'error', message: messageOf(error) });
      }
    },
    [content, storage, clock, rng, newId, lang],
  );

  useEffect(() => {
    void start(requestFromQuery(JSON.parse(queryKey) as Record<string, string>));
  }, [start, queryKey]);

  const session = stage.kind === 'active' ? stage.session : undefined;
  const pack = stage.kind === 'active' || stage.kind === 'empty' ? stage.pack : undefined;
  const phase = session?.state.phase;

  // 每次要念之前替這個語言決定預設的聲音（services/speech.ts）。voice 清單是非同步來的，來了再看一次。
  useEffect(() => {
    if (!pack) return;
    const guess = () => void ensureDefaultVoice(storage, tts, lang, pack.def.speech).catch(() => undefined);
    guess();
    return tts.onVoices(guess);
  }, [pack, storage, tts, lang]);

  // 回合進行中不讓新版重載頁面；結算或離開之後才套用。
  useEffect(() => {
    update.setBusy(phase === 'ask' || phase === 'feedback');
    return () => update.setBusy(false);
  }, [update, phase]);

  /** 念一句。回傳有沒有真的送出去念。 */
  const speak = useCallback(
    (text: string | null, voice?: number): boolean => {
      const current = settingsRef.current;
      if (!text || !current || !pack) return false;
      // voice：對話裡第幾個說話者的聲音（先聽對方講一句再接話的題，對方那一句用第二個聲音）。
      const result = tts.speakNow(text, speakOptions(current, lang, pack.def.speech, voice));
      if (result === 'no-voice' || result === 'unsupported') setSilent(result);
      return result === 'spoken';
    },
    [tts, lang, pack],
  );

  /**
   * 換到另一種要打字的練習時，舊的輸入框會被拿掉，手機的鍵盤就跟著收起來。
   * 所以在同一個點擊（或按鍵）的呼叫裡，先把焦點放到一個看不見的輸入框；
   * 新的輸入框出現後會自己把焦點接過去。下一題是排字塊就不用，讓鍵盤收起來。
   */
  const holdKeyboard = useCallback(
    (before: RoundItem) => {
      const next = session?.current;
      if (!next || next.drill.id === before.drill.id || next.drill.input === 'arrange' || next.drill.input === 'tap') return;
      keeperRef.current?.focus({ preventScroll: true });
    },
    [session],
  );

  /**
   * 剛換到下一題：它的題目是聲音的話，接著念。
   * 只在點擊（或按鍵）的同步呼叫裡叫：上一題按完對錯、或按「下一題」的那一下。
   */
  const playNextPrompt = useCallback(() => {
    const next = session?.current;
    const text = next ? next.drill.say(next.question, 'prompt') : null;
    if (!next || !text) return;
    // 沒念出去（沒有語音）就不算播過：畫面不會寫「聽到了什麼？」。
    if (speak(text, next.drill.voice?.(next.question, 'prompt'))) setPrompted(next.question.qid);
  }, [session, speak]);

  /**
   * 使用者送出答案。這個函式是在點擊（或按鍵）的同步呼叫裡跑的：
   * 先判題、馬上發聲，寫入 IndexedDB 放在背景。順序不能換，iOS 才肯發聲。
   *
   * 自評的練習在「看答案」時已經念過，判完也已經推到下一題，所以這裡不再念。
   */
  const onAnswer = useCallback(
    (response: unknown) => {
      const item = session?.current;
      if (!session || !item || session.state.phase !== 'ask') return;
      const { saved } = session.answer(response);
      setRevealed(undefined);
      if (item.drill.selfRated) {
        // 自評的練習判完就已經到下一題了。
        holdKeyboard(item);
        playNextPrompt();
      } else if (settingsRef.current?.speakAnswer) speak(item.drill.say(item.question, 'answer'), item.drill.voice?.(item.question, 'answer'));
      saved.catch((error: unknown) => setSaveError(messageOf(error)));
      rerender(0);
    },
    [session, speak, holdKeyboard, playNextPrompt],
  );

  /**
   * 先播音再作答的練習按了「▶ 聽」。在點擊的同步呼叫裡：在這裡念題目。
   * 練習自己不碰語音，只通知一聲。
   */
  const onListen = useCallback((): boolean => {
    const item = session?.current;
    if (!session || !item || session.state.phase !== 'ask') return false;
    return speak(item.drill.say(item.question, 'prompt'), item.drill.voice?.(item.question, 'prompt'));
  }, [session, speak]);

  /**
   * 自評的練習按了「看答案」。同樣是在點擊的同步呼叫裡：在這裡念出正解。
   * 練習自己不碰語音，只通知一聲。
   */
  const onReveal = useCallback(() => {
    const item = session?.current;
    if (!session || !item || session.state.phase !== 'ask') return;
    setRevealed(item.question.qid);
    if (settingsRef.current?.speakAnswer) speak(item.drill.say(item.question, 'answer'), item.drill.voice?.(item.question, 'answer'));
  }, [session, speak]);

  const onNext = useCallback(() => {
    const item = session?.current;
    if (!session || !item || session.state.phase !== 'feedback') return;
    session.next();
    holdKeyboard(item);
    playNextPrompt();
    rerender(0);
  }, [session, holdKeyboard, playNextPrompt]);

  const onMark = useCallback(
    (index: number, mark: Status) => {
      if (!session) return;
      session.mark(index, mark).catch((error: unknown) => setSaveError(messageOf(error)));
      rerender(0);
    },
    [session],
  );

  // 回饋時按 Enter 就是下一題。鍵盤可以一路打下去，手機的鍵盤也不用收。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.isComposing || event.repeat) return;
      if (session?.state.phase !== 'feedback') return;
      event.preventDefault();
      onNext();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [session, onNext]);

  if (stage.kind === 'loading') {
    return (
      <div class="page">
        <p class="empty">出題中…</p>
      </div>
    );
  }

  if (stage.kind === 'error') {
    return (
      <div class="page">
        <header class="topbar">
          <a class="back" href={hashFor([lang])}>
            ‹ 返回
          </a>
        </header>
        <p class="notice bad">{stage.message}</p>
      </div>
    );
  }

  // 今天的路的第一步：做完之後往哪裡走。
  const onPath = query.path !== undefined;
  const back = backOf(query);
  const suggestion = suggestFor(settings?.schedule ?? {}, toDay(clock.now()));
  const textHref = onPath && stage.pack.def.files.text !== undefined ? hashFor([lang, 'today'], backQuery(back)) : undefined;
  const path: PathNext | undefined = onPath
    ? {
        textHref,
        textIsMain: textHref !== undefined && (back !== undefined || (!suggestion.flex && suggestion.lang === lang)),
        exit: back !== undefined ? backLink(lang, back, stage.pack.def.name) : { href: hashFor([]), label: '首頁' },
      }
    : undefined;
  // 不是今天的路的一輪：預設回語言首頁；從計畫頁點「去練」進來的回計畫頁。
  const home = backLink(lang, back === 'plan' ? 'plan' : 'lang', stage.pack.def.name);

  if (stage.kind === 'empty') {
    return (
      <div class="page">
        <header class="topbar">
          <a class="back" href={path ? path.exit.href : home.href}>
            ‹ {path ? path.exit.label : home.label}
          </a>
        </header>
        <p class="empty">
          {stage.request.kind !== 'due'
            ? '這個範圍裡沒有可以出的題目。'
            : stage.pack.meta.review?.afterText === true
              ? // 新題要等它出自的那一篇聽讀過的語言（英文）：沒有題目多半是因為還沒聽讀，寫明要做什麼。
                '今天沒有到期的題目。一篇聽讀過之後，隔天起那一篇的新題才會進來。'
              : '今天沒有到期的題目，目前這一段也沒有還沒練過的。'}
        </p>
        {path ? (
          <PathButtons path={path} />
        ) : (
          <a class="btn" href={home.href}>
            回{home.label}
          </a>
        )}
      </div>
    );
  }

  const active = stage.session;
  const state = active.state;

  if (state.phase === 'summary') {
    return (
      <Summary
        pack={stage.pack}
        session={active}
        saveError={saveError}
        path={path}
        home={home}
        onMark={onMark}
        onRetest={() =>
          void start({
            kind: 'retest',
            items: active.wrongItems(),
            label: active.source === 'retest' ? active.scopeLabel : `重測 · ${active.scopeLabel}`,
          })
        }
        onAgain={() => void start(requestFromQuery(query))}
      />
    );
  }

  const item = active.current;
  if (!item) return null;
  const View = item.drill.render;
  const verdict = state.phase === 'feedback' ? active.answers[state.index]?.verdict : undefined;
  const last = isRoundComplete(state);
  const answerShown = state.phase === 'ask' && revealed === item.question.qid;
  // 這一題的題目是聲音：沒有語音的時候要另外說明怎麼辦。
  const audioPrompt = item.drill.say(item.question, 'prompt') !== null;
  // 新題第一次答錯：不算弱，這一輪最後再問一次。再問的那幾題排在原本的題目後面。
  const freshMiss = state.phase === 'feedback' && state.results[state.index]?.fresh === true;
  const askingAgain = state.index >= state.base;
  // 自評的練習沒有回饋畫面：按完對錯就到下一題了。上一題是新題又按了「錯」的話，
  // 說明放在這一題上面，不然只會看到題數默默多了一題。
  const previousFreshMiss =
    state.phase === 'ask' &&
    state.results[state.index - 1]?.fresh === true &&
    active.itemAt(state.index - 1)?.drill.selfRated === true;

  return (
    <div class="page round">
      <header class="topbar">
        <a class="back" href={path ? path.exit.href : home.href} aria-label="離開這一輪">
          ‹ 離開
        </a>
        <span class="title round-label">{active.scopeLabel}</span>
        <span class="side round-count" aria-label={`第 ${state.index + 1} 題，共 ${state.total} 題`}>
          {state.index + 1}／{state.total}
        </span>
      </header>
      <main class="stack">
        {previousFreshMiss && <p class="notice">上一題是新題，第一次不算。這一輪的最後會再問一次。</p>}
        {askingAgain && <p class="muted small round-again">剛剛的新題，再問一次。</p>}
        {/* key 用 drill：同一種練習連著出時沿用同一個畫面（輸入框不重建），換練習才重建。 */}
        <View
          key={item.drill.id}
          q={item.question}
          phase={state.phase}
          verdict={verdict}
          onAnswer={onAnswer}
          onReveal={onReveal}
          onListen={onListen}
          promptPlayed={prompted === item.question.qid}
        />
        {answerShown && (
          <div class="row">
            <button
              type="button"
              class="btn icon"
              aria-label="再念一次"
              onClick={() => speak(item.drill.say(item.question, 'answer'), item.drill.voice?.(item.question, 'answer'))}
            >
              🔊
            </button>
          </div>
        )}
        {state.phase === 'feedback' && (
          <div class="row">
            <button
              type="button"
              class="btn icon"
              aria-label="再念一次"
              onClick={() => speak(item.drill.say(item.question, 'answer'), item.drill.voice?.(item.question, 'answer'))}
            >
              🔊
            </button>
            <button type="button" class="btn pri wide" onClick={onNext}>
              {last ? '看結算' : '下一題'}
            </button>
          </div>
        )}
        {freshMiss && <p class="notice">這是新題，第一次不算。這一輪的最後會再問一次。</p>}
        {silent === 'no-voice' && !audioPrompt && (
          <p class="notice">
            這台裝置沒有{stage.pack.def.name}語音，所以沒有念出來。可以到系統設定下載語音，或在
            <a href={hashFor(['settings'])}>設定</a>關掉「答完念一次正解」。
          </p>
        )}
        {silent === 'no-voice' && audioPrompt && (
          <p class="notice">
            這台裝置沒有{stage.pack.def.name}語音，所以聽不到這一題。可以到系統設定下載語音；在那之前按「看答案」用看的。
          </p>
        )}
        {/* 題目是聲音的練習，瀏覽器不能念的話整題都聽不到，所以也要說；其他練習只是少念一次正解，不說。 */}
        {silent === 'unsupported' && audioPrompt && <p class="notice">這個瀏覽器不能念出聲音，所以聽不到這一題。按「看答案」用看的。</p>}
        {saveError && <p class="notice bad">這一題沒有存成功：{saveError}</p>}
      </main>
      {/* 換練習時暫時接住焦點，手機的鍵盤才不會收起來。看不見，也不在 Tab 順序裡。 */}
      <input ref={keeperRef} class="round-keeper" type="text" tabIndex={-1} aria-hidden="true" autocomplete="off" autocorrect="off" autocapitalize="off" />
    </div>
  );
}

/** 今天的路的第一步做完之後往哪裡走。 */
interface PathNext {
  /** 聽今天這一篇的網址。這個語言沒有文章就沒有。 */
  textHref: string | undefined;
  /** 接第二步是不是主要的按鈕。首頁的彈性日只有第一步，所以不是；從語言首頁開始的一律是。 */
  textIsMain: boolean;
  /** 離開、今天先到這裡回哪裡：從首頁開始的回首頁，從語言首頁開始的回那個語言，從計畫頁開始的回計畫頁。 */
  exit: { href: string; label: string };
}

/** 今天的路：第一步之後的兩顆按鈕。每個畫面只有一顆主要的。 */
function PathButtons({ path, children }: { path: PathNext; children?: ComponentChildren }) {
  const home = path.exit.href;
  if (path.textHref !== undefined && path.textIsMain) {
    return (
      <div class="stack">
        <a class="btn pri" href={path.textHref}>
          接著聽今天這一篇
        </a>
        {children}
        <a class="btn" href={home}>
          今天先到這裡
        </a>
      </div>
    );
  }
  return (
    <div class="stack">
      <a class="btn pri" href={home}>
        今天先到這裡
      </a>
      {children}
      {path.textHref !== undefined && (
        <a class="btn" href={path.textHref}>
          接著聽一篇
        </a>
      )}
    </div>
  );
}

interface SummaryProps {
  pack: LoadedPack;
  session: RoundSession;
  saveError: string | undefined;
  /** 這一輪是今天的路的第一步。 */
  path: PathNext | undefined;
  /** 不是今天的路的一輪，做完回哪裡：語言首頁，或從計畫頁進來的回計畫頁。 */
  home: { href: string; label: string };
  onMark(index: number, mark: Status): void;
  onRetest(): void;
  onAgain(): void;
}

function Summary({ pack, session, saveError, path, home, onMark, onRetest, onAgain }: SummaryProps) {
  // 分數只算不是新題的。新題另外一行：第一次見面答不出來不算弱。
  const { correct, total } = roundScore(session.state);
  const fresh = newItemScore(session.state);
  const wrong = session.wrongItems().length;
  // 整輪都是只用按的自評題（聽懂、說出口）：沒有「打錯字」這回事。說法照這一輪出的是哪一種題：
  // 聽得懂就好的（read 那一軸）是聽懂了沒，要會用的（say 那一軸）是說出來了沒。
  const tapOnly = session.items.every((item) => item.drill.input === 'tap');
  const heardOnly = session.items.every((item) => item.drill.axis === 'read');
  const saidOnly = session.items.every((item) => item.drill.axis === 'say');
  const relabelHint = !tapOnly
    ? '打錯字的可以改標「會」，猜對的可以改標「弱」。'
    : heardOnly
      ? '按錯的可以在這裡改：聽懂的標「會」，沒聽懂的標「弱」。'
      : saidOnly
        ? '按錯的可以在這裡改：說出來的標「會」，沒說出來的標「弱」。'
        : '按錯的可以在這裡改：說出來、聽懂的標「會」，沒有的標「弱」。';
  const headingRef = useRef<HTMLHeadingElement>(null);
  const textLang = pack.def.speech.locale.split('-')[0];

  useLayoutEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div class="page">
      <header class="topbar">
        <a class="back" href={path ? path.exit.href : home.href}>
          ‹ {path ? path.exit.label : home.label}
        </a>
        <span class="title round-label">{session.scopeLabel}</span>
      </header>
      <main class="stack">
        {path && <p class="notice good">今天算數了。</p>}
        <section class="card summary-score">
          {total > 0 ? (
            <h1 ref={headingRef} tabIndex={-1} class="summary-number" aria-label={`這一輪答對 ${correct} 題，共 ${total} 題`}>
              {correct}／{total}
            </h1>
          ) : (
            <h1 ref={headingRef} tabIndex={-1} class="summary-number" aria-label={`這一輪都是新題，共 ${fresh.total} 題`}>
              新題 {fresh.total} 題
            </h1>
          )}
          {fresh.total > 0 && (
            <p class="muted small">
              {total > 0 && `另外有新題 ${fresh.total} 題，不算在上面：`}第一次就會 {fresh.first} 題
              {fresh.later > 0 && `，再問一次會了 ${fresh.later} 題`}。
            </p>
          )}
          <p class="muted small">{relabelHint}</p>
        </section>

        <div class="list">
          {/* 一題一列。新題再問過的，列的是再問的那一次。 */}
          {finalResults(session.state).map((result) => {
            const item = session.itemAt(result.index);
            const record = session.answers[result.index];
            if (!item || !record) return null;
            const { prompt, answer } = item.drill.summarize(item.question);
            const ok = effectiveOk(result);
            return (
              <div key={result.itemId} class="list-row summary-row">
                <span class={`summary-mark ${ok ? 'ok' : 'bad'}`} aria-hidden="true">
                  {ok ? '✓' : '✗'}
                </span>
                <div class="grow">
                  <p class="summary-prompt">{prompt}</p>
                  <p class="summary-answer de" lang={textLang}>
                    {answer}
                  </p>
                  {result.isNew && <p class="muted small">{result.again ? '新題，第一次不會，這是再問的那一次' : '新題'}</p>}
                  {/* 自評的練習可以用說的，沒打字不算沒作答。 */}
                  {!result.ok && (record.typed.trim() !== '' || !item.drill.selfRated) && (
                    <p class="muted small">你打的：{record.typed.trim() === '' ? '（沒有作答）' : record.typed}</p>
                  )}
                </div>
                <div class="seg status" role="group" aria-label={`${prompt} 的標記`}>
                  <button type="button" class="is-weak" aria-pressed={!ok} onClick={() => onMark(result.index, 'weak')}>
                    弱
                  </button>
                  <button type="button" class="is-known" aria-pressed={ok} onClick={() => onMark(result.index, 'known')}>
                    會
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {saveError && <p class="notice bad">標記沒有存成功：{saveError}</p>}

        {path ? (
          <PathButtons path={path}>
            {wrong > 0 && (
              <button type="button" class="btn" onClick={onRetest}>
                只重測錯題（{wrong} 題）
              </button>
            )}
          </PathButtons>
        ) : (
          <div class="stack">
            {wrong > 0 && (
              <button type="button" class="btn pri" onClick={onRetest}>
                只重測錯題（{wrong} 題）
              </button>
            )}
            <button type="button" class={wrong > 0 ? 'btn' : 'btn pri'} onClick={onAgain}>
              再一輪
            </button>
            <a class="btn" href={home.href}>
              回{home.label}
            </a>
          </div>
        )}
      </main>
    </div>
  );
}
