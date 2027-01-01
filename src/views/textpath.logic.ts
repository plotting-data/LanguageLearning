import { splitWord } from '../core/gloss';
import type { PathStage } from '../core/reading';

// 今天這一篇要走哪幾個小步驟，以及第三步說哪一句。純函式，畫面在 TextPath.tsx。

export type PathStep = 'intro' | 'listen' | 'gist' | 'read' | 'relisten' | 'roleplay' | 'retell' | 'check';

export interface PathOptions {
  /**
   * 要不要開口（你來說、重述）。聽和讀為主的語言是 false（src/core/path.ts 的 pathPlan）。
   * 沒給就是要。
   */
  produce?: boolean | undefined;
  /** 這一篇有寫大意（intro）：第一次聽讀之前先讀它。 */
  intro?: boolean | undefined;
}

/**
 * 要開口的語言（德文）：
 * - first：聽（原文遮住）→ 說說大意 → 讀 → 再聽一遍
 * - again：只聽；是對話就接「你來說」
 * - retell：重述
 *
 * 聽和讀為主的語言（法文）都不用開口：
 * - first：一樣
 * - again：只聽
 * - retell：不看字再聽一遍 → 說說大意 → 打開原文對照
 *
 * 文章有寫大意的話，first 的最前面多一步「先讀大意」。「說說大意」一直是用中文說。
 */
export function pathSteps(stage: PathStage, canRoleplay: boolean, options: PathOptions = {}): PathStep[] {
  const produce = options.produce !== false;
  if (stage === 'first') return [...(options.intro === true ? (['intro'] as const) : []), 'listen', 'gist', 'read', 'relisten'];
  if (stage === 'again') return produce && canRoleplay ? ['listen', 'roleplay'] : ['listen'];
  return produce ? ['retell'] : ['listen', 'gist', 'check'];
}

export const STEP_TITLE: Record<PathStep, string> = {
  intro: '先讀大意',
  listen: '先聽一遍',
  gist: '說說大意',
  read: '讀一遍',
  relisten: '再聽一遍',
  roleplay: '你來說',
  retell: '重述',
  check: '對照原文',
};

/**
 * 站外的那一步：同一段去看三次，每一次的看法不一樣（先靠字幕看懂，再只看這個語言的字幕，最後不看字幕）。
 * 寫成字幕可以切換、或直接印在畫面上的影片都適用的說法。langName 是這個語言的名字（法文）。
 */
export function outHint(stage: PathStage, langName: string): string {
  if (stage === 'first') return '這一次：靠字幕看懂在講什麼，中文或英文的都可以。';
  if (stage === 'again') return `這一次：同一段，只看${langName}字幕。`;
  return '這一次：同一段，先不看字幕；卡住的地方再看。';
}

/** 站外的連結只開 https 的；其他的當成沒有連結。 */
export function safeOutUrl(url: string | undefined): string | undefined {
  const trimmed = (url ?? '').trim();
  return /^https:\/\/\S+$/i.test(trimmed) ? trimmed : undefined;
}

/**
 * 拆開查的字（法文的 l'addition）：哪一段沒有查到註解。都查到了就是空字串。
 * parts 是查到的那幾段（GlossHit.part）；整個字就查到的不用問這個。
 *
 * 照「段」比，不從字串裡刪：查到的 la 不會把 laisse-la 的 laisse 削掉一塊。
 * 一段查到的可以是連字號連著的一串（qu'est-ce 的 est-ce）。
 */
export function uncoveredPart(word: string, parts: readonly string[]): string {
  const straight = (text: string) => text.replace(/’/g, "'");
  const pieces = splitWord(straight(word)).map((piece) => ({ text: piece.text, covered: false }));
  for (const part of new Set(parts.map(straight))) {
    const want = splitWord(part).map((piece) => piece.text.toLowerCase());
    if (want.length === 0) continue;
    for (let i = 0; i + want.length <= pieces.length; i += 1) {
      const run = pieces.slice(i, i + want.length);
      if (run.every((piece, k) => !piece.covered && piece.text.toLowerCase() === want[k])) for (const piece of run) piece.covered = true;
    }
  }
  // 沒查到的幾段接回去：縮寫的那一段後面直接接，其他的用連字號。
  let out = '';
  for (const piece of pieces) {
    if (piece.covered) continue;
    out += out !== '' && !out.endsWith("'") ? `-${piece.text}` : piece.text;
  }
  return out;
}

/**
 * 一行要念的字：有另外寫念法（say）就念它，沒有就念原文。
 * 畫面上顯示的、查字用的一律是原文；只有交給語音的那一串用這個。
 */
export function spokenText(line: { text: string; say?: string | undefined }): string {
  return line.say ?? line.text;
}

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
