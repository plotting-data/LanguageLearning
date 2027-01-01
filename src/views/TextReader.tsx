import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { TextItem, TextLine } from '../content/schema/shared';
import { tokenizeLine, type GlossHit, type TextToken } from '../core/gloss';
import { advanceRole, defaultRole, speakersOf, startRole, voiceSlots } from './roleplay.logic';
import { spokenText, uncoveredPart } from './textpath.logic';
import './views.css';

// 文章的讀與聽。四種模式：
//   read    讀：每行可播、可連播；點一個字看註解。
//   listen  聽：原文先遮住，連播時標出念到哪一行。
//   retell  重述：隱藏原文，只給關鍵字。
//   speak   你來說：對方的台詞自動播，我的台詞只給中文（對話才有）。
// 沒有計時，也不批改；不出題、不寫作答紀錄。播音由外面傳進來的 callback 負責。
// 會播音的那一塊（行列表、你來說）從畫面上拿掉時會通知外面停，所以不會有「聽得到、但畫面上找不到停止鍵」的時候。
//
// 讀和聽的最下面有一顆「讀完了」「聽完了」：按了才通知外面記一筆（onDone）。只是點開看一眼不算。
// 今天的路（TextPath.tsx）把這裡的幾塊接成一步一步，所以 LineRow、IntroLines、Retell、Roleplay 也給它用。
//
// 文章有寫大意（intro）的話，讀的時候最上面多一塊收著的「大意」：只是讓內容看得到，不記錄任何東西。
// 這一篇配的站外影片不放在這裡：它在今天的路第三步出現，也列在語言首頁的「網路上的資源」。

export const TEXT_MODES = ['read', 'listen', 'retell', 'speak'] as const;
export type TextMode = (typeof TEXT_MODES)[number];

export function isTextMode(value: unknown): value is TextMode {
  return (TEXT_MODES as readonly unknown[]).includes(value);
}

const MODE_LABEL: Record<TextMode, string> = { read: '讀', listen: '聽', retell: '重述', speak: '你來說' };

export interface PlayHandlers {
  /** 第 index 句開始念了。 */
  line(index: number): void;
  /** 全部念完了。 */
  done(): void;
}

/** 一篇文章加上播音與查字的 callback：每一塊都要的東西。 */
export interface ReaderCore {
  /** 文章是哪個語言（de、es…）。 */
  lang: string;
  text: TextItem;
  /** 查一個字：這一行切出來的 tokens，和點的是第幾個。對得到的是基礎字表和題庫的名詞、動詞。 */
  gloss(tokens: readonly TextToken[], at: number): GlossHit[];
  /** 使用者點開了一個字的註解。外面要記點字紀錄就接這個；檢視自己不存。 */
  onLookup?(tokens: readonly TextToken[], at: number): void;
  /** 念一句。要在點擊的同步呼叫裡叫。voice 是對話裡第幾個說話者（只有 cast 開著時才會給）。 */
  onSpeak(text: string, voice?: number): void;
  /** 連播：照順序念這幾句。要在點擊的同步呼叫裡叫。voices 是每一句各是第幾個說話者（只有 cast 開著時才會給）。 */
  onPlayAll(texts: readonly string[], on: PlayHandlers, voices?: readonly (number | undefined)[]): void;
  onStop(): void;
  /**
   * 這個語言的對話每個人一個聲音（語言包有列其他說話者的聲音，例如英文）：念一行時多告訴外面是第幾個說話者。
   * 檢視只知道「第幾個」，哪個聲音由外面決定。沒給就是每一行同一個聲音，呼叫外面的方式和原本一模一樣。
   */
  cast?: boolean | undefined;
  /**
   * 這個語言沒有逐字的註解（語言包沒有詞條，例如英文）：點一行看到的是那一行的中文和說明。
   * 畫面就不說「這個字沒有個別的註解」，每一個字都沒有，說了只是干擾。沒給就是有逐字的註解。
   */
  glossless?: boolean | undefined;
}

export interface TextReaderProps extends ReaderCore {
  mode: TextMode;
  /** 換模式的網址。 */
  modeHref(mode: TextMode): string;
  /** 按了「讀完了」或「聽完了」。沒給就不顯示那顆按鈕。 */
  onDone?(mode: 'read' | 'listen'): void;
  /** 今天已經記過的：讀、聽。按鈕會換成一行字。 */
  doneToday?: readonly ('read' | 'listen')[];
}

