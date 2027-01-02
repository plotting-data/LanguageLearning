import type { ErrorPattern, Grammar } from '../../content/schema/shared';
import type { LangId } from '../../core/types';
import { GrammarCards } from '../../views/GrammarCards';
import { backLink, backOf, backQuery } from '../back';
import { useApp } from '../context';
import { useLoad } from '../hooks';
import { hashFor } from '../router';
import { hrefForLink, idsFromQuery } from '../services/links';
import { useSpeaker } from '../speaker';
import { ViewPending, ViewShell } from './ViewShell';

// 文法卡的畫面：把內容、網址、播音接到 GrammarCards。不寫任何紀錄。

const TITLE = '文法卡';

export function GrammarScreen({ lang, query }: { lang: LangId; query: Readonly<Record<string, string>> }) {
  const { content } = useApp();
  const loaded = useLoad(
    async () => {
      const pack = await content.load(lang);
      const [cards, errors] = await Promise.all([content.loadItems(lang, 'grammar'), content.loadItems(lang, 'error')]);
      return { pack, cards: cards as readonly Grammar[], errors: errors as readonly ErrorPattern[] };
    },
    [content, lang],
  );
  const speaker = useSpeaker(lang, loaded.status === 'ready' ? loaded.value.pack.def.speech : undefined);

  if (loaded.status !== 'ready') return <ViewPending lang={lang} title={TITLE} state={loaded} />;
  const { pack, cards, errors } = loaded.value;
  const errorById = new Map(errors.map((e) => [e.id, { label: e.label, count: e.examples.length }]));
  // 從計畫頁點「去看」進來的（back=plan）：返回是計畫頁，換家族也帶著。
  const back = backOf(query);

  return (
    <ViewShell lang={lang} title={TITLE} back={back === 'plan' ? backLink(lang, back, pack.def.name) : undefined} langName={pack.def.name} noVoice={speaker.noVoice}>
      <GrammarCards
        lang={lang}
        cards={cards}
        family={query.family}
        ids={idsFromQuery(query.ids)}
        familyHref={(family) => hashFor([lang, 'grammar'], { ...(family === undefined ? {} : { family }), ...backQuery(back) })}
        linkHref={(link) => hrefForLink(lang, link)}
        errorOf={(id) => errorById.get(id)}
        onSpeak={speaker.speak}
      />
    </ViewShell>
  );
}
