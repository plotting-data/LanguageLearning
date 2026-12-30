import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { TextItem, TextLine } from '../content/schema/shared';
import { tokenizeLine, type GlossHit } from '../core/gloss';
import { advanceRole, defaultRole, speakersOf, startRole } from './roleplay.logic';
import './views.css';

// 文章的讀與聽。四種模式：
//   read    讀：每行可播、可連播；點一個字看註解。
//   listen  聽：原文先遮住，連播時標出念到哪一行。
//   retell  重述：隱藏原文，只給關鍵字。
//   speak   你來說：對方的台詞自動播，我的台詞只給中文（對話才有）。
// 沒有計時，也不批改；不出題、不寫作答紀錄。播音由外面傳進來的 callback 負責。
// 會播音的那一塊（行列表、你來說）從畫面上拿掉時會通知外面停，所以不會有「聽得到、但畫面上找不到停止鍵」的時候。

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

export interface TextReaderProps {
  /** 文章是哪個語言（de、es…）。 */
  lang: string;
  text: TextItem;
  mode: TextMode;
  /** 換模式的網址。 */
  modeHref(mode: TextMode): string;
  /** 查一個字：題庫裡對得到的名詞、動詞。line 是它所在的那一行。 */
  gloss(word: string, line: string): GlossHit[];
  /** 念一句。要在點擊的同步呼叫裡叫。 */
  onSpeak(text: string): void;
  /** 連播：照順序念這幾句。要在點擊的同步呼叫裡叫。 */
  onPlayAll(texts: readonly string[], on: PlayHandlers): void;
  onStop(): void;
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
function useStopWhenRemoved(onStop: () => void): void {
  const latest = useRef(onStop);
  latest.current = onStop;
  useLayoutEffect(() => () => latest.current(), []);
}

// ───────── 一行 ─────────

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
  gloss: TextReaderProps['gloss'];
}

function LineRow({ lang, line, index, shown, withZh, playing, selected, onSelect, onReveal, onPlay, gloss }: LineRowProps) {
  const tokens = tokenizeLine(line.text);
  const word = selected !== null ? tokens[selected]?.text : undefined;
  const hits = word !== undefined ? gloss(word, line.text) : [];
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
            {tokens.map((token, i) =>
              token.word ? (
                <button key={i} type="button" class={`tword${selected === i ? ' sel' : ''}`} aria-pressed={selected === i} onClick={() => onSelect(selected === i ? null : i)}>
                  {token.text}
                </button>
              ) : (
                token.text
              ),
            )}
          </p>
        ) : (
          <button type="button" class="tmask" onClick={onReveal}>
            顯示第 {index + 1} 句
          </button>
        )}
        {shown && word !== undefined && (
          <div class="tgloss" role="status">
            {hits.length > 0 ? (
              hits.map((hit) => (
                <p key={hit.itemId} class="hit">
                  <span class="lemma" lang={lang}>
                    {hit.lemma}
                  </span>
                  {hit.zh}
                  {hit.info !== undefined && <span class="view-note">（{hit.info}）</span>}
                </p>
              ))
            ) : (
              <p class="view-note">題庫裡沒有「{word}」，看整句的意思：</p>
            )}
            <p class="tzh">{line.zh}</p>
            {line.note !== undefined && <p class="tzh">備註：{line.note}</p>}
          </div>
        )}
        {shown && word === undefined && withZh && <p class="tzh">{line.zh}</p>}
      </div>
      <button type="button" class="say small" aria-label={`播第 ${index + 1} 句`} onClick={onPlay}>
        ▶
      </button>
    </li>
  );
}

// ───────── 讀、聽 ─────────

function Lines({ props, masked }: { props: TextReaderProps; masked: boolean }) {
  const lines = props.text.lines;
  const [selected, setSelected] = useState<{ line: number; token: number } | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  // 聽的時候個別打開的行。
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(new Set());
  // 讀：全部顯示中文。聽：全部顯示原文。
  const [all, setAll] = useState(false);
  useStopWhenRemoved(props.onStop);

  const playAll = () => {
    props.onPlayAll(
      lines.map((line) => line.text),
      { line: setPlaying, done: () => setPlaying(null) },
    );
  };
  const stop = () => {
    props.onStop();
    setPlaying(null);
  };
  const playOne = (index: number) => {
    setPlaying(null);
    props.onSpeak((lines[index] as TextLine).text);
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
          />
        ))}
      </ol>
    </>
  );
}

// ───────── 重述 ─────────

function Retell({ props }: { props: TextReaderProps }) {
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

function Roleplay({ props }: { props: TextReaderProps }) {
  const lines = props.text.lines;
  const speakers = speakersOf(lines);
  const [me, setMe] = useState(defaultRole(lines) ?? '');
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
    const texts = lines.slice(from, to).map((line) => line.text);
    if (texts.length === 0) return;
    props.onPlayAll(texts, { line: (i) => setPlaying(from + i), done: () => setPlaying(null) });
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
    props.onSpeak((lines[at] as TextLine).text);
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
        <p class="view-note">選自己是誰。對方的台詞會自動播出來；輪到自己時只給中文，先說出來，再按「看答案」。</p>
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
              <p>{mine.zh}</p>
              {revealed && (
                <p class="ttext" lang={props.lang}>
                  {mine.text}
                </p>
              )}
            </div>
          </li>
        )}
      </ol>
      {finished ? (
        <>
          <p class="notice good">這一輪說完了。</p>
          <div class="row">
            <button type="button" class="btn pri wide" onClick={start}>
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
    </div>
  );
}