/** 這一行是第幾個說話者的聲音。旁白、或這個語言不分聲音，就沒有。 */
export function lineVoice(
  props: { cast?: boolean | undefined; text: { lines: readonly { speaker?: string | undefined }[]; role?: string | undefined } },
  line: { speaker?: string | undefined },
): number | undefined {
  if (props.cast !== true || line.speaker === undefined) return undefined;
  return voiceSlots(props.text.lines, props.text.role).get(line.speaker);
}

/** 念一行。每個人一個聲音的語言多帶「第幾個說話者」；其他語言照舊只給字。 */
export function speakLine(props: ReaderCore, line: TextLine): void {
  if (props.cast === true) props.onSpeak(spokenText(line), lineVoice(props, line));
  else props.onSpeak(spokenText(line));
}

/** 連播幾行。每個人一個聲音的語言多帶每一行是第幾個說話者；其他語言照舊。 */
export function playLines(props: ReaderCore, lines: readonly TextLine[], on: PlayHandlers): void {
  const texts = lines.map(spokenText);
  if (props.cast === true) props.onPlayAll(texts, on, lines.map((line) => lineVoice(props, line)));
  else props.onPlayAll(texts, on);
}

/** 這篇能不能「你來說」：要是對話，而且至少兩個說話者。 */
export function canRoleplay(text: TextItem): boolean {
  return text.kind === 'dialogue' && speakersOf(text.lines).length >= 2;
}

/**
 * 會播音的那一塊從畫面上拿掉時（換模式、把原文蓋回去、換文章），通知外面停。
 * 換模式只是網址的 mode 變了，整個畫面不會卸載；不在這裡停的話，聲音會把整篇念完，
 * 而新的畫面上不一定有地方可以按停止。
 * 用 layout effect：它的收尾在拿掉的當下就跑，一般的 effect 會晚一點。
 */
export function useStopWhenRemoved(onStop: () => void): void {
  const latest = useRef(onStop);
  latest.current = onStop;
  useLayoutEffect(() => () => latest.current(), []);
}

// ───────── 一行 ─────────

/**
 * 緊跟在一個字後面、還沒遇到空白之前的標點（句號、逗號、問號…）。
 * 法文的 ? ! ; : 前面是一個不換行的空白（U+00A0、U+202F）：連那個空白一起算，
 * 不然它留在不換行的那一組外面，而字是一顆按鈕，瀏覽器可以在按鈕和它之間換行，問號就自己掉到下一行。
 * （\S 不含這兩種空白，所以要另外寫。）
 */
function trailingMarks(token: { text: string; word: boolean } | undefined): string {
  if (!token || token.word) return '';
  return /^[\u00a0\u202f]?\S+/.exec(token.text)?.[0] ?? '';
}

interface LineRowProps {
  lang: string;
  line: TextLine;
  index: number;
  /** 顯示原文；false 是遮住。 */
  shown: boolean;
  /** 原文下面一直顯示中文。 */
  withZh: boolean;
  playing: boolean;
  /** 選了這一行的第幾個字；沒選是 null。 */
  selected: number | null;
  onSelect(token: number | null): void;
  onReveal(): void;
  onPlay(): void;
  gloss: ReaderCore['gloss'];
  /** 沒給就不通知（只聽的那一步，點字沒有作用）。 */
  onLookup?: ReaderCore['onLookup'];
  /** 單獨念一個字。有給的話，和英文長得像的字旁邊多一顆「聽這個字」。要在點擊的同步呼叫裡叫。 */
  onSay?: ((text: string) => void) | undefined;
  /** 播這一行的按鈕叫什麼。沒給就是「播第 N 句」。 */
  playLabel?: string | undefined;
  /** 這個語言沒有逐字的註解：不說「這個字沒有個別的註解」。 */
  glossless?: boolean | undefined;
}

