import { useMemo } from 'preact/hooks';
import type { TextItem } from '../../content/schema/shared';
import { buildGlossIndex, lookupWord } from '../../core/gloss';
import type { LangId } from '../../core/types';
import { TextList } from '../../views/TextList';
import { TextReader, isTextMode, type TextMode } from '../../views/TextReader';
import { useApp } from '../context';
import { useLoad } from '../hooks';
import { hashFor } from '../router';
import type { LoadedPack } from '../services/content';
import { useSpeaker } from '../speaker';
import { ViewPending, ViewShell } from './ViewShell';

// 文章的畫面：清單，以及一篇文章的讀、聽、重述、你來說。
// 把內容、點字註解的詞條、播音接到檢視。不寫任何紀錄。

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
function useGloss(pack: LoadedPack | undefined) {
  return useMemo(() => {
    const index = buildGlossIndex(pack?.def.lexicon?.(pack.itemsOf) ?? []);
    return (word: string, line: string) => lookupWord(index, word, line);
  }, [pack]);
}

export function TextScreen({ lang, id, query }: { lang: LangId; id: string; query: Readonly<Record<string, string>> }) {
  const loaded = useTexts(lang);
  const pack = loaded.status === 'ready' ? loaded.value.pack : undefined;
  const speaker = useSpeaker(lang, pack?.def.speech);
  const gloss = useGloss(pack);
  const back = { href: hashFor([lang, 'texts']), label: LIST_TITLE };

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
      />
    </ViewShell>
  );
}
