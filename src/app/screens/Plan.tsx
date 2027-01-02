import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { TextItem } from '../../content/schema/shared';
import { toDay } from '../../core/day';
import { currentSegmentIndex, type PlanDone } from '../../core/plan';
import type { LangId } from '../../core/types';
import { PlanChecklist } from '../../views/PlanChecklist';
import { PlanProgress } from '../../views/PlanProgress';
import { backQuery } from '../back';
import { useApp } from '../context';
import { useForeground, useLoad } from '../hooks';
import { hashFor } from '../router';
import type { LoadedPack } from '../services/content';
import { hrefForLink } from '../services/links';
import { dailyDoneToday, loadPlanDone, savePlanDone, toggledDone } from '../services/plan';
import { loadLangProgress } from '../services/progress';
import { roundLimits } from '../services/round';
import { loadLangToday } from '../services/today';
import { ViewPending, ViewShell } from './ViewShell';

// 計畫頁（docs/ARCHITECTURE.md 25.5）：每個有語言包的語言都有。
// - 上面兩塊只讀：文章照走的順序、每一篇三次做了幾次；複習哪一天到期幾題、穩了幾題。
//   數字由 services/progress.ts 算，畫的是檢視 PlanProgress。
// - 最下面是原本的週計畫（分段的打勾清單），有週計畫的語言才有，平常收著。
//   勾選存在 packState；每日加練看今天的回合紀錄。它還是決定核心集以外的新題從哪一段來。
// 這裡不出題，也不寫作答紀錄。

const TITLE = '計畫';

/** 「原本的週計畫」展開過的語言：勾完一項、去練一輪回來，不用再點一次。只記在記憶體裡，不存。 */
const weeksOpen = new Set<LangId>();

/** 複習那一塊下面的說明：一輪怎麼出、新題從哪裡來。原本寫在語言首頁「今天的複習」那張卡上。 */
function reviewNotes(pack: LoadedPack, segmentTitle: string | undefined): string[] {
  const limits = roundLimits(pack);
  const notes = [`今天的複習一輪最多 ${limits.size} 題：到期的題目混合出，核心集的先出。新題一輪最多 ${limits.newPerRound} 題。`];
  if (segmentTitle !== undefined) notes.push(`核心集之外的新題，從下面週計畫「${segmentTitle}」這一段來。`);
  // 新題要等它出自的那一篇聽讀過的語言（pack.json 的 review.afterText；英文）：寫明，不然會以為少了題目。
  if (pack.meta.review?.afterText === true) notes.push('一篇聽讀過之後，隔天起那一篇的新題才會進來。');
  notes.push(
    segmentTitle !== undefined
      ? '穩了：隔了一週再考還答對的。還沒見過：核心集和週計畫目前這一段裡還沒出過的。'
      : '穩了：隔了一週再考還答對的。還沒見過：核心集裡還沒出過的。',
  );
  return notes;
}

