import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gitCandidateFiles, scanMaterial } from './lib/private';

// 模組邊界的檢查：把 CLAUDE.md 和 docs/ARCHITECTURE.md 寫的規則變成會失敗的測試。
// 只看原始碼裡的 import，不執行程式。

const ROOT = resolve('.');
const SRC = join(ROOT, 'src');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(path);
  }
  return out;
}

const rel = (path: string) => relative(ROOT, path).split(sep).join('/');
const isTest = (file: string) => /\.test\.tsx?$/.test(file) || file.startsWith('src/test/') || file === 'src/storage/contract.ts' || file === 'src/speech/mock.ts';

/** 執行期會用到的原始碼（不含測試和測試用的輔助檔）。 */
const FILES = walk(SRC).map(rel).filter((f) => !isTest(f) && !f.endsWith('.d.ts'));
const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');

interface Import {
  spec: string;
  /** 整句是 import type（編譯後不留下任何東西）。 */
  typeOnly: boolean;
  dynamic: boolean;
  /** 相對路徑解析後的檔案（repo 相對路徑）；套件是 undefined。 */
  target: string | undefined;
}

function resolveSpec(from: string, spec: string): string | undefined {
  if (!spec.startsWith('.')) return undefined;
  const base = posix.normalize(posix.join(dirname(from), spec));
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) {
    const full = join(ROOT, candidate);
    if (existsSync(full) && statSync(full).isFile()) return candidate;
  }
  return base;
}

function importsOf(file: string): Import[] {
  const text = read(file);
  const out: Import[] = [];
  const add = (spec: string, typeOnly: boolean, dynamic: boolean) =>
    out.push({ spec, typeOnly, dynamic, target: resolveSpec(file, spec) });
  for (const m of text.matchAll(/^\s*(?:import|export)\s+(type\s+)?(?:[\w*{}\s,$]+?)\s+from\s+['"]([^'"]+)['"]/gm)) {
    add(m[2] as string, m[1] !== undefined, false);
  }
  for (const m of text.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)) add(m[1] as string, false, false);
  for (const m of text.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) add(m[1] as string, false, true);
  return out;
}

const layerOf = (file: string) => file.split('/')[1] as string;

/** 每一層可以 import 哪幾層（src/ 底下的第一層資料夾）。 */
const ALLOWED: Record<string, string[]> = {
  core: ['core'],
  content: ['core', 'content'],
  packs: ['core', 'content', 'packs'],
  // 檢視只拿資料和 callback：碰不到 storage、speech、packs。
  views: ['core', 'content', 'views'],
  storage: ['core', 'storage'],
  speech: ['speech'],
  // 和雲端講話的那一層：只拿 core 的型別，fetch 是傳進來的。
  cloud: ['core', 'cloud'],
  ui: ['ui'],
  app: ['core', 'content', 'packs', 'views', 'storage', 'speech', 'cloud', 'ui', 'app'],
};

/** 可以用哪些套件。 */
const PACKAGES: Record<string, RegExp> = {
  core: /^$/,
  content: /^zod$/,
  packs: /^(zod|preact|preact\/hooks)$/,
  views: /^(preact|preact\/hooks)$/,
  storage: /^(zod|idb)$/,
  speech: /^$/,
  cloud: /^$/,
  app: /^(preact|preact\/hooks|virtual:pwa-register|@fontsource\/.+)$/,
};

/** 只有這些檔可以用 zod。它們在執行期不載入（匯入檔的驗證是用到才載）。 */
const ZOD_FILES = FILES.filter((f) => importsOf(f).some((i) => i.spec === 'zod'));
const ZOD_ALLOWED = (file: string) =>
  file.startsWith('src/content/schema/') || /^src\/packs\/[a-z]+\/schema\.ts$/.test(file) || file === 'src/storage/export-schema.ts';
/** 有 zod 的檔，加上只為了把它們串起來的檔。 */
const SCHEMA_MODULES = new Set([...ZOD_FILES, 'src/packs/schema.ts']);

