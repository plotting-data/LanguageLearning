import { describe, expect, it } from 'vitest';
import { addDays } from './day';
import {
  RETELL_AFTER_DAYS,
  addSeen,
  countSeenSince,
  markSaid,
  mergeTextLogs,
  pickToday,
  readDays,
  readTextLog,
  seenDays,
  type PathStage,
  type TextLike,
  type TextLog,
} from './reading';

// 照週表：德文是週二、週三。2026-12-29 是週二。
const TUE1 = '2026-12-29';
const WED1 = '2026-12-30';
const TUE2 = '2027-01-05';
const WED2 = '2027-01-06';
const TUE3 = '2027-01-12';
const WED3 = '2027-01-13';

const TEXTS: TextLike[] = [
  { id: 'tx017', order: 17 },
  { id: 'tx016', order: 16 },
];

/** 模擬照著今天的路做：每一天把挑到的都做完，回傳每天做了什麼。 */
function walk(texts: readonly TextLike[], days: readonly string[], skip: readonly string[] = []) {
  const logs = new Map<string, TextLog>();
  const done: string[] = [];
  for (const day of days) {
    if (skip.includes(day)) {
      done.push(`${day}: —`);
      continue;
    }
    const pick = pickToday(texts, logs, day);
    const parts: string[] = [];
    const record = (id: string, stage: PathStage) => {
      logs.set(id, addSeen(logs.get(id) ?? { seen: [] }, { day, stage }));
      parts.push(`${id} ${stage}`);
    };
    if (pick.before) record(pick.before.id, pick.before.stage);
    if (pick.main) record(pick.main.id, pick.main.stage);
    done.push(`${day}: ${parts.join(' + ')}`);
  }
  return { logs, done };
}

describe('讀聽紀錄', () => {
  it('同一天同一種只記一次；照日子排', () => {
    let log: TextLog = { seen: [] };
    log = addSeen(log, { day: WED1, stage: 'again' });
    log = addSeen(log, { day: TUE1, stage: 'first' });
    log = addSeen(log, { day: WED1, stage: 'again' });
    expect(log.seen).toEqual([
      { day: TUE1, stage: 'first' },
      { day: WED1, stage: 'again' },
    ]);
  });

  it('自己打開來讀和聽是兩筆', () => {
    let log: TextLog = { seen: [] };
    log = addSeen(log, { day: TUE1, stage: 'free', mode: 'read' });
    log = addSeen(log, { day: TUE1, stage: 'free', mode: 'listen' });
    log = addSeen(log, { day: TUE1, stage: 'free', mode: 'read' });
    expect(log.seen).toHaveLength(2);
  });

  it('說了：標在那一天今天的路記的那一筆；那天沒有就不動', () => {
    const log = addSeen(addSeen({ seen: [] }, { day: TUE1, stage: 'first' }), { day: TUE1, stage: 'free', mode: 'read' });
    const said = markSaid(log, TUE1);
    expect(said.seen.find((e) => e.stage === 'first')?.said).toBe(true);
    expect(said.seen.find((e) => e.stage === 'free')).not.toHaveProperty('said');
    expect(markSaid(log, WED1)).toBe(log);
  });

  it('說了可以指定是哪一種：合併匯入之後同一天有兩種時，只標那一種', () => {
    const log: TextLog = { seen: [{ day: TUE1, stage: 'again' }, { day: TUE1, stage: 'first' }] };
    expect(markSaid(log, TUE1, 'first').seen).toEqual([
      { day: TUE1, stage: 'again' },
      { day: TUE1, stage: 'first', said: true },
    ]);
    // 那一天沒有那一種：不動。
    expect(markSaid(log, TUE1, 'retell')).toBe(log);
    expect(markSaid(log, WED1, 'first')).toBe(log);
  });

  it('合併：聯集；同一筆只要有一邊說了就算說了；順序不影響結果', () => {
    const a: TextLog = { seen: [{ day: TUE1, stage: 'first' }, { day: WED1, stage: 'again', said: true }] };
    const b: TextLog = { seen: [{ day: TUE1, stage: 'first', said: true }, { day: TUE2, stage: 'retell' }] };
    const merged = mergeTextLogs(a, b);
    expect(merged.seen).toEqual([
      { day: TUE1, stage: 'first', said: true },
      { day: WED1, stage: 'again', said: true },
      { day: TUE2, stage: 'retell' },
    ]);
    expect(mergeTextLogs(b, a)).toEqual(merged);
    expect(mergeTextLogs(merged, a)).toEqual(merged);
  });

  it('存著的值形狀不對：只留看得懂的', () => {
    expect(readTextLog(undefined)).toEqual({ seen: [] });
    expect(readTextLog({ read: 2 })).toEqual({ seen: [] });
    expect(
      readTextLog({
        seen: [
          { day: TUE1, stage: 'first', said: true, extra: 1 },
          { day: '昨天', stage: 'first' },
          { day: WED1, stage: 'skim' },
          { day: WED1, stage: 'free', mode: 'read' },
          { day: WED1, stage: 'again', mode: 'read' },
          null,
        ],
      }),
    ).toEqual({
      seen: [
        { day: TUE1, stage: 'first', said: true },
        { day: WED1, stage: 'again' },
        { day: WED1, stage: 'free', mode: 'read' },
      ],
    });
  });

  it('讀到的日子：first，以及自己打開來讀的；只聽、重述不算', () => {
    const log: TextLog = {
      seen: [
        { day: TUE1, stage: 'first' },
        { day: WED1, stage: 'again' },
        { day: TUE2, stage: 'retell' },
        { day: WED2, stage: 'free', mode: 'read' },
        { day: TUE3, stage: 'free', mode: 'listen' },
      ],
    };
    expect(readDays(log)).toEqual([TUE1, WED2]);
    expect(readDays(undefined)).toEqual([]);
  });

  it('有紀錄的日子、這週聽讀幾篇（同一篇同一天算一次）', () => {
    const logs = new Map<string, TextLog>([
      ['tx016', { seen: [{ day: TUE1, stage: 'first' }, { day: TUE1, stage: 'free', mode: 'read' }, { day: WED1, stage: 'again' }] }],
      ['tx017', { seen: [{ day: '2026-12-20', stage: 'first' }, { day: WED1, stage: 'again' }] }],
    ]);
    expect([...seenDays(logs.values())].sort()).toEqual(['2026-12-20', TUE1, WED1]);
    expect(countSeenSince(logs, '2026-12-28')).toBe(3);
    expect(countSeenSince(logs, WED1)).toBe(2);
  });
});

