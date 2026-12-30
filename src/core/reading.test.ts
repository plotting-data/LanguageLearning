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
