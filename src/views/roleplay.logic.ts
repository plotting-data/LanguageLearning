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

/**
 * 對話裡每個說話者用第幾個聲音（每個人一個聲音的語言才用得到）。
 * 使用者當的那個人（role）是第 0 個，也就是這個語言主要的聲音；其他人照出現的順序排 1、2…。
 * 沒有指定 role、或指定的人不在對話裡，就全部照出現的順序。旁白（沒有說話者的行）不在裡面。
 */
export function voiceSlots(lines: readonly RoleLine[], role?: string | undefined): Map<string, number> {
  const speakers = speakersOf(lines);
  const first = role !== undefined && speakers.includes(role) ? [role] : [];
  const order = [...first, ...speakers.filter((speaker) => !first.includes(speaker))];
  return new Map(order.map((speaker, i) => [speaker, i] as const));
}

/**
 * 預設當哪一個說話者。文章有指定（role）而且對話裡真的有這個人，就是他；
 * 不然是第二個出現的說話者，讓對方先開口。只有一個人就是他。
 */
export function defaultRole(lines: readonly RoleLine[], preferred?: string | undefined): string | undefined {
  const speakers = speakersOf(lines);
  if (preferred !== undefined && speakers.includes(preferred)) return preferred;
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
