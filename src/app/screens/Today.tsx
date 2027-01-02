import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { TextItem } from '../../content/schema/shared';
import { toDay } from '../../core/day';
import type { PathStage } from '../../core/reading';
import type { LangId } from '../../core/types';
import { OutStep, SayStep, TextPath } from '../../views/TextPath';
import { backLink, backOf } from '../back';
import { useApp } from '../context';
import { useForeground, useLoad } from '../hooks';
import { hashFor } from '../router';
import { recordOut, recordSaid, recordSeen } from '../services/reading';
import { loadLangToday, type LangToday } from '../services/today';
import { useSpeaker } from '../speaker';
import { pathHrefs } from './Steps';
import { useGloss } from './Texts';
import { ViewPending, ViewShell } from './ViewShell';

// 今天的路的第二、三步：聽讀今天這一篇、說一句（或去看一段），然後是結束畫面。
//
// 第三步是哪一種、聽讀要不要開口，看這個語言的主模式（services/today.ts 的 plan）：
// 德文是說一句；聽和讀為主的語言（法文）是站外的那一步，聽讀也都不用開口。
//
// 現在該顯示哪一步，全部從讀聽紀錄推導（src/core/reading.ts 的 pickToday），
// 所以中途離開再回來，會接在還沒做的那一步。
// 這個畫面只寫讀聽紀錄和點字紀錄，不出題、不寫作答紀錄。
//
// 「今天」是進來這個畫面時的那一天，回到前景時才重算。做到一半跨過半夜也照原本那一天
// 做完、記在那一天：不然按了「說了」會找不到那一筆，或是做完馬上跳到隔天的下一次。
//
// 內容也一樣：開始做了（按過這一頁的任何東西）就固定用那一份，讀到一半在背景抓到新的不公開教材
// 也不換篇。還沒開始的話就換：隔天從背景回來時，畫面會比雲端快一步，那時候開的還是舊的那一篇。
//
// 從哪裡進來就回哪裡：網址帶 back=lang 的是從語言首頁開始的，返回和最後那一顆都回語言首頁；
// back=plan 是從計畫頁（點「現在」那一篇）進來的，回計畫頁；沒帶的是從首頁開始的（docs/ARCHITECTURE.md 25.6）。

const TITLE = '今天這一篇';

const STAGE_NOTE: Record<PathStage, string> = {
  first: '第一次：聽、讀、再聽。',
  again: '第二次：這次只聽。',
  retell: '重述：不看原文，用自己的話說一次。',
};

/** 結束畫面上的一句：這一篇下一次會做什麼。 */
const NEXT_NOTE: Record<PathStage, string> = {
  first: '下一次，這一篇改成只聽。',
  again: '大約一週後，會請你重述這一篇。',
  retell: '這一篇重述過了。',
};

// 聽和讀為主的語言：不用開口，第三次是再聽一遍。
const QUIET_STAGE_NOTE: Record<PathStage, string> = {
  first: STAGE_NOTE.first,
  again: STAGE_NOTE.again,
  retell: '第三次：不看字再聽一遍，說說大意，再對照原文。',
};

const QUIET_NEXT_NOTE: Record<PathStage, string> = {
  first: NEXT_NOTE.first,
  again: '大約一週後，會再聽一次這一篇，看還聽得懂多少。',
  retell: '這一篇聽過三次了。',
};

