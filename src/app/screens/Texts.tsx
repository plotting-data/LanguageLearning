import { useMemo, useState } from 'preact/hooks';
import type { TextItem } from '../../content/schema/shared';
import { toDay } from '../../core/day';
import { buildGlossIndex, lookupWord } from '../../core/gloss';
import type { LangId } from '../../core/types';
import { TextList } from '../../views/TextList';
import { TextReader, isTextMode, type TextMode } from '../../views/TextReader';
import { useApp } from '../context';
import { useLoad } from '../hooks';
import { hashFor } from '../router';
import type { LoadedPack } from '../services/content';
import { loadTextLogs, recordSeen } from '../services/reading';
import { useSpeaker } from '../speaker';
import { ViewPending, ViewShell } from './ViewShell';

// 文章的畫面：清單，以及一篇文章的讀、聽、重述、你來說。
// 把內容、點字註解的詞條、播音接到檢視。
// 唯一會寫的是讀聽紀錄：在讀或聽的最下面按了「讀完了」「聽完了」才記一筆（只是點開看一眼不算）。
// 不出題、不寫作答紀錄。

const LIST_TITLE = '文章';

function useTexts(lang: LangId) {
  const { content } = useApp();
  return useLoad(
    async () => {
      const pack = await content.load(lang);
      return { pack, texts: (await content.loadItems(lang, 'text')) as readonly TextItem[] };
    },
    [content, lang],
  );
}

export function TextsScreen({ lang }: { lang: LangId }) {
  const loaded = useTexts(lang);
  if (loaded.status !== 'ready') return <ViewPending lang={lang} title={LIST_TITLE} state={loaded} />;
  const { pack, texts } = loaded.value;
  return (
    <ViewShell lang={lang} title={LIST_TITLE} langName={pack.def.name}>
      <TextList texts={texts} hrefFor={(id) => hashFor([lang, 'text', id])} />
    </ViewShell>
  );
}

/** 題庫的詞條索引。語言包沒有提供詞條就是空的（點字只會顯示整句中文）。 */
export function useGloss(pack: LoadedPack | undefined) {
  return useMemo(() => {
    const index = buildGlossIndex(pack?.def.lexicon?.(pack.itemsOf) ?? []);
    return (word: string, line: string) => lookupWord(index, word, line);
  }, [pack]);
}

export function TextScreen({ lang, id, query }: { lang: LangId; id: string; query: Readonly<Record<string, string>> }) {
  const { storage, clock } = useApp();
  const [saveError, setSaveError] = useState<string>();
  const loaded = useTexts(lang);
  const pack = loaded.status === 'ready' ? loaded.value.pack : undefined;
  const speaker = useSpeaker(lang, pack?.def.speech);
  const gloss = useGloss(pack);
  const back = { href: hashFor([lang, 'texts']), label: LIST_TITLE };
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
        modeHref={(next) => hashFor([lang, 'text', id], next === 'read' ? {} : { mode: next })}
        gloss={gloss}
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