describe('今天這一篇', () => {
  it('沒有文章：什麼都沒有', () => {
    expect(pickToday([], new Map(), TUE1)).toEqual({});
  });

  it('一開始：照 order 開第一篇，聽讀', () => {
    expect(pickToday(TEXTS, new Map(), TUE1)).toEqual({ main: { id: 'tx016', stage: 'first', done: false, said: false } });
  });

  it('同一天再打開：還是同一篇，標出做完了、說了沒', () => {
    let logs = new Map<string, TextLog>([['tx016', addSeen({ seen: [] }, { day: TUE1, stage: 'first' })]]);
    expect(pickToday(TEXTS, logs, TUE1).main).toEqual({ id: 'tx016', stage: 'first', done: true, said: false });
    logs = new Map([['tx016', markSaid(logs.get('tx016') as TextLog, TUE1)]]);
    expect(pickToday(TEXTS, logs, TUE1).main).toEqual({ id: 'tx016', stage: 'first', done: true, said: true });
  });

  it('照週表走兩週：聽讀 → 只聽 → 一週後先重述、再開新的一篇', () => {
    const { done } = walk(TEXTS, [TUE1, WED1, TUE2, WED2]);
    expect(done).toEqual([
      `${TUE1}: tx016 first`,
      `${WED1}: tx016 again`,
      `${TUE2}: tx016 retell + tx017 first`,
      `${WED2}: tx017 again`,
    ]);
  });

  it('兩篇都做完三次之後：拿最久沒碰的再重述一次', () => {
    const { done } = walk(TEXTS, [TUE1, WED1, TUE2, WED2, TUE3, WED3]);
    expect(done.slice(4)).toEqual([`${TUE3}: tx017 retell`, `${WED3}: tx016 retell`]);
  });

  it('漏掉一天：下一次接著做，不會跳過', () => {
    // 週三沒做：下週二做 again，下週三才開新的一篇；重述順延到再下一週。
    const { done } = walk(TEXTS, [TUE1, WED1, TUE2, WED2, TUE3], [WED1]);
    expect(done).toEqual([
      `${TUE1}: tx016 first`,
      `${WED1}: —`,
      `${TUE2}: tx016 again`,
      `${WED2}: tx017 first`,
      `${TUE3}: tx016 retell + tx017 again`,
    ]);
  });

  it('只聽之後還沒滿 6 天：不重述', () => {
    expect(RETELL_AFTER_DAYS).toBe(6);
    const logs = new Map<string, TextLog>([
      ['tx016', { seen: [{ day: TUE1, stage: 'first' }, { day: WED1, stage: 'again' }] }],
    ]);
    const early = pickToday(TEXTS, logs, addDays(WED1, 5));
    expect(early.before).toBeUndefined();
    expect(early.main).toMatchObject({ id: 'tx017', stage: 'first' });
    const onTime = pickToday(TEXTS, logs, addDays(WED1, 6));
    expect(onTime.before).toEqual({ id: 'tx016', stage: 'retell', done: false });
    expect(onTime.main).toMatchObject({ id: 'tx017', stage: 'first' });
  });

  it('重述做完了、今天這一篇還沒：分開標', () => {
    const logs = new Map<string, TextLog>([
      ['tx016', { seen: [{ day: TUE1, stage: 'first' }, { day: WED1, stage: 'again' }, { day: TUE2, stage: 'retell' }] }],
    ]);
    const pick = pickToday(TEXTS, logs, TUE2);
    expect(pick.before).toEqual({ id: 'tx016', stage: 'retell', done: true });
    expect(pick.main).toEqual({ id: 'tx017', stage: 'first', done: false, said: false });
  });

  it('自己從文章清單打開的不影響今天這一篇', () => {
    const logs = new Map<string, TextLog>([
      ['tx016', { seen: [{ day: '2026-12-20', stage: 'free', mode: 'read' }] }],
      ['tx017', { seen: [{ day: '2026-12-21', stage: 'free', mode: 'listen' }] }],
    ]);
    expect(pickToday(TEXTS, logs, TUE1).main).toMatchObject({ id: 'tx016', stage: 'first' });
  });

  it('有兩篇等著只聽：等最久的先', () => {
    const three: TextLike[] = [...TEXTS, { id: 'tx018', order: 18 }];
    const logs = new Map<string, TextLog>([
      ['tx017', { seen: [{ day: '2026-12-22', stage: 'first' }] }],
      ['tx016', { seen: [{ day: '2026-12-23', stage: 'first' }] }],
    ]);
    expect(pickToday(three, logs, TUE1).main).toMatchObject({ id: 'tx017', stage: 'again' });
  });

  it('只有一篇也走得下去', () => {
    const one: TextLike[] = [{ id: 'tx016', order: 16 }];
    const { done } = walk(one, [TUE1, WED1, TUE2, WED2]);
    expect(done).toEqual([`${TUE1}: tx016 first`, `${WED1}: tx016 again`, `${TUE2}: tx016 retell`, `${WED2}: tx016 retell`]);
  });
});

