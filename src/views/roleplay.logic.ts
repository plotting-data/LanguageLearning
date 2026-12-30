// 「你來說」的流程：對話裡選一個說話者當自己。
// 對方的台詞和旁白自動播，輪到我的台詞時停下來，只給中文。純函式。

export interface RoleLine {
  speaker?: string | undefined;
}

/** 這篇對話有哪些說話者，照出現的順序。 */
export function speakersOf(lines: readonly RoleLine[]): string[] {
  const seen: string[] = [];
  for (const line of lines) {
    if (line.speaker !== undefined && !seen.includes(line.speaker)) seen.push(line.speaker);
  }
  return seen;
}

/** 預設當第二個出現的說話者，讓對方先開口。只有一個人就是他。 */
export function defaultRole(lines: readonly RoleLine[]): string | undefined {
  const speakers = speakersOf(lines);
  return speakers[1] ?? speakers[0];
}

/** 從第 from 行起，下一句我的台詞在第幾行。沒有了就回行數（表示說完了）。 */
export function nextMine(lines: readonly RoleLine[], me: string, from: number): number {
  for (let i = Math.max(0, from); i < lines.length; i++) {
    if (lines[i]?.speaker === me) return i;
  }
  return lines.length;
}

export interface RoleStep {
  /** 要自動播的行：第 from 行到第 to 行之前（對方的台詞和旁白）。 */
  auto: { from: number; to: number };
  /** 接著停在哪一行等我說。等於行數就是說完了。 */
  at: number;
}

/** 開始：播到我的第一句之前。 */
export function startRole(lines: readonly RoleLine[], me: string): RoleStep {
  const at = nextMine(lines, me, 0);
  return { auto: { from: 0, to: at }, at };
}

/** 我說完第 at 行之後：播到我的下一句之前。 */
export function advanceRole(lines: readonly RoleLine[], me: string, at: number): RoleStep {
  const next = nextMine(lines, me, at + 1);
  return { auto: { from: Math.min(at + 1, lines.length), to: next }, at: next };
}