/** 文章和語言包都沒有寫要去看什麼的時候用這一句。 */
const DEFAULT_OUT = { title: '找一段這個語言的影片，看三到五分鐘。' };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function TodayScreen({ lang, query = {} }: { lang: LangId; query?: Readonly<Record<string, string>> }) {
  const { storage, content, clock } = useApp();
  const foreground = useForeground();
  const [today, setToday] = useState(() => toDay(clock.now()));
  useEffect(() => {
    setToday(toDay(clock.now()));
  }, [clock, foreground]);
  /** 現在用的那一份內容，以及是哪一天的。 */
  const held = useRef<{ lang: LangId; day: string; value: Pick<LangToday, 'pack' | 'texts'> } | undefined>(undefined);
  /** 哪一天開始做的：那一天按過這一頁的任何東西。 */
  const begun = useRef<string | undefined>(undefined);
  const loaded = useLoad(
    async () => {
      const have = held.current;
      const keep = have !== undefined && have.lang === lang && have.day === today && begun.current === today;
      const value = await loadLangToday({ storage, content }, lang, today, false, keep ? have.value : undefined);
      held.current = { lang, day: today, value: { pack: value.pack, texts: value.texts } };
      return value;
    },
    [storage, content, lang, today],
    ['packState', 'rounds', 'meta'],
  );
  const pack = loaded.status === 'ready' ? loaded.value.pack : undefined;
  const speaker = useSpeaker(lang, pack?.def.speech);
  const { gloss, recorder } = useGloss(lang);
  const [saveError, setSaveError] = useState<string>();
  // 點字記在進來這個畫面的那一天，和讀聽紀錄記的是同一天。
  const onLookup = recorder(setSaveError, today);
  const back = backOf(query);

  const save = useCallback((work: Promise<void>) => {
    setSaveError(undefined);
    work.catch((error: unknown) => setSaveError(messageOf(error)));
  }, []);

  if (loaded.status !== 'ready') return <ViewPending lang={lang} title={TITLE} state={loaded} />;
  const { texts, text, plan } = loaded.value;
  const langName = loaded.value.pack.def.name;
  const home = back !== undefined ? backLink(lang, back, langName) : { href: hashFor([]), label: '首頁' };
  const stageNote = plan.produce ? STAGE_NOTE : QUIET_STAGE_NOTE;
  // 聽完說大意用哪個語言說：語言包開了「用這個語言說」就給它的名字。
  const gistIn = loaded.value.pack.def.gist === 'target' ? langName : undefined;
  // 沒有詞條的語言（英文）：點一行看到的是那一行的中文和說明，不是逐字的註解。
  const glossless = loaded.value.pack.def.lexicon === undefined;
  // 語言包列了其他說話者的聲音（英文）：對話裡每個人一個聲音。
  const cast = loaded.value.pack.def.speech.cast !== undefined;
  const nextNote = plan.produce ? NEXT_NOTE : QUIET_NEXT_NOTE;
  const find = (id: string): TextItem | undefined => texts.find((t) => t.id === id);

  const shell = (title: string, body: ComponentChildren) => (
    <ViewShell lang={lang} title={title} back={home} langName={langName} noVoice={speaker.noVoice}>
      {saveError !== undefined && <p class="notice bad">這一步沒有存成功：{saveError}</p>}
      <div class="stack" onClickCapture={() => void (begun.current = today)}>
        {body}
      </div>
    </ViewShell>
  );

  const main = text?.main;
  const mainText = main ? find(main.id) : undefined;
  if (!main || !mainText) {
    return shell(
      TITLE,
      <>
        <p class="empty">{langName}還沒有可以聽讀的文章。</p>
        <a class="btn" href={home.href}>
          回{home.label}
        </a>
      </>,
    );
  }

  // 到了該重述的另一篇：排在今天這一篇的前面先做。
  const before = text?.before && !text.before.done ? find(text.before.id) : undefined;
  if (before) {
    return shell(
      before.title,
      <>
        <p class="view-note">{plan.produce ? '先把上次那一篇重述一次，再開今天這一篇。' : '先把上次那一篇再聽一次，再開今天這一篇。'}</p>
        <TextPath
          key={`${before.id}:retell`}
          lang={lang}
          text={before}
          stage="retell"
          produce={plan.produce}
          gistIn={gistIn}
          gloss={gloss}
          glossless={glossless}
          cast={cast}
          onLookup={onLookup}
          onSpeak={speaker.speak}
          onPlayAll={speaker.playAll}
          onStop={speaker.stop}
          onDone={() => save(recordSeen(storage, clock, lang, before.id, { stage: 'retell' }, today))}
        />
      </>,
    );
  }

  if (!main.done) {
    return shell(
      mainText.title,
      <>
        <p class="view-note">{main.stage === 'first' && mainText.intro !== undefined ? '第一次：先讀大意，再聽、讀、再聽。' : stageNote[main.stage]}</p>
        <TextPath
          key={`${mainText.id}:${main.stage}`}
          lang={lang}
          text={mainText}
          stage={main.stage}
          produce={plan.produce}
          gistIn={gistIn}
          gloss={gloss}
          glossless={glossless}
          cast={cast}
          onLookup={onLookup}
          onSpeak={speaker.speak}
          onPlayAll={speaker.playAll}
          onStop={speaker.stop}
          onDone={() => save(recordSeen(storage, clock, lang, mainText.id, { stage: main.stage }, today))}
        />
      </>,
    );
  }

  if (plan.third === 'say' && !main.said) {
    return shell(
      '說一句',
      <SayStep
        lang={lang}
        text={mainText}
        cast={cast}
        onSpeak={speaker.speak}
        onDone={() => save(recordSaid(storage, clock, lang, mainText.id, today, main.stage))}
      />,
    );
  }

  // 站外的那一步：這一篇自己配的；沒有就用語言包寫的那一句。
  if (plan.third === 'out' && main.out !== true) {
    return shell(
      '去看一段',
      <OutStep
        out={mainText.out ?? loaded.value.pack.meta.out ?? DEFAULT_OUT}
        stage={main.stage}
        langName={langName}
        onDone={() => save(recordOut(storage, clock, lang, mainText.id, today, main.stage))}
      />,
    );
  }

  // 走完了：一個結束畫面，不再給更多選項。回去的那一顆回到開始的地方。
  // 直接從別的地方進來、今天的複習還沒做的話，唯一的按鈕是去做複習。
  const reviewLeft = loaded.value.path.steps[0]?.done === false;
  return shell(
    reviewLeft ? '聽讀做完了' : '今天做完了',
    <>
      <p class="notice good">
        {!reviewLeft ? '今天做完了。' : plan.third === 'out' ? '今天這一篇聽讀完了，也去看了一段。' : '今天這一篇聽讀完了，也說了一句。'}
      </p>
      <p class="view-note">
        聽讀的是「{mainText.title}」。{nextNote[main.stage]}
      </p>
      {reviewLeft ? (
        <a class="btn pri" href={pathHrefs(lang, back).review}>
          做今天的複習
        </a>
      ) : (
        <a class="btn pri" href={home.href}>
          回{home.label}
        </a>
      )}
    </>,
  );
}
