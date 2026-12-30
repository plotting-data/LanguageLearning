import { toDay, type Clock } from '../../core/day';
import type { ExportFile } from '../../core/transfer';
import type { StorageAdapter } from '../../storage/adapter';
import type { ParseResult } from '../../storage/export-schema';

// 匯出與匯入的檔案處理。驗證（zod）是用到才載入的，不放進首頁的載入量。

export interface ExportedFile {
  filename: string;
  text: string;
  file: ExportFile;
}

export async function buildExport(storage: StorageAdapter, clock: Clock, appVersion: string): Promise<ExportedFile> {
  const now = clock.now();
  const file = await storage.exportAll({ appVersion, now: now.toISOString() });
  return { filename: `langapp-${toDay(now)}.json`, text: `${JSON.stringify(file, null, 1)}\n`, file };
}

/** 讀使用者選的檔，檢查版本與形狀。 */
export async function readImport(text: string): Promise<ParseResult> {
  const { parseExportText } = await import('../../storage/export-schema');
  return parseExportText(text);
}

/** 用瀏覽器的下載把檔案交給使用者。 */
export function downloadText(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // 馬上收回的話，有些瀏覽器會來不及開始下載。
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** 手機上用分享面板（AirDrop、存到檔案）比較順。瀏覽器不支援就回 false。 */
export async function shareText(filename: string, text: string): Promise<boolean> {
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function' || typeof File === 'undefined') {
    return false;
  }
  const file = new File([text], filename, { type: 'application/json' });
  if (!navigator.canShare({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file], title: filename });
    return true;
  } catch (error) {
    // 使用者自己關掉分享面板不算失敗。
    return (error as DOMException | undefined)?.name === 'AbortError';
  }
}
