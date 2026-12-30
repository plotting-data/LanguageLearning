import type { PathStage } from '../core/reading';

// 今天這一篇要走哪幾個小步驟，以及第三步說哪一句。純函式，畫面在 TextPath.tsx。

export type PathStep = 'listen' | 'gist' | 'read' | 'relisten' | 'roleplay' | 'retell';

/**
 * - first：聽（原文遮住）→ 說說大意 → 讀 → 再聽一遍
 * - again：只聽；是對話就接「你來說」
 * - retell：重述
 */
export function pathSteps(stage: PathStage, canRoleplay: boolean): PathStep[] {
  if (stage === 'first') return ['listen', 'gist', 'read', 'relisten'];
  if (stage === 'again') return canRoleplay ? ['listen', 'roleplay'] : ['listen'];
  return ['retell'];
}

export const STEP_TITLE: Record<PathStep, string> = {
  listen: '先聽一遍',
  gist: '說說大意',
  read: '讀一遍',
  relisten: '再聽一遍',
  roleplay: '你來說',
  retell: '重述',
};

export interface SayLine {
  /** 第幾行（從 0 算）。 */
  index: number;
  /** 一句中文提示，例如「換成你自己的工作」。 */
  hint: string | undefined;
}

/** 第三步「說一句」用哪一行：文章有寫 say 就用它，沒寫或寫超出範圍就用第一行。 */
export function sayLineOf(text: { lines: readonly unknown[]; say?: { line: number; hint?: string | undefined } | undefined }): SayLine {
  const wanted = (text.say?.line ?? 1) - 1;
  const index = wanted >= 0 && wanted < text.lines.length ? wanted : 0;
  return { index, hint: text.say?.hint };
}
