import type { Axis } from './types';

// 語言包的主模式怎麼排今天的三步。純函式。
// 對回 LEARNING.md 的「轉移」：練你要用的那種模式。

/** 這個語言主要練哪種模式。 */
export type MainMode = 'type' | 'speak' | 'listen' | 'read';

export interface PathPlan {
  /**
   * 今天的複習先顧哪一軸：同一個項目有兩種出法時（要會用的、聽得懂就好的），出這一軸的。
   * 只有一種出法的項目不受影響。
   */
  axis: Axis;
  /** 聽讀那一篇要不要開口：你來說、重述。聽和讀為主的語言不要求。 */
  produce: boolean;
  /** 第三步：say 是拿那一篇的一句說出來；out 是站外的那一步（去看一段）。 */
  third: 'say' | 'out';
}

const PRODUCE: PathPlan = { axis: 'say', produce: true, third: 'say' };
const RECEIVE: PathPlan = { axis: 'read', produce: false, third: 'out' };

/**
 * - type、speak（德文）：複習出要會用的題；聽讀那一篇要開口；第三步說一句。
 * - listen、read（法文）：複習出聽得懂就好的題；聽讀那一篇不用開口；第三步去看一段。
 */
export function pathPlan(mode: MainMode): PathPlan {
  return mode === 'listen' || mode === 'read' ? RECEIVE : PRODUCE;
}