describe('模組邊界', () => {
  it('有掃到原始碼', () => {
    expect(FILES.length).toBeGreaterThan(30);
    expect(FILES).toContain('src/core/round.ts');
  });

  it('依賴只能往左指：core ← content ← packs ← app；core ← content ← views ← app；storage、speech 只依賴 core 的型別', () => {
    const problems: string[] = [];
    for (const file of FILES) {
      const layer = layerOf(file);
      const allowed = ALLOWED[layer];
      if (!allowed) {
        if (file !== 'src/env.d.ts') problems.push(`${file}：不在已知的模組裡`);
        continue;
      }
      for (const imp of importsOf(file)) {
        if (imp.target === undefined) {
          if (!(PACKAGES[layer] ?? /^$/).test(imp.spec)) problems.push(`${file} 用了套件 ${imp.spec}`);
          continue;
        }
        if (imp.target.endsWith('.css')) continue;
        const target = layerOf(imp.target);
        if (!allowed.includes(target)) problems.push(`${file} import 了 ${imp.target}（${layer} 不能依賴 ${target}）`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('storage 只拿 core 的型別和純函式，不碰 content、packs、speech', () => {
    for (const file of FILES.filter((f) => layerOf(f) === 'storage')) {
      for (const imp of importsOf(file)) {
        if (imp.target) expect(['core', 'storage'], `${file} → ${imp.target}`).toContain(layerOf(imp.target));
      }
    }
  });

  it('speech 不依賴任何其他模組', () => {
    for (const file of FILES.filter((f) => layerOf(f) === 'speech')) expect(importsOf(file), file).toEqual([]);
  });

  it('cloud 只管和雲端講話：不碰儲存、內容、畫面，fetch 是傳進來的；拿 core 的東西只拿型別', () => {
    const cloud = FILES.filter((f) => layerOf(f) === 'cloud');
    expect(cloud.length).toBeGreaterThan(1);
    for (const file of cloud) {
      for (const imp of importsOf(file)) {
        expect(imp.target, `${file} 用了套件 ${imp.spec}`).toBeDefined();
        expect(['core', 'cloud'], `${file} → ${String(imp.target)}`).toContain(layerOf(imp.target as string));
        if (layerOf(imp.target as string) === 'core') expect(imp.typeOnly, `${file} → ${String(imp.target)}`).toBe(true);
      }
      const text = read(file).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(text, file).not.toMatch(/\bfetch\(|\bwindow\b|\bdocument\b|\bnavigator\b|indexedDB|localStorage|sessionStorage/);
    }
  });

  it('整個站只有 app 那一層接雲端；登入用的東西只走 StorageAdapter 的 getLocal／setLocal', () => {
    for (const file of FILES) {
      if (layerOf(file) === 'app' || layerOf(file) === 'cloud') continue;
      for (const imp of importsOf(file)) {
        if (imp.target) expect(layerOf(imp.target), `${file} → ${imp.target}`).not.toBe('cloud');
      }
    }
    // 不用任何登入的 SDK：直接用瀏覽器的 fetch。
    const pkg = JSON.parse(read('package.json')) as { dependencies: Record<string, string> };
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['@fontsource/ibm-plex-sans', '@fontsource/newsreader', 'idb', 'preact', 'zod']);
    // 裝置專用的資料（鑰匙在裡面）只有雲端的服務可以讀寫；另外語音的服務記一筆「使用者在這台裝置自己選的是哪個聲音」
    // （鍵是 voiceChosen，和鑰匙無關；聲音的識別碼每台裝置不一樣，不該跟著匯出檔到別台）。
    // 看的是「某個物件的 getLocal／setLocal」，或從物件裡拆出來；元件自己叫 setLocal 的 useState 不算。
    const strip = (text: string) => text.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const touchesLocal = (text: string) => /[\w)\]]\s*\??\.\s*[gs]etLocal\b|\[\s*['"`][gs]etLocal|\{[^{}]*\b[gs]etLocal\b[^{}]*\}\s*=/.test(text);
    for (const sample of ['storage.setLocal(k, v)', 'db.getLocal(k)', 'app.storage?.getLocal(k)', 'const { setLocal } = storage;', "storage['getLocal'](k)"]) {
      expect(touchesLocal(sample), sample).toBe(true);
    }
    expect(touchesLocal('const [local, setLocal] = useState();\n  setLocal(undefined);')).toBe(false);
    const users = FILES.filter((f) => layerOf(f) !== 'storage' && touchesLocal(strip(read(f))));
    expect(users).toEqual(['src/app/services/cloud.ts', 'src/app/services/speech.ts']);
    // 語音的服務只碰它自己那一個鍵。
    expect(strip(read('src/app/services/speech.ts')).match(/[gs]etLocal\(([^,)]*)/g)?.every((call) => call.endsWith('(VOICE_CHOSEN_KEY'))).toBe(true);
  });

  it('drill（packs）不直接碰儲存和語音', () => {
    for (const file of FILES.filter((f) => layerOf(f) === 'packs')) {
      const text = read(file);
      expect(text, file).not.toMatch(/indexedDB|speechSynthesis|SpeechSynthesisUtterance|localStorage/);
    }
  });

  it('檢視（views）只依賴 core 和 content，而且拿 content 的東西只拿型別', () => {
    const views = FILES.filter((f) => layerOf(f) === 'views');
    expect(views.length).toBeGreaterThan(5);
    for (const file of views) {
      for (const imp of importsOf(file)) {
        if (!imp.target || imp.target.endsWith('.css')) continue;
        expect(['core', 'content', 'views'], `${file} → ${imp.target}`).toContain(layerOf(imp.target));
        if (layerOf(imp.target) === 'content') expect(imp.typeOnly, `${file} → ${imp.target}`).toBe(true);
      }
      expect(read(file), file).not.toMatch(/indexedDB|speechSynthesis|SpeechSynthesisUtterance|localStorage/);
      // 檢視不分語言：內容是哪個語言由 lang 傳進來。
      expect(read(file), file).not.toMatch(/lang="(de|es|en|ja|fr)"/);
    }
  });

  it('只有 storage/idb.ts 碰 IndexedDB；只有 speech/tts.ts 碰 speechSynthesis', () => {
    for (const file of FILES) {
      const text = read(file).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      if (file !== 'src/storage/idb.ts') expect(text, file).not.toMatch(/\bindexedDB\b|\bIDBKeyRange\b|from 'idb'/);
      if (file !== 'src/speech/tts.ts') expect(text, file).not.toMatch(/\bspeechSynthesis\b|new SpeechSynthesisUtterance/);
      expect(text, file).not.toMatch(/\blocalStorage\b|\bsessionStorage\b/);
    }
  });
});

describe('zod 不進首頁的載入量', () => {
  it('只有 schema 檔可以用 zod', () => {
    expect(ZOD_FILES.filter((f) => !ZOD_ALLOWED(f))).toEqual([]);
    expect(ZOD_FILES.length).toBeGreaterThan(3);
  });

  it('其他檔拿 schema 檔的東西只能 import type；真的要用就動態載入', () => {
    const problems: string[] = [];
    for (const file of FILES) {
      if (SCHEMA_MODULES.has(file)) continue;
      for (const imp of importsOf(file)) {
        if (!imp.target || !SCHEMA_MODULES.has(imp.target)) continue;
        if (!imp.typeOnly && !imp.dynamic) problems.push(`${file} 從 ${imp.target} 拿了執行期的東西；改成 import type，或把常數搬到沒有 zod 的檔`);
      }
    }
    expect(problems).toEqual([]);
  });
});

describe('硬規則', () => {
  const strip = (text: string) => text.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

  it('執行期不讀 import/', () => {
    for (const file of FILES) expect(strip(read(file)), file).not.toMatch(/['"`](?:\.{0,2}\/)*import\//);
  });

  it('資源路徑不寫死，都從 BASE_URL 來', () => {
    for (const file of FILES) {
      expect(strip(read(file)), file).not.toMatch(/['"`]\/(content|assets)\/|['"`]\/sw\.js|['"`]\/manifest/);
    }
    expect(read('src/app/main.tsx')).toContain('import.meta.env.BASE_URL');
  });

  it('練習、回合、檢視裡沒有計時器、倒數、量時間的東西', () => {
    const scoped = FILES.filter(
      (f) =>
        f.startsWith('src/core/') ||
        f.startsWith('src/packs/') ||
        f.startsWith('src/views/') ||
        f === 'src/app/screens/Round.tsx' ||
        f === 'src/app/services/round.ts' ||
        f === 'src/app/speaker.ts' ||
        // 首頁和今天的路：今天做到哪是從紀錄推導的，不靠計時。
        f === 'src/app/screens/Home.tsx' ||
        f === 'src/app/screens/Today.tsx' ||
        f === 'src/app/services/today.ts' ||
        f === 'src/app/services/reading.ts' ||
        // 語言首頁、計畫頁和它們的字與數字：今天可以做什麼、做到哪裡，也都是從紀錄推導的。
        f === 'src/app/screens/LangHome.tsx' ||
        f === 'src/app/screens/Plan.tsx' ||
        f === 'src/app/screens/Steps.tsx' ||
        f === 'src/app/services/steps.ts' ||
        f === 'src/app/services/progress.ts' ||
        // 可理解度：已會字集從紀錄推導，不看花了多久。
        f === 'src/app/services/coverage.ts',
    );
    expect(scoped.length).toBeGreaterThan(30);
    for (const file of scoped) {
      expect(strip(read(file)), file).not.toMatch(/setTimeout|setInterval|requestAnimationFrame|performance\.now|Date\.now|elapsed|countdown|stopwatch/i);
    }
  });

  it('檢視不出題、不寫作答紀錄：整個 app 只有回合服務寫作答紀錄和回合紀錄', () => {
    const writes = /\b(recordAnswer|markAnswer|saveRound|setItemState)\(/;
    const writers = FILES.filter((f) => (layerOf(f) === 'app' || layerOf(f) === 'views' || layerOf(f) === 'packs') && writes.test(strip(read(f))));
    expect(writers).toEqual(['src/app/services/round.ts']);
    // 檢視也不判題、不抽題。
    for (const file of FILES.filter((f) => layerOf(f) === 'views')) {
      expect(strip(read(file)), file).not.toMatch(/\.judge\(|planRound\(|prepareRound\(|applyAnswer\(/);
    }
  });

  it('三種時間互不引用：週表（schedule）、週計畫（plan）、複習到期（srs）', () => {
    const times = ['src/core/schedule.ts', 'src/core/plan.ts', 'src/core/srs.ts'];
    for (const file of times) {
      expect(FILES, file).toContain(file);
      const others = times.filter((t) => t !== file);
      for (const imp of importsOf(file)) expect(others, `${file} → ${String(imp.target)}`).not.toContain(imp.target);
    }
    // 今天的路和讀聽紀錄只吃呼叫端查好的事實，不自己去看這三種時間。
    // 把它們合起來的地方是 src/app/services/today.ts。
    // 可理解度也一樣：每題是不是弱的由呼叫端查好傳進來，它自己不看到期。
    for (const file of ['src/core/daily.ts', 'src/core/reading.ts', 'src/core/coverage.ts', 'src/core/gloss.ts']) {
      expect(FILES, file).toContain(file);
      for (const imp of importsOf(file)) expect(times, `${file} → ${String(imp.target)}`).not.toContain(imp.target);
    }
  });

  it('讀聽紀錄只有 services/reading.ts 寫；首頁只寫「今天碰過」和週表', () => {
    const strip2 = (text: string) => text.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const packWriters = FILES.filter((f) => layerOf(f) === 'app' && /\bsetPackState\(/.test(strip2(read(f))));
    expect(packWriters.sort()).toEqual(['src/app/services/plan.ts', 'src/app/services/reading.ts']);
    const home = strip2(read('src/app/screens/Home.tsx'));
    expect(home).not.toMatch(/setPackState\(|recordSeen\(|recordSaid\(/);
    expect(strip2(read('src/app/services/today.ts'))).not.toMatch(/\b(set\w+|patch\w+|touch|record\w+|save\w+)\(/);
    // 可理解度只讀不寫：點字紀錄和讀聽紀錄一樣，由 services/reading.ts 寫。
    expect(strip2(read('src/app/services/coverage.ts'))).not.toMatch(/\b(set\w+|patch\w+|touch|record\w+|save\w+)\(/);
    // 計畫做到哪、三步的字也只讀不寫：數字和字都是從紀錄算出來給人看的。
    for (const file of ['src/app/services/progress.ts', 'src/app/services/steps.ts']) {
      expect(strip2(read(file)), file).not.toMatch(/\b(set\w+|patch\w+|touch|record\w+|save\w+)\(/);
    }
  });

  it('檢視不記點字：只通知外面（onLookup），紀錄由 app 那一層寫', () => {
    for (const file of FILES.filter((f) => layerOf(f) === 'views')) {
      expect(strip(read(file)), file).not.toMatch(/recordLookup\(|addGlossClick\(|setPackState\(/);
    }
    const callers = FILES.filter((f) => /\brecordLookup\(/.test(strip(read(f))) && f !== 'src/app/services/reading.ts');
    expect(callers).toEqual(['src/app/screens/Texts.tsx']);
  });

  it('使用者資料的型別裡沒有作答時間長度', () => {
    const types = strip(read('src/core/types.ts'));
    expect(types).not.toMatch(/elapsed|duration|durationMs|startedAt|timeMs|seconds/i);
  });

  it('亂數和現在時間是注入的：core 和 drill 的邏輯不直接呼叫', () => {
    for (const file of FILES.filter((f) => f.startsWith('src/core/') || f.endsWith('.logic.ts'))) {
      const text = strip(read(file));
      if (file !== 'src/core/rng.ts') expect(text, file).not.toMatch(/Math\.random/);
      if (file !== 'src/core/day.ts') expect(text, file).not.toMatch(/new Date\(\s*\)/);
    }
  });

  // src/ 底下的程式在這裡擋；站裡獨立的靜態頁（public/ 底下）由 scripts/site-pages.test.ts 擋同一件事。
  it('執行期的程式不用 regex 的 lookbehind：舊一點的 iPhone（iOS 16.4 之前）不認得，整個站會載不起來', () => {
    for (const file of FILES) expect(strip(read(file)), file).not.toMatch(/\(\?<[=!]/);
  });

  it('沒有 streak、XP、排行這類東西', () => {
    for (const file of FILES) expect(strip(read(file)), file).not.toMatch(/\bstreak\b|\bxp\b|leaderboard|排行榜|連勝/i);
  });

  it('純邏輯的檔都在不含 DOM 的 tsconfig 裡', () => {
    const pure = JSON.parse(read('tsconfig.pure.json')) as { compilerOptions: { lib: string[] }; include: string[] };
    expect(pure.compilerOptions.lib.some((l) => /dom/i.test(l))).toBe(false);
    expect(pure.include).toEqual(
      expect.arrayContaining(['src/core', 'src/content/schema', 'src/content/private.ts', 'src/cloud', 'src/packs/**/*.logic.ts', 'src/views/**/*.logic.ts']),
    );
  });
});

describe('公開 repo 的保護', () => {
  it('.gitignore 擋住 import/ 和 out/', () => {
    const lines = readFileSync(join(ROOT, '.gitignore'), 'utf8').split('\n').map((l) => l.trim());
    expect(lines).toContain('import/');
    expect(lines).toContain('out/');
  });

  it('會進 git 的檔裡沒有不公開的教材，也沒有像鑰匙的字串', () => {
    // 不公開的教材放在另一個不公開的 repo（docs/ARCHITECTURE.md 第 18 節）。規則在 lib/private.ts，
    // npm run build 的 check:private 用的是同一套；這裡再跑一次，CI 才會在測試這一步就擋下來。
    const files = gitCandidateFiles(ROOT);
    expect(files.length).toBeGreaterThan(100);
    expect(scanMaterial(files).map(({ file, problem }) => `${rel(file)}：${problem}`)).toEqual([]);
  });

  it('公開的程式裡沒有寫教材庫在誰的帳號底下', () => {
    for (const file of FILES) expect(read(file), file).not.toMatch(/api\.github\.com\/repos\/[A-Za-z0-9]/);
  });

  it('部署流程在發佈前會跑驗證和測試', () => {
    const workflow = readFileSync(join(ROOT, '.github/workflows/deploy.yml'), 'utf8');
    const order = ['npm ci', 'npm run validate:content', 'npm test', 'npm run build', 'upload-pages-artifact'].map((s) => workflow.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(workflow).toContain('BASE_PATH: ${{ steps.pages.outputs.base_path }}');
  });
});
