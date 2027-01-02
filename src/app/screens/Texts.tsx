import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { hasPrivatePrefix } from '../../content/private';
import type { TextItem } from '../../content/schema/shared';
import { wordRefAt } from '../../core/coverage';
import { toDay } from '../../core/day';
import { buildGlossIndex, lookupAt, type GlossIndex, type TextToken } from '../../core/gloss';
import type { Day, LangId } from '../../core/types';
import { TextList, type TextBadge } from '../../views/TextList';
import { TextReader, isTextMode, type TextMode } from '../../views/TextReader';
import { backOf, backQuery } from '../back';
import { useApp } from '../context';
import { useLoad } from '../hooks';
import { hashFor } from '../router';
import { loadCoverage, loadGlossIndex } from '../services/coverage';
import { loadTextLogs, recordLookup, recordSeen } from '../services/reading';
import { useSpeaker } from '../speaker';
import { ViewPending, ViewShell } from './ViewShell';

// 文章的畫面：清單，以及一篇文章的讀、聽、重述、你來說。
// 把內容、點字註解的詞條、播音接到檢視。
// 會寫的只有兩種紀錄，都經過 services/reading.ts：
// - 讀聽紀錄：在讀或聽的最下面按了「讀完了」「聽完了」才記一筆（只是點開看一眼不算）。
// - 點字紀錄：點開一個字的註解時記下是哪一天，可理解度靠它知道哪些字還不會。
// 不出題、不寫作答紀錄。

const LIST_TITLE = '文章';

/** watchCloud：登入後在背景抓到新的不公開教材時跟著重載。清單要，正在讀的那一篇不要（讀到一半不換）。 */
function useTexts(lang: LangId, watchCloud = false) {
  const { content } = useApp();
  return useLoad(
    async () => {
      const pack = await content.load(lang);
      return { pack, texts: (await content.loadItems(lang, 'text')) as readonly TextItem[] };
    },
    [content, lang],
    watchCloud ? ['meta'] : [],
  );
}

export function TextsScreen({ lang }: { lang: LangId }) {
  const { storage, content } = useApp();
  const loaded = useTexts(lang, true);
  // 可理解度另外算：它還要等詞條和紀錄，清單不用等它，算好了標示才出現。
  const coverage = useLoad(() => loadCoverage({ storage, content }, lang), [storage, content, lang], ['packState', 'itemState', 'meta']);
  const badges = useMemo(() => {
    if (coverage.status !== 'ready' || coverage.value === undefined) return undefined;
    const map = new Map<string, TextBadge>();
    for (const [id, c] of coverage.value) map.set(id, { level: c.level, newWords: c.newWords.length });
    return map;
  }, [coverage]);
  if (loaded.status !== 'ready') return <ViewPending lang={lang} title={LIST_TITLE} state={loaded} />;
  const { pack, texts } = loaded.value;
  // 照類型分組只給「每一篇都標了類型」的語言（英文）。labels.sets 在德文是動詞的分組名：
  // 哪天有一篇德文的文章剛好標了同名的 sets，清單的分法也不會因此變。課堂的對話自己一組，不算在內。
  const sets = pack.meta.labels.sets;
  const own = texts.filter((text) => !hasPrivatePrefix(text.id));
  const kinds = sets !== undefined && own.length > 0 && own.every((text) => text.sets?.[0] !== undefined && text.sets[0] in sets) ? sets : undefined;
  return (
    <ViewShell lang={lang} title={LIST_TITLE} langName={pack.def.name}>
      <TextList
        texts={texts}
        hrefFor={(id) => hashFor([lang, 'text', id])}
        coverage={badges}
        isClass={hasPrivatePrefix}
        thisWeek={pack.lead[0]}
        glossless={pack.def.lexicon === undefined}
        kinds={kinds}
      />
    </ViewShell>
  );
}

const EMPTY_INDEX: GlossIndex = buildGlossIndex([]);

type OnLookup = (tokens: readonly TextToken[], at: number) => void;

export interface Gloss {
  /** 查一行裡的第幾個字。 */
  gloss(tokens: readonly TextToken[], at: number): ReturnType<typeof lookupAt>;
  /** 記一次點字。onError 是存不進去時要做的事；day 沒給就是現在這一天。 */
  recorder(onError: (message: string) => void, day?: Day): OnLookup;
}

/**
 * 點字註解：基礎字表加題庫的詞條索引。
 *
 * - 還在載的時候索引是空的，點字先只顯示整句中文；載好之後畫面自己換成註解。
 *   這段時間點的字先記著，等索引好了再寫點字紀錄：那時候才認得出這個字是誰。
 * - 詞條不完整（字表載不到、語言包沒有詞條）時，載到的部分照樣可以查，但不記點字：
 *   字表的字會被認成新字，記下去是錯的。
 */