export function LineRow({ lang, line, index, shown, withZh, playing, selected, onSelect, onReveal, onPlay, gloss, onLookup, onSay, playLabel, glossless }: LineRowProps) {
  const tokens = tokenizeLine(line.text);
  const word = selected !== null ? tokens[selected]?.text : undefined;
  const hits = selected !== null && word !== undefined ? gloss(tokens, selected) : [];
  // 沒有個別註解的是哪一段：整個字都沒查到就是整個字；拆開查的字（l'addition）是沒查到的那一段。
  const missing =
    word === undefined ? '' : hits.length === 0 ? word : hits.every((hit) => hit.part !== undefined) ? uncoveredPart(word, hits.map((hit) => hit.part as string)) : '';
  const ref = useRef<HTMLLIElement>(null);

  // 連播念到這一行時，把它捲進畫面。
  useEffect(() => {
    if (playing) ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, [playing]);

  return (
    <li ref={ref} class={`tline${playing ? ' playing' : ''}`} aria-current={playing ? 'true' : undefined}>
      {line.speaker !== undefined && (
        <span class="tspeaker" aria-label={`說話者 ${line.speaker}`}>
          {line.speaker}
        </span>
      )}
      <div class="tbody">
        {shown ? (
          <p class="ttext" lang={lang}>
            {tokens.map((token, i) => {
              // 字後面緊跟著的標點和它綁在一起，才不會只有一個句號掉到下一行。
              if (token.word) {
                return (
                  <span key={i} class="tgroup">
                    <button
                      type="button"
                      class={`tword${selected === i ? ' sel' : ''}`}
                      aria-pressed={selected === i}
                      onClick={() => {
                        // 點開才算查了這個字；再點一次是收起來。
                        if (selected !== i) onLookup?.(tokens, i);
                        onSelect(selected === i ? null : i);
                      }}
                    >
                      {token.text}
                    </button>
                    {trailingMarks(tokens[i + 1])}
                  </span>
                );
              }
              return i > 0 && tokens[i - 1]?.word ? token.text.slice(trailingMarks(token).length) : token.text;
            })}
          </p>
        ) : (
          <button type="button" class="tmask" onClick={onReveal}>
            顯示第 {index + 1} 句
          </button>
        )}
        {shown && word !== undefined && (
          <div class="tgloss" role="status">
            {hits.map((hit) => (
              <p key={`${hit.itemId}:${hit.part ?? ''}`} class="hit">
                {hit.part !== undefined && (
                  <span class="tpart" lang={lang}>
                    {hit.part}
                  </span>
                )}
                <span class="lemma" lang={lang}>
                  {hit.lemma}
                </span>
                {hit.zh}
                {hit.info !== undefined && <span class="view-note">（{hit.info}）</span>}
                {hit.note !== undefined && <span class="view-note"> {hit.note}</span>}
                {hit.alike !== undefined && (
                  <span class="talike">
                    像英文的 {hit.alike}，念法不一樣。
                    {onSay && (
                      <button type="button" class="say small" aria-label={`聽 ${hit.part ?? word} 怎麼念`} onClick={() => onSay(hit.part ?? word)}>
                        ▶
                      </button>
                    )}
                  </span>
                )}
              </p>
            ))}
            {missing !== '' && glossless !== true && <p class="view-note">「{missing}」沒有個別的註解，看整句的意思：</p>}
            <p class="tzh">{line.zh}</p>
            {line.spoken !== undefined && <p class="tzh">口語：{line.spoken}</p>}
            {line.note !== undefined && <p class="tzh">備註：{line.note}</p>}
          </div>
        )}
        {shown && word === undefined && withZh && <p class="tzh">{line.zh}</p>}
      </div>
      <button type="button" class="say small" aria-label={playLabel ?? `播第 ${index + 1} 句`} onClick={onPlay}>
        ▶
      </button>
    </li>
  );
}

// ───────── 大意 ─────────

/** 大意：那一段前面先讀的幾句話。每行可以聽、可以點字看註解。 */
export function IntroLines({ props, withZh }: { props: ReaderCore; withZh: boolean }) {
  const lines = props.text.intro ?? [];
  const [selected, setSelected] = useState<{ line: number; token: number } | null>(null);
  return (
    <ol class="tlines" aria-label="大意">
      {lines.map((line, index) => (
        <LineRow
          key={index}
          lang={props.lang}
          line={line}
          index={index}
          shown
          withZh={withZh}
          playing={false}
          selected={selected?.line === index ? selected.token : null}
          onSelect={(token) => setSelected(token === null ? null : { line: index, token })}
          onReveal={() => undefined}
          onPlay={() => props.onSpeak(spokenText(line))}
          gloss={props.gloss}
          glossless={props.glossless}
          onLookup={props.onLookup}
          onSay={props.onSpeak}
          playLabel={`播大意第 ${index + 1} 句`}
        />
      ))}
    </ol>
  );
}

// ───────── 讀、聽 ─────────

function Lines({ props, masked }: { props: ReaderCore; masked: boolean }) {
  const lines = props.text.lines;
  const [selected, setSelected] = useState<{ line: number; token: number } | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  // 聽的時候個別打開的行。
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(new Set());
  // 讀：全部顯示中文。聽：全部顯示原文。
  const [all, setAll] = useState(false);
  useStopWhenRemoved(props.onStop);

  const playAll = () => {
    playLines(props, lines, { line: setPlaying, done: () => setPlaying(null) });
  };
  const stop = () => {
    props.onStop();
    setPlaying(null);
  };
  const playOne = (index: number) => {
    setPlaying(null);
    speakLine(props, lines[index] as TextLine);
  };

  return (
    <>
      <div class="row">
        <button type="button" class="btn pri wide" onClick={playAll}>
          ▶ 連播
        </button>
        <button type="button" class="btn" onClick={stop}>
          ■ 停止
        </button>
        <button type="button" class="btn" aria-pressed={all} onClick={() => setAll(!all)}>
          {masked ? '顯示原文' : '顯示中文'}
        </button>
      </div>
      {/* 大意只在看得到原文的時候放：聽的時候原文是遮住的。收著，要看才打開。 */}
      {!masked && props.text.intro !== undefined && (
        <details class="scopes">
          <summary class="list-row">
            <span class="grow">大意</span>
            <span class="muted small">{props.text.intro.length} 句</span>
          </summary>
          <IntroLines props={props} withZh={all} />
        </details>
      )}
      <ol class="tlines">
        {lines.map((line, index) => (
          <LineRow
            key={index}
            lang={props.lang}
            line={line}
            index={index}
            shown={!masked || all || revealed.has(index)}
            withZh={!masked && all}
            playing={playing === index}
            selected={selected?.line === index ? selected.token : null}
            onSelect={(token) => setSelected(token === null ? null : { line: index, token })}
            onReveal={() => setRevealed(new Set([...revealed, index]))}
            onPlay={() => playOne(index)}
            gloss={props.gloss}
            glossless={props.glossless}
            onLookup={props.onLookup}
            onSay={masked ? undefined : props.onSpeak}
          />
        ))}
      </ol>
    </>
  );
}

// ───────── 重述 ─────────

export function Retell({ props }: { props: ReaderCore }) {
  const [shown, setShown] = useState(false);
  const keywords = props.text.keywords ?? [];
  return (
    <>
      <p class="view-note">先讀或聽過一遍。然後不看原文，只看關鍵字，用自己的話把這一篇說一次。站不批改；說完再打開原文對照。</p>
      {keywords.length > 0 ? (
        <p class="keywords" lang={props.lang} aria-label="關鍵字">
          {keywords.map((keyword) => (
            <span key={keyword}>{keyword}</span>
          ))}
        </p>
      ) : (
        <p class="notice">這一篇還沒有關鍵字，就看著標題說。</p>
      )}
      <p class="view-note">這一篇有 {props.text.lines.length} 行。</p>
      <div class="row">
        <button type="button" class="btn wide" aria-pressed={shown} onClick={() => setShown(!shown)}>
          {shown ? '把原文蓋回去' : '顯示原文'}
        </button>
      </div>
      {shown && <Lines props={props} masked={false} />}
    </>
  );
}

// ───────── 你來說 ─────────

/** onFinished：今天的路用。說完一輪之後，主要的按鈕變成「做完了」。 */
export function Roleplay({ props, onFinished }: { props: ReaderCore; onFinished?: () => void }) {
  const lines = props.text.lines;
  const speakers = speakersOf(lines);
  const [me, setMe] = useState(defaultRole(lines, props.text.role) ?? '');
  // 現在選的這個人的台詞有寫情境（cue）：輪到自己時顯示的是「這一句要做什麼」，不是中文翻譯。
  // 看的是選的那個人：英文的對話只替使用者當的那個人寫情境，換成當對方時看到的是中文。
  const cued = lines.some((line) => line.speaker === me && line.cue !== undefined);
  // 現在停在哪一行等我說。null 是還沒開始；等於行數是說完了。
  const [at, setAt] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const currentRef = useRef<HTMLLIElement>(null);
  useStopWhenRemoved(props.onStop);

  useEffect(() => {
    currentRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [at]);

  /** 自動播對方的台詞和旁白。 */
  const play = (from: number, to: number) => {
    const part = lines.slice(from, to);
    if (part.length === 0) return;
    playLines(props, part, { line: (i) => setPlaying(from + i), done: () => setPlaying(null) });
  };

  const start = () => {
    const step = startRole(lines, me);
    setAt(step.at);
    setRevealed(false);
    setPlaying(null);
    play(step.auto.from, step.auto.to);
  };
  const reveal = () => {
    if (at === null || at >= lines.length) return;
    setRevealed(true);
    setPlaying(null);
    speakLine(props, lines[at] as TextLine);
  };
  const next = () => {
    if (at === null) return;
    const step = advanceRole(lines, me, at);
    setAt(step.at);
    setRevealed(false);
    setPlaying(null);
    play(step.auto.from, step.auto.to);
  };
  const reset = () => {
    props.onStop();
    setAt(null);
    setRevealed(false);
    setPlaying(null);
  };

  if (at === null) {
    return (
      <>
        <p class="view-note">
          {cued
            ? '選自己是誰。對方的台詞會自動播出來；輪到自己時只給情境，先說出來，再按「看答案」。'
            : '選自己是誰。對方的台詞會自動播出來；輪到自己時只給中文，先說出來，再按「看答案」。'}
        </p>
        <div class="row">
          <span>我是</span>
          <div class="seg" role="group" aria-label="我是哪個說話者">
            {speakers.map((speaker) => (
              <button key={speaker} type="button" aria-pressed={me === speaker} onClick={() => setMe(speaker)}>
                {speaker}
              </button>
            ))}
          </div>
        </div>
        <div class="row">
          <button type="button" class="btn pri wide" onClick={start}>
            開始
          </button>
        </div>
      </>
    );
  }

  const finished = at >= lines.length;
  const mine = finished ? undefined : lines[at];

  return (
    <>
      <ol class="tlines" aria-label="對話">
        {lines.slice(0, at).map((line, index) => (
          <li key={index} class={`tline${playing === index ? ' playing' : ''}`}>
            {line.speaker !== undefined && <span class={`tspeaker${line.speaker === me ? ' me' : ''}`}>{line.speaker}</span>}
            <div class="tbody">
              <p class="ttext" lang={props.lang}>
                {line.text}
              </p>
            </div>
          </li>
        ))}
        {mine !== undefined && (
          <li ref={currentRef} class="tline mine" aria-current="true">
            <span class="tspeaker me">{mine.speaker}</span>
            <div class="tbody">
              <p>{mine.cue ?? mine.zh}</p>
              {revealed && (
                <p class="ttext" lang={props.lang}>
                  {mine.text}
                </p>
              )}
              {/* 題目是情境的那一行：看答案時才看到中文。 */}
              {revealed && mine.cue !== undefined && <p class="tzh">{mine.zh}</p>}
            </div>
          </li>
        )}
      </ol>
      {finished ? (
        <>
          <p class="notice good">這一輪說完了。</p>
          <div class="row">
            {onFinished && (
              <button type="button" class="btn pri wide" onClick={onFinished}>
                做完了
              </button>
            )}
            <button type="button" class={onFinished ? 'btn' : 'btn pri wide'} onClick={start}>
              再一次
            </button>
            <button type="button" class="btn" onClick={reset}>
              換一個角色
            </button>
          </div>
        </>
      ) : (
        <div class="row">
          {revealed ? (
            <button type="button" class="btn pri wide" onClick={next}>
              下一句
            </button>
          ) : (
            <button type="button" class="btn pri wide" onClick={reveal}>
              看答案
            </button>
          )}
          <button type="button" class="btn" onClick={reset}>
            重來
          </button>
        </div>
      )}
    </>
  );
}

// ───────── 外框：模式切換 ─────────

export function TextReader(props: TextReaderProps) {
  const roleplay = canRoleplay(props.text);
  // 網址指定了「你來說」但這篇不是對話：當成讀。
  const mode: TextMode = props.mode === 'speak' && !roleplay ? 'read' : props.mode;
  const modes = TEXT_MODES.filter((m) => m !== 'speak' || roleplay);
  // 換文章或換模式時，裡面的狀態（念到哪、開了哪一行）重來。
  const key = `${props.text.id}:${mode}`;

  return (
    <div class="stack">
      <nav class="chips" aria-label="模式">
        {modes.map((m) => (
          <a key={m} class="chip-link" href={props.modeHref(m)} aria-current={mode === m ? 'true' : undefined}>
            {MODE_LABEL[m]}
          </a>
        ))}
      </nav>
      {mode === 'read' && <Lines key={key} props={props} masked={false} />}
      {mode === 'listen' && <Lines key={key} props={props} masked />}
      {mode === 'retell' && <Retell key={key} props={props} />}
      {mode === 'speak' && <Roleplay key={key} props={props} />}
      {(mode === 'read' || mode === 'listen') && props.onDone && (
        <DoneRow mode={mode} done={props.doneToday?.includes(mode) === true} onDone={props.onDone} />
      )}
    </div>
  );
}

/** 「讀完了」「聽完了」：按了才記一筆。今天記過了就只寫一行字。 */
function DoneRow({ mode, done, onDone }: { mode: 'read' | 'listen'; done: boolean; onDone(mode: 'read' | 'listen'): void }) {
  const verb = mode === 'read' ? '讀' : '聽';
  if (done) return <p class="notice good">今天{verb}過這一篇了。</p>;
  return (
    <div class="row">
      <button type="button" class="btn wide" onClick={() => onDone(mode)}>
        {verb}完了
      </button>
    </div>
  );
}
