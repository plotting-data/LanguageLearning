import type { ErrorPattern, Sentence } from '../../content/schema/shared';
import type { LangId } from '../../core/types';
import { SentenceLibrary } from '../../views/SentenceLibrary';
import { isSourceFilter, type SourceFilter } from '../../views/sentences.logic';
import { backLink, backOf, backQuery } from '../back';
import { useApp } from '../context';
import { useLoad } from '../hooks';
import { hashFor } from '../router';
import { hrefForScope } from '../services/links';
import { useSpeaker } from '../speaker';
import { ViewPending, ViewShell } from './ViewShell';

// 句子庫的畫面：把內容、網址、播音接到 SentenceLibrary。不寫任何紀錄。

const TITLE = '句子庫';

export function SentencesScreen({ lang, query }: { lang: LangId; query: Readonly<Record<string, string>> }) {
  const { content } = useApp();
  const loaded = useLoad(
    async () => {
      const pack = await content.load(lang);
      return { pack, errors: (await content.loadItems(lang, 'error')) as readonly ErrorPattern[] };
    },
    [content, lang],
  );
  const speaker = useSpeaker(lang, loaded.status === 'ready' ? loaded.value.pack.def.speech : undefined);

  if (loaded.status !== 'ready') return <ViewPending lang={lang} title={TITLE} state={loaded} />;
  const { pack, errors } = loaded.value;
  const source: SourceFilter = isSourceFilter(query.source) ? query.source : 'all';
  // 從計畫頁點「去看」進來的（back=plan）：返回是計畫頁，換篩選也帶著。
  const back = backOf(query);
  const errorLabels = new Map(errors.map((e) => [e.id, e.label]));

  return (
    <ViewShell lang={lang} title={TITLE} back={back === 'plan' ? backLink(lang, back, pack.def.name) : undefined} langName={pack.def.name} noVoice={speaker.noVoice}>
      <SentenceLibrary
        lang={lang}
        sentences={pack.itemsOf('sentence') as readonly Sentence[]}
        source={source}
        sourceHref={(next) => hashFor([lang, 'sentences'], { ...(next === 'all' ? {} : { source: next }), ...backQuery(back) })}
        sourceLabel={(value) => pack.meta.labels.source?.[value] ?? value}
        tagLabel={(tag) => pack.meta.tags[tag] ?? tag}
        errorLabel={(id) => errorLabels.get(id)}
        practiceHref={(where) => hrefForScope(lang, { drill: `${lang}.sentence`, where })}
        onSpeak={speaker.speak}
      />
    </ViewShell>
  );
}