export function useGloss(lang: LangId): Gloss {
  const { storage, content, clock } = useApp();
  const loaded = useLoad(() => loadGlossIndex(content, lang), [content, lang]);
  const lex = loaded.status === 'ready' ? loaded.value : undefined;
  const failed = loaded.status === 'error';
  /** 索引還沒好的時候點的字。 */
  const waiting = useRef<{ tokens: readonly TextToken[]; at: number; onError: (message: string) => void; day: Day }[]>([]);

  const write = useMemo(
    () => (index: GlossIndex, tokens: readonly TextToken[], at: number, onError: (message: string) => void, day: Day | undefined) => {
      const ref = wordRefAt(index, tokens, at);
      // 人名、地名和數字不算進可理解度，也就不用記。
      if (!ref || ref.skip) return;
      recordLookup(storage, clock, lang, ref.key, day).catch((error: unknown) => onError(error instanceof Error ? error.message : String(error)));
    },
    [storage, clock, lang],
  );

  // 換了語言或內容，還沒寫的那幾筆就不寫了：它們是照另一份詞條點的。
  useEffect(
    () => () => {
      waiting.current = [];
    },
    [content, lang],
  );

  useEffect(() => {
    if (lex === undefined && !failed) return;
    const queued = waiting.current;
    waiting.current = [];
    if (lex?.complete) for (const q of queued) write(lex.index, q.tokens, q.at, q.onError, q.day);
  }, [lex, failed, write]);

  return useMemo(
    () => ({
      gloss: (tokens, at) => lookupAt(lex?.index ?? EMPTY_INDEX, tokens, at),
      recorder: (onError, day) => (tokens, at) => {
        if (lex === undefined) {
          // 記下點的當下是哪一天：等索引好了才寫，日子不能跟著往後跑。
          if (!failed) waiting.current.push({ tokens, at, onError, day: day ?? toDay(clock.now()) });
          return;
        }
        if (lex.complete) write(lex.index, tokens, at, onError, day);
      },
    }),
    [lex, failed, write, clock],
  );
}

export function TextScreen({ lang, id, query }: { lang: LangId; id: string; query: Readonly<Record<string, string>> }) {
  const { storage, clock } = useApp();
  const [saveError, setSaveError] = useState<string>();
  const loaded = useTexts(lang);
  const pack = loaded.status === 'ready' ? loaded.value.pack : undefined;
  const speaker = useSpeaker(lang, pack?.def.speech);
  const { gloss, recorder } = useGloss(lang);
  // 從計畫頁打開的（back=plan）：返回是計畫頁；換模式的時候也帶著。其他的回文章清單。
  const fromPlan = backOf(query) === 'plan';
  const back = fromPlan ? { href: hashFor([lang, 'plan']), label: '計畫' } : { href: hashFor([lang, 'texts']), label: LIST_TITLE };
  // 今天自己打開來讀、聽過了沒（按過「讀完了」「聽完了」）。
  const today = toDay(clock.now());
  const logs = useLoad(() => loadTextLogs(storage, lang), [storage, lang], ['packState']);
  const doneToday =
    logs.status === 'ready'
      ? (logs.value.get(id)?.seen ?? []).flatMap((entry) => (entry.day === today && entry.stage === 'free' && entry.mode ? [entry.mode] : []))
      : [];

  if (loaded.status !== 'ready') return <ViewPending lang={lang} title={LIST_TITLE} state={loaded} />;
  const text = loaded.value.texts.find((t) => t.id === id);
  if (!text) {
    return (
      <ViewShell lang={lang} title={LIST_TITLE} back={back}>
        <p class="empty">沒有這一篇文章。</p>
      </ViewShell>
    );
  }
  const mode: TextMode = isTextMode(query.mode) ? query.mode : 'read';

  return (
    <ViewShell lang={lang} title={text.title} back={back} langName={loaded.value.pack.def.name} noVoice={speaker.noVoice}>
      <TextReader
        lang={lang}
        text={text}
        mode={mode}
        modeHref={(next) => hashFor([lang, 'text', id], { ...(next === 'read' ? {} : { mode: next }), ...backQuery(fromPlan ? 'plan' : undefined) })}
        gloss={gloss}
        glossless={loaded.value.pack.def.lexicon === undefined}
        cast={loaded.value.pack.def.speech.cast !== undefined}
        onLookup={recorder(setSaveError)}
        onSpeak={speaker.speak}
        onPlayAll={speaker.playAll}
        onStop={speaker.stop}
        onDone={(done) => {
          setSaveError(undefined);
          recordSeen(storage, clock, lang, id, { stage: 'free', mode: done }).catch((error: unknown) =>
            setSaveError(error instanceof Error ? error.message : String(error)),
          );
        }}
        doneToday={doneToday}
      />
      {saveError !== undefined && <p class="notice bad">這一筆沒有存成功：{saveError}</p>}
    </ViewShell>
  );
}
