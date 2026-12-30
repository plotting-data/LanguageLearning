import type { ErrorPattern, Grammar } from '../../content/schema/shared';
import type { LangId } from '../../core/types';
import { ErrorPatterns } from '../../views/ErrorPatterns';
import { useApp } from '../context';
import { useLoad } from '../hooks';
import { hashFor } from '../router';
import { errorOverview } from '../services/errors';
import { ViewPending, ViewShell } from './ViewShell';

// 錯誤模式的畫面：從內容（對話批改的例子）和作答紀錄（練習的錯題）兩邊統計。
// 只讀作答紀錄，不寫。

const TITLE = '錯誤模式';

export function ErrorsScreen({ lang }: { lang: LangId }) {
  const { content, storage } = useApp();
  const loaded = useLoad(
    async () => {
      const pack = await content.load(lang);
      const [errors, cards] = await Promise.all([content.loadItems(lang, 'error'), content.loadItems(lang, 'grammar')]);
      const overview = await errorOverview(storage, pack, errors as readonly ErrorPattern[]);
      return { pack, overview, cards: cards as readonly Grammar[] };
    },
    [content, storage, lang],
    ['attempts'],
  );

  if (loaded.status !== 'ready') return <ViewPending lang={lang} title={TITLE} state={loaded} />;
  const { pack, overview, cards } = loaded.value;
  const titles = new Map(cards.map((card) => [card.id, card.title]));

  return (
    <ViewShell lang={lang} title={TITLE} langName={pack.def.name}>
      <ErrorPatterns
        lang={lang}
        rows={overview.rows}
        unmatched={overview.unmatched}
        grammarTitle={(id) => titles.get(id)}
        grammarHref={(ids) => hashFor([lang, 'grammar'], { ids: ids.join(',') })}
      />
    </ViewShell>
  );
}