describe('今天這一篇：這週的對話、只放清單、同一天不換篇', () => {
  // 公開的兩篇照 order 排；不公開的都標「只放清單」，只有被列成這週的對話才會被開成新的一篇。
  const MIXED: TextLike[] = [
    { id: 'tx016', order: 16 },
    { id: 'tx017', order: 17 },
    { id: 'tx001', order: 10001, listOnly: true },
    { id: 'ptx001', order: 10016, listOnly: true },
    { id: 'ptx002', order: 10017, listOnly: true },
  ];
  const log = (...seen: TextLog['seen']): TextLog => ({ seen });

  it('這週的對話最先，即使它的 order 最大、又標了只放清單', () => {
    expect(pickToday(MIXED, new Map(), TUE1, ['ptx002']).main).toEqual({ id: 'ptx002', stage: 'first', done: false, said: false });
  });

  it('沒有這週的對話：照 order 開沒標只放清單的；只放清單的不會被開成新的一篇', () => {
    expect(pickToday(MIXED, new Map(), TUE1).main?.id).toBe('tx016');
    const logs = new Map([['tx016', log({ day: TUE1, stage: 'first' }, { day: WED1, stage: 'again' })]]);
    expect(pickToday(MIXED, logs, TUE2).main).toEqual({ id: 'tx017', stage: 'first', done: false, said: false });
  });

  it('這週的對話開過了：新的一篇回到原本排著的順序', () => {
    const logs = new Map([['ptx001', log({ day: TUE1, stage: 'first' }, { day: WED1, stage: 'again' })]]);
    const pick = pickToday(MIXED, logs, TUE2, ['ptx001']);
    expect(pick.main).toEqual({ id: 'tx016', stage: 'first', done: false, said: false });
    // 上週那一篇的重述照樣排在前面。
    expect(pick.before).toEqual({ id: 'ptx001', stage: 'retell', done: false });
  });

  it('這週的對話換成下一篇：上一篇的只聽和重述照樣輪到，不會斷掉', () => {
    const logs = new Map([['ptx001', log({ day: TUE1, stage: 'first' })]]);
    // 週三還沒做只聽，這週的對話就換了：先把上一篇的只聽做完。
    expect(pickToday(MIXED, logs, WED1, ['ptx002']).main).toEqual({ id: 'ptx001', stage: 'again', done: false, said: false });
    logs.set('ptx001', addSeen(logs.get('ptx001') as TextLog, { day: WED1, stage: 'again' }));
    const next = pickToday(MIXED, logs, TUE2, ['ptx002']);
    expect(next.main?.id).toBe('ptx002');
    expect(next.before).toEqual({ id: 'ptx001', stage: 'retell', done: false });
  });

  it('列了好幾篇：照寫的順序；內容裡沒有的 id 當作沒寫', () => {
    expect(pickToday(MIXED, new Map(), TUE1, ['ptx009', 'ptx002', 'ptx001']).main?.id).toBe('ptx002');
    const logs = new Map([['ptx002', log({ day: TUE1, stage: 'first' }, { day: WED1, stage: 'again' })]]);
    expect(pickToday(MIXED, logs, TUE2, ['ptx009', 'ptx002', 'ptx001']).main?.id).toBe('ptx001');
  });

  it('照週表走三週，每週換一篇課堂的對話；沒有新的那一週回到原創短文', () => {
    const logs = new Map<string, TextLog>();
    const done: string[] = [];
    const weeks: [string, string, string[]][] = [
      [TUE1, WED1, ['ptx001']],
      [TUE2, WED2, ['ptx002']],
      [TUE3, WED3, ['ptx002']],
    ];
    for (const [tue, wed, lead] of weeks) {
      for (const day of [tue, wed]) {
        const pick = pickToday(MIXED, logs, day, lead);
        const parts: string[] = [];
        for (const step of [pick.before, pick.main]) {
          if (!step) continue;
          logs.set(step.id, addSeen(logs.get(step.id) ?? { seen: [] }, { day, stage: step.stage }));
          parts.push(`${step.id} ${step.stage}`);
        }
        done.push(parts.join(' + '));
      }
    }
    expect(done).toEqual([
      'ptx001 first',
      'ptx001 again',
      'ptx001 retell + ptx002 first',
      'ptx002 again',
      'ptx002 retell + tx016 first',
      'tx016 again',
    ]);
    // 舊的課本文章（只放清單）從頭到尾沒有被排進去。
    expect(logs.has('tx001')).toBe(false);
  });

  it('有一週完全沒練：那週的對話還留在名單後面，之後沒有新的可開時就輪到它，排在原創短文前面', () => {
    const logs = new Map<string, TextLog>();
    // 第一週沒練。第二週的名單是新的在前、舊的留著。
    const second = pickToday(MIXED, logs, TUE2, ['ptx002', 'ptx001']);
    expect(second.main?.id).toBe('ptx002');
    logs.set('ptx002', log({ day: TUE2, stage: 'first' }, { day: WED2, stage: 'again' }));
    // 第三週老師沒有發新的：開的是漏掉的那一篇，不是原創短文。
    expect(pickToday(MIXED, logs, TUE3, ['ptx002', 'ptx001']).main?.id).toBe('ptx001');
  });

  it('只有只放清單的文章、又都沒開始過：今天沒有這一篇', () => {
    const only: TextLike[] = [{ id: 'tx001', order: 10001, listOnly: true }];
    expect(pickToday(only, new Map(), TUE1)).toEqual({});
  });

  it('都開過了：只從在路上開始過的裡面挑最久沒碰的重述；沒開始過的只放清單不算', () => {
    const logs = new Map([
      ['tx016', log({ day: TUE1, stage: 'first' }, { day: WED1, stage: 'again' }, { day: TUE2, stage: 'retell' })],
      ['tx017', log({ day: TUE2, stage: 'first' }, { day: WED2, stage: 'again' }, { day: TUE3, stage: 'retell' })],
    ]);
    expect(pickToday(MIXED, logs, WED3).main).toEqual({ id: 'tx016', stage: 'retell', done: false, said: false });
  });

  it('同一天不換篇：今天開了新的一篇之後才抓到這週的對話，今天這一篇不變', () => {
    const logs = new Map([['tx016', log({ day: TUE1, stage: 'first', said: true })]]);
    // 早上沒有這週的對話，開的是 tx016；之後抓到了 ptx001。
    expect(pickToday(MIXED, logs, TUE1, ['ptx001']).main).toEqual({ id: 'tx016', stage: 'first', done: true, said: true });
    // 隔天照規則接著做 tx016 的只聽；再下一次才開這週的對話。
    expect(pickToday(MIXED, logs, WED1, ['ptx001']).main).toEqual({ id: 'tx016', stage: 'again', done: false, said: false });
    logs.set('tx016', addSeen(logs.get('tx016') as TextLog, { day: WED1, stage: 'again' }));
    expect(pickToday(MIXED, logs, TUE2, ['ptx001']).main?.id).toBe('ptx001');
  });

  it('同一天不換篇：今天做了某一篇的只聽，之後另一篇等更久的才回來（重新登入），今天這一篇不變', () => {
    const waiting = new Map([
      ['tx016', log({ day: TUE1, stage: 'first' }, { day: TUE2, stage: 'again' })],
      ['ptx001', log({ day: '2026-12-22', stage: 'first' })],
    ]);
    // 沒有 ptx001 的時候（登出），今天做的是 tx016 的只聽；重新登入後 ptx001 等得更久。
    expect(pickToday(MIXED, waiting, TUE2, []).main).toEqual({ id: 'tx016', stage: 'again', done: true, said: false });
    // 隔天才輪到它。
    expect(pickToday(MIXED, waiting, WED2, []).main).toEqual({ id: 'ptx001', stage: 'again', done: false, said: false });
  });

  it('同一天不換篇：今天重述過、也說了那一句，之後才有新的可以開，今天還是算做完', () => {
    const logs = new Map([
      ['tx016', log({ day: TUE1, stage: 'first' }, { day: WED1, stage: 'again' }, { day: TUE2, stage: 'retell' })],
      ['tx017', log({ day: TUE2, stage: 'first' }, { day: WED2, stage: 'again' }, { day: TUE3, stage: 'retell' })],
      // WED3：沒有新的可以開，重述了 tx016，也說了。
    ]);
    logs.set('tx016', addSeen(logs.get('tx016') as TextLog, { day: WED3, stage: 'retell', said: true }));
    expect(pickToday(MIXED, logs, WED3, ['ptx001']).main).toEqual({ id: 'tx016', stage: 'retell', done: true, said: true });
  });

  it('排在前面先做的重述不會被當成今天這一篇', () => {
    const logs = new Map([
      ['tx016', log({ day: TUE1, stage: 'first' }, { day: WED1, stage: 'again' }, { day: TUE2, stage: 'retell' })],
    ]);
    const pick = pickToday(MIXED, logs, TUE2);
    expect(pick.before).toEqual({ id: 'tx016', stage: 'retell', done: true });
    expect(pick.main).toEqual({ id: 'tx017', stage: 'first', done: false, said: false });
  });

  it('文章從內容裡不見了（登出）：它的紀錄留著，但不會被挑到', () => {
    const logs = new Map([['ptx001', log({ day: TUE1, stage: 'first' })]]);
    const publicOnly = MIXED.filter((t) => !t.id.startsWith('ptx') && t.id !== 'tx001');
    expect(pickToday(publicOnly, logs, WED1).main).toEqual({ id: 'tx016', stage: 'first', done: false, said: false });
  });
});