export function PlanScreen({ lang }: { lang: LangId }) {
  const { content, storage, clock } = useApp();
  const foreground = useForeground();
  const loaded = useLoad(
    async () => {
      const pack = await content.load(lang);
      const today = toDay(clock.now());
      const done = await loadPlanDone(storage, lang);
      const daily = pack.plan ? await dailyDoneToday(storage, lang, pack.plan, today) : [];
      // 文章載不到就當成沒有文章：文章那一塊不出現，其他的照常。
      const texts =
        pack.def.files.text !== undefined ? await content.loadItems(lang, 'text').then((items) => items as readonly TextItem[], () => []) : [];
      // 和語言首頁同一份：完整的三步，不看週表。這裡只拿它挑的今天這一篇來標「現在」。
      const langToday = await loadLangToday({ storage, content }, lang, today, false, { pack, texts });
      const progress = await loadLangProgress(storage, langToday, today);
      return { pack, done, daily, progress, produce: langToday.plan.produce };
    },
    // foreground：回到前景就重算，隔天打開不能還是昨天的「現在」。
    [content, storage, clock, lang, foreground],
    ['packState', 'rounds', 'itemState', 'meta'],
  );

  // 勾了馬上顯示（local），寫入照順序排在背景。
  // 連著勾好幾項時，每一次都從畫面上最新的勾選往下改；還有寫入沒做完時，不拿儲存裡較舊的資料蓋回來。
  const stored = loaded.status === 'ready' ? loaded.value.done : undefined;
  const [local, setLocal] = useState<PlanDone>();
  const [saveError, setSaveError] = useState<string>();
  const pending = useRef(0);
  const writes = useRef<Promise<void>>(Promise.resolve());
  const done = local ?? stored ?? {};
  const doneRef = useRef(done);
  doneRef.current = done;

  // 儲存那邊更新了（自己寫完的，或是匯入）：沒有還在排隊的寫入，就回到以儲存的為準。
  useEffect(() => {
    if (pending.current === 0) setLocal(undefined);
  }, [stored]);

  const onToggle = useCallback(
    (taskId: string, checked: boolean) => {
      const now = clock.now();
      const next = toggledDone(doneRef.current, taskId, checked, toDay(now));
      doneRef.current = next;
      setLocal(next);
      setSaveError(undefined);
      pending.current++;
      writes.current = writes.current
        .then(() => savePlanDone(storage, lang, next, now.toISOString()))
        .catch((error: unknown) => {
          // 沒存成功：畫面回到儲存裡實際的樣子，並說一聲。
          setLocal(undefined);
          setSaveError(error instanceof Error ? error.message : String(error));
        })
        .then(() => {
          pending.current--;
        });
    },
    [storage, clock, lang],
  );

  if (loaded.status !== 'ready') return <ViewPending lang={lang} title={TITLE} state={loaded} />;
  const { pack, daily, progress, produce } = loaded.value;
  // 目前在哪一段跟著畫面上最新的勾選走：驗收一勾，上面的說明和那一列的字馬上換。
  const segmentTitle = pack.plan ? pack.plan.segments[currentSegmentIndex(pack.plan, done)]?.title : undefined;

  return (
    <ViewShell lang={lang} title={TITLE} langName={pack.def.name}>
      <PlanProgress
        texts={progress.rows}
        produce={produce}
        // back=plan：從這裡點出去的，返回是這一頁。
        // 今天要做、還沒做的那一篇（現在、今天先做）開的是今天的路：在那裡做完才算今天做了。
        // 其他的開文章本身，自己讀或聽，不影響今天的路排到哪一篇。
        hrefFor={(id) => {
          const row = progress.rows.find((r) => r.id === id);
          const onPath = row !== undefined && (row.mark === 'now' || row.mark === 'before') && !row.doneToday;
          return onPath ? hashFor([lang, 'today'], backQuery('plan')) : hashFor([lang, 'text', id], backQuery('plan'));
        }}
        review={progress.review}
        reviewNotes={reviewNotes(pack, segmentTitle)}
      />
      {saveError !== undefined && <p class="notice bad">剛剛的勾選沒有存成功：{saveError}</p>}
      {pack.plan && (
        <details
          class="old-plan"
          open={weeksOpen.has(lang)}
          onToggle={(event) => {
            if (event.currentTarget.open) weeksOpen.add(lang);
            else weeksOpen.delete(lang);
          }}
        >
          <summary class="list-row">
            <span class="grow">原本的週計畫</span>
            {segmentTitle !== undefined && <span class="muted small">目前：{segmentTitle}</span>}
          </summary>
          <PlanChecklist
            plan={pack.plan}
            done={done}
            dailyDone={daily}
            kindLabel={(kind) => pack.meta.labels.planKind?.[kind] ?? kind}
            // 「去練」「去看」也帶 back=plan：做完回這張清單來勾。
            linkHref={(link) => hrefForLink(lang, link, backQuery('plan'))}
            onToggle={onToggle}
          />
        </details>
      )}
    </ViewShell>
  );
}
