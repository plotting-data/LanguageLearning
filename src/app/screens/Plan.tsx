import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { toDay } from '../../core/day';
import type { PlanDone } from '../../core/plan';
import type { LangId } from '../../core/types';
import { PlanChecklist } from '../../views/PlanChecklist';
import { useApp } from '../context';
import { useLoad } from '../hooks';
import { hrefForLink } from '../services/links';
import { dailyDoneToday, loadPlanDone, savePlanDone, toggledDone } from '../services/plan';
import { ViewPending, ViewShell } from './ViewShell';

// 週計畫的畫面：勾選存在 packState；每日加練看今天的回合紀錄。
// 這裡不出題，也不寫作答紀錄。

const TITLE = '週計畫';

export function PlanScreen({ lang }: { lang: LangId }) {
  const { content, storage, clock } = useApp();
  const loaded = useLoad(
    async () => {
      const pack = await content.load(lang);
      const today = toDay(clock.now());
      const done = await loadPlanDone(storage, lang);
      const daily = pack.plan ? await dailyDoneToday(storage, lang, pack.plan, today) : [];
      return { pack, done, daily };
    },
    [content, storage, clock, lang],
    ['packState', 'rounds'],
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
  const { pack, daily } = loaded.value;

  return (
    <ViewShell lang={lang} title={TITLE} langName={pack.def.name}>
      {saveError !== undefined && <p class="notice bad">剛剛的勾選沒有存成功：{saveError}</p>}
      {pack.plan ? (
        <PlanChecklist
          plan={pack.plan}
          done={done}
          dailyDone={daily}
          kindLabel={(kind) => pack.meta.labels.planKind?.[kind] ?? kind}
          linkHref={(link) => hrefForLink(lang, link)}
          onToggle={onToggle}
        />
      ) : (
        <p class="empty">這個語言還沒有週計畫。</p>
      )}
    </ViewShell>
  );
}
