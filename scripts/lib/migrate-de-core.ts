import type { Link } from '../../src/content/schema/link';
import { CONTENT_SCHEMA_VERSION } from '../../src/content/version';
import { matchesWhere, type Where } from '../../src/core/drill';
import { norm } from '../../src/core/normalize';
import { DE_ITEM_FILES, DE_OBJECT_FILES, type DeItemFile } from '../../src/packs/de/schema';
import { formatItems, formatObject } from './json-format';

// 舊德文頁的 db 匯出 → content/de/*.json。純函式：不讀檔、不寫檔。
// 轉換規則見 docs/CONTENT.md 的「從舊資料轉換」。

/**
 * 這支轉換會產生的項目檔。有兩個不在裡面，重跑轉換也不會動到它們：
 * - texts.json：舊資料沒有文章。前兩篇是 scripts/build-de-texts.ts 從句子組的，之後的直接寫在 JSON。
 * - words.json：基礎字表是 1C 才有的，直接寫在 JSON。
 */
const NOT_MIGRATED: readonly DeItemFile[] = ['texts', 'words'];
export const MIGRATED_ITEM_FILES: readonly DeItemFile[] = DE_ITEM_FILES.filter((name) => !NOT_MIGRATED.includes(name));

/**
 * pack.json 裡不是從舊資料來的設定：核心集、可理解度的級距、網路上的資源。它們只存在 pack.json，
 * 所以重跑轉換時要從現有的檔帶過來，不然會無聲無息地不見。
 */
export const KEPT_PACK_KEYS = ['core', 'coverage', 'resources'] as const;

/** 把現有 pack.json 裡手寫的設定接回剛轉出來的那一份。轉換自己有產生的鍵不蓋。 */
export function keepPackSettings(migrated: Record<string, unknown>, existing: unknown): Record<string, unknown> {
  if (existing === null || typeof existing !== 'object' || Array.isArray(existing)) return migrated;
  const out = { ...migrated };
  for (const key of KEPT_PACK_KEYS) {
    const value = (existing as Record<string, unknown>)[key];
    if (value !== undefined && out[key] === undefined) out[key] = value;
  }
  return out;
}

type Raw = Record<string, unknown>;

/**
 * 轉換時套用的人工改寫：id → 要換掉或加上的欄位。值是 null 就拿掉那個欄位。
 * 另外有一個不是 id 的鍵 `plan`：改週計畫最外層的說明（只能改 notes）。
 */
export type Overrides = Record<string, Record<string, unknown>>;

/** 改寫表裡指週計畫的那個鍵。項目的 id 一定有數字，所以不會撞。 */
export const PLAN_OVERRIDE_KEY = 'plan';

/** 每筆尾端的共通欄位，照這個順序排在最後。 */
const TAIL_KEYS = ['note', 'reply', 'sets', 'order', 'addedOn', 'rev', 'checkedOn'] as const;

/** 改寫表新加的欄位會落在物件的最後面；把共通欄位排回尾端，檔案裡的順序才會和手寫的一樣。 */
function settleTail(item: Raw): void {
  const saved = TAIL_KEYS.filter((key) => key in item).map((key) => [key, item[key]] as const);
  for (const [key] of saved) delete item[key];
  for (const [key, value] of saved) item[key] = value;
}

/**
 * 轉換時不帶過去的項目：檔名（不含 .json）→ 條件。條件和「去練」連結的 where 同一種寫法，
 * 用的是新的欄位名。符合的項目不寫進 content/，其他項目指到它們的 id 也一併拿掉。
 *
 * content/ 是公開的。課本與老師講義的句子不放進去（docs/ARCHITECTURE.md 第 14 節），
 * 這份規則讓重跑轉換時不會把它們寫回來。
 */
export type ExcludeRules = Partial<Record<DeItemFile, Where>>;

export interface MigrateInput {
  items: Raw[];
  meta: Raw;
  overrides?: Overrides;
  exclude?: ExcludeRules;
}

export interface MigrateReport {
  /** 每個檔幾筆。 */
  counts: Record<string, number>;
  /** 改名的欄位：「noun.tips → note」→ 筆數。 */
  renamed: Record<string, number>;
  /** 丟掉的欄位：「noun.themeLabel」→ 筆數。 */
  dropped: Record<string, number>;
  /** 搜尋字的去練碼解成了哪些文法卡。 */
  resolved: { where: string; code: string; ids: string[] }[];
  /** 套用了改寫的 id。 */
  overridden: string[];
  /** 照排除規則沒帶過去的項目：檔名 → id。 */
  excluded: Record<string, string[]>;
  /** 因為指到被排除的項目而拿掉 id 的欄位：「nouns.sentenceIds」→ 改了幾筆。 */
  unlinked: Record<string, number>;
  warnings: string[];
}

export interface MigrateOutput {
  files: Record<string, unknown>;
  report: MigrateReport;
}

// ───────── 舊頁面寫死在程式裡的顯示名與預設值 ─────────
// labels 的分組名和「去練」連結的條件欄位同名（kind、sets、caseType、artType、gender），
// 範圍的顯示名就能直接查表。

const TAG_LABELS: Record<string, string> = {
  sein: 'sein',
  haben: 'haben',
  koennen: 'können',
  moechten: 'möchten',
  moegen: 'mögen',
  'akk-m': '陽性受格',
  akk: '受格',
  kein: 'kein 否定',
  nicht: 'nicht 否定',
  bracket: '句子括弧',
  inversion: '倒裝',
  dieser: 'dieser',
  gern: 'gern',
  adj: '形容詞',
  plural: '複數',
  number: '數字',
  age: '年齡',
  job: '職業',
  origin: '來自',
  wq: 'W-問句',
  ynq: 'Ja/Nein 問句',
  tekamolo: '時間→方式→地點',
  separable: '可分動詞',
  pronoun: '代名詞',
  dativ: '第三格',
  perfekt: '過去式',
  article0: '不加冠詞',
  modal: '情態動詞',
  verbend: '規則字尾',
};

const LABELS: Record<string, Record<string, string>> = {
  gender: { m: 'der', f: 'die', n: 'das', pl: '複數' },
  kind: { regular: '規則', irregular: '不規則', modal: '情態', vowel: '母音變化', separable: '可分' },
  sets: { core: '五核心' },
  person: { ich: 'ich', du: 'du', er: 'er / sie / es', wir: 'wir', ihr: 'ihr', sie: 'sie / Sie' },
  caseType: { nom: '主格', akk: '受格', dat: '第三格' },
  artType: { def: 'der/die/das', indef: 'ein', neg: 'kein', contr: '介詞+冠詞' },
  // 句子的來源。舊頁面沒有這一組，是站自己要用的（句子庫的分組、句子練習的範圍）。
  source: { own: '我寫的', textbook: '課本', claude: '對話裡的' },
  planKind: { verbs: '動詞', nouns: '名詞', grammar: '文法', output: '輸出', check: '驗收' },
};

const CASE_OPTIONS: Record<string, string[]> = {
  def: ['der', 'die', 'das', 'den', 'dem'],
  indef: ['ein', 'eine', 'einen', 'einem', 'einer'],
  neg: ['kein', 'keine', 'keinen', 'keinem', 'keiner'],
};

/** 舊頁面「五核心」動詞是寫死的原形清單，現在改成項目上的 sets: ["core"]。 */
const CORE_VERBS = ['sein', 'haben', 'können', 'möchten', 'mögen'];

const PERSON_ORDER = ['ich', 'du', 'er', 'wir', 'ihr', 'sie'];

const TYPE_FILE: Record<string, DeItemFile> = {
  noun: 'nouns',
  verb: 'verbs',
  case: 'cases',
  order: 'orders',
  time: 'times',
  number: 'numbers',
  sentence: 'sentences',
  grammar: 'grammar',
  error: 'errors',
};

/** 每筆都有、不必一一處理的欄位。_version 和 _updatedAt 是舊 db 的欄位，丟掉。 */
const COMMON = ['id', 'type', 'order', 'addedOn', 'rev', 'checkedOn', 'reply'];
const DB_FIELDS = ['_version', '_updatedAt'];

// ───────── 小工具 ─────────

function bump(map: Record<string, number>, key: string): void {
  map[key] = (map[key] ?? 0) + 1;
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
}

function list(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out = value.filter((v): v is string => typeof v === 'string' && v !== '');
  return out.length > 0 ? out : undefined;
}

/** 拿掉值是 undefined 的鍵，保留鍵的順序。 */
function compact<T extends Raw>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

function compare(a: Raw, b: Raw): number {
  const oa = Number(a.order ?? 0);
  const ob = Number(b.order ?? 0);
  if (oa !== ob) return oa - ob;
  return String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0;
}

// ───────── 轉換 ─────────

export function migrateDe(input: MigrateInput): MigrateOutput {
  const report: MigrateReport = {
    counts: {},
    renamed: {},
    dropped: {},
    resolved: [],
    overridden: [],
    excluded: {},
    unlinked: {},
    warnings: [],
  };
  const warn = (message: string) => report.warnings.push(message);

  /** 每筆尾端的共通欄位。 */
  const tail = (it: Raw, note: unknown, sets?: string[]) =>
    compact({
      note: text(note),
      reply: text(it.reply),
      sets,
      order: it.order,
      addedOn: it.addedOn,
      rev: it.rev,
      checkedOn: text(it.checkedOn),
    });

  /** 記下丟掉的欄位，並檢查有沒有沒處理到的欄位：寧可吵，不要默默漏掉資料。 */
  const account = (it: Raw, handled: readonly string[], dropped: readonly string[] = []) => {
    const type = String(it.type);
    for (const key of [...DB_FIELDS, ...dropped]) if (key in it) bump(report.dropped, `${type}.${key}`);
    const known = new Set([...COMMON, ...DB_FIELDS, ...handled, ...dropped]);
    for (const key of Object.keys(it)) {
      if (!known.has(key)) warn(`${String(it.id)}：欄位 ${key} 沒有轉換規則，沒有帶過去`);
    }
  };
  const renamed = (it: Raw, from: string, to: string) => {
    const value = it[from];
    const present = Array.isArray(value) ? value.length > 0 : text(value) !== undefined;
    if (present) bump(report.renamed, `${String(it.type)}.${from} → ${to}`);
  };

  const byType = new Map<string, Raw[]>();
  for (const it of input.items) {
    const type = String(it.type);
    if (!TYPE_FILE[type]) {
      warn(`${String(it.id)}：不認得的型態 ${type}，沒有帶過去`);
      continue;
    }
    const group = byType.get(type);
    if (group) group.push(it);
    else byType.set(type, [it]);
  }
  const of = (type: string) => (byType.get(type) ?? []).slice().sort(compare);

  const meta = input.meta;
  const schema = (meta.schema ?? {}) as Raw;
  const themeLabels = (schema.themes ?? {}) as Record<string, string>;

  // 名詞。主題的顯示名搬到 pack.json，照第一次出現的順序排。
  const themes: { id: string; label: string }[] = [];
  const nouns = of('noun').map((it) => {
    const theme = String(it.theme);
    const label = themeLabels[theme] ?? text(it.themeLabel) ?? theme;
    if (!themes.some((t) => t.id === theme)) themes.push({ id: theme, label });
    if (text(it.themeLabel) !== undefined && it.themeLabel !== label) {
      warn(`${String(it.id)}：themeLabel「${String(it.themeLabel)}」和主題表的「${label}」不同，用主題表的`);
    }
    renamed(it, 'tips', 'note');
    account(it, ['de', 'gender', 'plural', 'fem', 'ipa', 'zh', 'theme', 'sentenceIds', 'tips'], ['themeLabel']);
    return compact({
      id: it.id,
      type: 'noun',
      de: it.de,
      gender: it.gender,
      plural: text(it.plural),
      fem: text(it.fem),
      ipa: text(it.ipa),
      zh: it.zh,
      theme,
      sentenceIds: list(it.sentenceIds),
      ...tail(it, it.tips),
    });
  });

  const verbs = of('verb').map((it) => {
    const forms = (it.forms ?? {}) as Record<string, unknown>;
    renamed(it, 'notes', 'note');
    account(it, ['inf', 'forms', 'kind', 'aux', 'pp', 'ipa', 'zh', 'sentenceIds', 'notes']);
    return compact({
      id: it.id,
      type: 'verb',
      inf: it.inf,
      forms: Object.fromEntries(PERSON_ORDER.map((p) => [p, forms[p]])),
      kind: it.kind,
      aux: text(it.aux),
      pp: text(it.pp),
      ipa: text(it.ipa),
      zh: it.zh,
      sentenceIds: list(it.sentenceIds),
      ...tail(it, it.notes, CORE_VERBS.includes(String(it.inf)) ? ['core'] : undefined),
    });
  });

  const cases = of('case').map((it) => {
    account(it, ['template', 'answer', 'artType', 'caseType', 'gender', 'noun', 'trigger', 'zh', 'options', 'note']);
    return compact({
      id: it.id,
      type: 'case',
      template: it.template,
      answer: it.answer,
      artType: it.artType,
      caseType: it.caseType,
      gender: it.gender,
      noun: it.noun,
      trigger: it.trigger,
      zh: it.zh,
      options: list(it.options),
      ...tail(it, it.note),
    });
  });

  const orders = of('order').map((it) => {
    renamed(it, 'points', 'grammarIds');
    account(it, ['tokens', 'answer', 'alt', 'hint', 'zh', 'points', 'note']);
    return compact({
      id: it.id,
      type: 'order',
      tokens: it.tokens,
      answer: it.answer,
      alt: list(it.alt),
      hint: text(it.hint),
      zh: it.zh,
      grammarIds: list(it.points),
      ...tail(it, it.note),
    });
  });

  /** say 和 answer 一樣就不寫；不一樣才留。 */
  const sayOf = (it: Raw) => {
    const say = text(it.say);
    if (say === undefined) return undefined;
    if (say === it.answer) {
      bump(report.dropped, `${String(it.type)}.say（和 answer 相同）`);
      return undefined;
    }
    return say;
  };

  const times = of('time').map((it) => {
    account(it, ['display', 'answer', 'alt', 'hint', 'say', 'note']);
    return compact({
      id: it.id,
      type: 'time',
      display: it.display,
      answer: it.answer,
      alt: list(it.alt),
      hint: text(it.hint),
      say: sayOf(it),
      ...tail(it, it.note),
    });
  });

  const numbers = of('number').map((it) => {
    account(it, ['display', 'answer', 'alt', 'say', 'note']);
    return compact({
      id: it.id,
      type: 'number',
      display: it.display,
      answer: it.answer,
      alt: list(it.alt),
      say: sayOf(it),
      ...tail(it, it.note),
    });
  });

  const sentences = of('sentence').map((it) => {
    renamed(it, 'de', 'text');
    renamed(it, 'fix', 'why');
    renamed(it, 'points', 'tags');
    account(it, ['de', 'zh', 'source', 'points', 'lesson', 'written', 'original', 'fix', 'errorIds', 'note']);
    return compact({
      id: it.id,
      type: 'sentence',
      text: it.de,
      zh: it.zh,
      source: it.source,
      tags: Array.isArray(it.points) ? it.points : [],
      lesson: text(it.lesson),
      written: text(it.written),
      original: text(it.original),
      why: text(it.fix),
      errorIds: list(it.errorIds),
      ...tail(it, it.note),
    });
  });

  const errors = of('error').map((it) => {
    const examples = (Array.isArray(it.examples) ? it.examples : []) as Raw[];
    // 次數＝examples 的長度，最近日期＝例子裡最晚的。存的 count／lastSeen 只拿來核對。
    if (typeof it.count === 'number' && it.count !== examples.length) {
      warn(`${String(it.id)}：存的 count ${it.count} 和例子數 ${examples.length} 不同，以例子數為準`);
    }
    const latest = examples.map((e) => String(e.date)).sort().at(-1);
    if (text(it.lastSeen) !== undefined && it.lastSeen !== latest) {
      warn(`${String(it.id)}：存的 lastSeen ${String(it.lastSeen)} 和最晚的例子 ${String(latest)} 不同，以例子為準`);
    }
    account(it, ['label', 'family', 'rule', 'tip', 'examples', 'grammarIds'], ['count', 'lastSeen']);
    return compact({
      id: it.id,
      type: 'error',
      label: it.label,
      family: it.family,
      rule: it.rule,
      tip: text(it.tip),
      examples: examples.map((e) => ({ wrong: e.wrong, right: e.right, date: e.date })),
      grammarIds: list(it.grammarIds),
      ...tail(it, undefined),
    });
  });

  // 文法卡。去練碼要先有全部的卡才能解（grammar:<搜尋字> 會搜卡片內容）。
  const oldGrammar = of('grammar');
  const searchGrammar = (query: string, family: string | undefined): string[] => {
    const q = norm(query);
    return oldGrammar
      .filter((g) => family === undefined || g.family === family)
      .filter((g) => {
        const examples = (Array.isArray(g.examples) ? g.examples : []) as Raw[];
        const fields = [g.title, g.rule, g.body, examples.map((e) => String(e.de ?? '')).join(' ')];
        return fields.some((f) => norm(typeof f === 'string' ? f : '').includes(q));
      })
      .map((g) => String(g.id));
  };

  /** 舊的去練碼 → 結構化連結。 */
  const toLink = (code: unknown, where: string): Link | undefined => {
    const raw = text(code);
    if (raw === undefined) return undefined;
    const [kind, a, b] = raw.split(':');
    const drill = (id: string, cond: Where): Link => (Object.keys(cond).length > 0 ? { drill: id, where: cond } : { drill: id });
    switch (kind) {
      case 'cases': {
        const cond: Where = {};
        if (a && a !== 'all') cond.caseType = a;
        if (b && b !== 'all') cond.artType = b;
        return drill('de.case', cond);
      }
      case 'verbs':
        if (!a || a === 'all') return { drill: 'de.verb' };
        return a === 'core' ? { drill: 'de.verb', where: { sets: 'core' } } : { drill: 'de.verb', where: { kind: a } };
      case 'nouns': {
        const list_ = (a ?? '').split(',').filter(Boolean);
        if (list_.length === 0) return { drill: 'de.noun' };
        return { drill: 'de.noun', where: { theme: list_.length === 1 ? (list_[0] as string) : list_ } };
      }
      case 'order':
        return { drill: 'de.order' };
      case 'time':
        return { drill: 'de.time' };
      case 'number':
        return { drill: 'de.number' };
      case 'grammar': {
        if (a) {
          const ids = searchGrammar(a, b || undefined);
          report.resolved.push({ where, code: raw, ids });
          if (ids.length === 0) {
            warn(`${where}：去練碼 ${raw} 搜不到任何文法卡，連結沒有帶過去`);
            return undefined;
          }
          return { view: 'grammar', ids };
        }
        return b ? { view: 'grammar', family: b } : { view: 'grammar' };
      }
      default:
        warn(`${where}：不認得的去練碼 ${raw}，連結沒有帶過去`);
        return undefined;
    }
  };

  const grammar = oldGrammar.map((it) => {
    const examples = (Array.isArray(it.examples) ? it.examples : []) as Raw[];
    renamed(it, 'practice', 'link');
    if (examples.length > 0) bump(report.renamed, 'grammar.examples[].de → text');
    account(it, ['title', 'rule', 'body', 'examples', 'family', 'lesson', 'level', 'practice', 'errorIds']);
    return compact({
      id: it.id,
      type: 'grammar',
      title: it.title,
      rule: it.rule,
      body: text(it.body),
      examples: examples.map((e) => ({ text: e.de, zh: e.zh })),
      family: it.family,
      lesson: text(it.lesson),
      level: text(it.level),
      link: toLink(it.practice, String(it.id)),
      errorIds: list(it.errorIds),
      ...tail(it, undefined),
    });
  });

  // 週計畫：週 → 段。日期、目前第幾週、翻頁方式都不帶（進度制，不看日曆；從哪一段開始由勾選決定）。
  const oldPlan = (meta.plan ?? {}) as Raw;
  const weeks = (Array.isArray(oldPlan.weeks) ? oldPlan.weeks : []) as Raw[];
  const SUMMARY_KEYS = ['verbs', 'nouns', 'grammar', 'output', 'check'];
  const segments = weeks.map((week) => {
    const id = `w${String(week.n)}`;
    const tasks = ((Array.isArray(week.tasks) ? week.tasks : []) as Raw[]).map((task) =>
      compact({
        id: task.id,
        kind: task.kind,
        label: task.label,
        link: toLink(task.practice, String(task.id)),
        note: text(task.note),
      }),
    );
    if (tasks.length === 0) warn(`${id}：這一週沒有 tasks，請手動補`);
    // 每週的摘要字串和 tasks 重複，不帶。只有該類沒有 task 的才留進 note，免得資訊不見。
    const extra = SUMMARY_KEYS.filter((k) => text(week[k]) !== undefined && !tasks.some((t) => t.kind === k)).map(
      (k) => `${(LABELS.planKind as Record<string, string>)[k]}：${String(week[k])}`,
    );
    for (const k of SUMMARY_KEYS) if (text(week[k]) !== undefined) bump(report.dropped, `plan.weeks[].${k}（摘要字串）`);
    for (const k of ['from', 'to']) if (k in week) bump(report.dropped, `plan.weeks[].${k}`);
    return compact({
      id,
      title: week.label,
      themes: list(week.themes),
      note: extra.length > 0 ? extra.join('；') : undefined,
      tasks,
    });
  });
  for (const k of ['startDate', 'current', 'manual', 'advance']) if (k in oldPlan) bump(report.dropped, `plan.${k}`);
  const daily = ((Array.isArray(oldPlan.daily) ? oldPlan.daily : []) as Raw[]).map((d, i) =>
    compact({
      label: d.label,
      match: text(d.match),
      note: text(d.note),
      link: toLink(d.practice, `daily[${i}]`),
    }),
  );
  const plan = compact({ notes: text(oldPlan.notes), daily, segments });

  const pack = {
    schemaVersion: CONTENT_SCHEMA_VERSION,
    lang: 'de',
    name: '德文',
    themes,
    tags: TAG_LABELS,
    labels: LABELS,
    options: CASE_OPTIONS,
  };

  const files: Record<string, unknown> = {
    pack,
    plan,
    nouns,
    verbs,
    cases,
    orders,
    times,
    numbers,
    sentences,
    grammar,
    errors,
  };

  // 排除：不放進公開 content/ 的項目。在改寫之前做，所以改寫表還指到被排除的 id 會直接失敗。
  const gone = new Set<string>();
  for (const [name, where] of Object.entries(input.exclude ?? {})) {
    if (!(MIGRATED_ITEM_FILES as readonly string[]).includes(name)) {
      throw new Error(`排除規則裡的 ${name} 不是這支轉換會產生的項目檔`);
    }
    if (Object.keys(where).length === 0) throw new Error(`排除規則 ${name} 沒有寫條件，會把整個檔清空`);
    const kept: Raw[] = [];
    const ids: string[] = [];
    for (const item of files[name] as Raw[]) {
      if (matchesWhere(item, where)) ids.push(String(item.id));
      else kept.push(item);
    }
    files[name] = kept;
    report.excluded[name] = ids;
    for (const id of ids) gone.add(id);
  }
  // 留下來的項目裡，指到被排除項目的 id（sentenceIds、grammarIds、errorIds）一併拿掉；
  // 整個陣列空了就不寫這個欄位。連結裡的 ids 不在這裡處理：指到不存在的項目，驗證會擋。
  if (gone.size > 0) {
    for (const name of MIGRATED_ITEM_FILES) {
      for (const item of files[name] as Raw[]) {
        for (const [key, value] of Object.entries(item)) {
          if (!key.endsWith('Ids') || !Array.isArray(value)) continue;
          const left = value.filter((id) => !gone.has(String(id)));
          if (left.length === value.length) continue;
          if (left.length > 0) item[key] = left;
          else delete item[key];
          bump(report.unlinked, `${name}.${key}`);
        }
      }
    }
  }

  // 人工改寫：最後才套，所以用的是新欄位名。
  const index = new Map<string, Raw>();
  for (const name of MIGRATED_ITEM_FILES) for (const item of files[name] as Raw[]) index.set(String(item.id), item);
  for (const [id, fields] of Object.entries(input.overrides ?? {})) {
    if (id === PLAN_OVERRIDE_KEY) {
      // 週計畫的說明是站自己的文字，和舊頁面的不一樣，所以也記在改寫表裡。
      for (const [key, value] of Object.entries(fields)) {
        if (key !== 'notes') throw new Error(`改寫表的 ${PLAN_OVERRIDE_KEY} 只能改 notes，不能改 ${key}`);
        if (value === null) delete (plan as Raw).notes;
        else (plan as Raw).notes = value;
      }
      report.overridden.push(id);
      continue;
    }
    const item = index.get(id);
    if (!item) throw new Error(`改寫表裡的 ${id} 在轉換結果裡找不到`);
    for (const [key, value] of Object.entries(fields)) {
      if (['id', 'type'].includes(key)) throw new Error(`改寫表不能改 ${id} 的 ${key}`);
      if (value === null) delete item[key];
      else item[key] = value;
    }
    settleTail(item);
    report.overridden.push(id);
  }

  for (const name of MIGRATED_ITEM_FILES) report.counts[name] = (files[name] as unknown[]).length;
  return { files, report };
}

// ───────── 重轉之前：會改到現有的哪些內容 ─────────

/** 比內容，不比排版和鍵的順序。 */
function stable(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'undefined';
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  const entries = Object.entries(value as Raw).filter(([, v]) => v !== undefined);
  return `{${entries
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`)
    .join(',')}}`;
}

/**
 * 重轉會讓現有的 content/ 變成什麼樣：每個不一樣的檔一行，說哪幾筆、哪些欄位會變。
 * content/ 才是正本，直接改在 JSON 裡的東西重轉就沒了；先列出來，才不會無聲無息地不見。
 * 排版或鍵的順序不同不算。回傳空陣列就是重轉的結果和現有的內容一樣。
 */
export function describeOverwrite(existing: Record<string, unknown>, next: Record<string, unknown>): string[] {
  const lines: string[] = [];
  for (const [name, after] of Object.entries(next)) {
    if (!(name in existing)) continue;
    const before = existing[name];
    if (stable(before) === stable(after)) continue;
    if (Array.isArray(before) && Array.isArray(after)) {
      const byId = (list: unknown[]) => new Map(list.map((item) => [String((item as Raw | null)?.id), item as Raw]));
      const a = byId(before);
      const b = byId(after);
      const gone = [...a.keys()].filter((id) => !b.has(id));
      const added = [...b.keys()].filter((id) => !a.has(id));
      const changed = [...a.keys()].filter((id) => b.has(id) && stable(a.get(id)) !== stable(b.get(id)));
      const fields = new Set<string>();
      for (const id of changed) {
        const x = a.get(id) as Raw;
        const y = b.get(id) as Raw;
        for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) if (stable(x[key]) !== stable(y[key])) fields.add(key);
      }
      const parts: string[] = [];
      if (changed.length > 0) parts.push(`${changed.length} 筆會變（${changed.slice(0, 12).join(' ')}${changed.length > 12 ? ' …' : ''}；欄位：${[...fields].join('、')}）`);
      if (gone.length > 0) parts.push(`${gone.length} 筆會不見（${gone.slice(0, 12).join(' ')}${gone.length > 12 ? ' …' : ''}）`);
      if (added.length > 0) parts.push(`${added.length} 筆是新的（${added.slice(0, 12).join(' ')}${added.length > 12 ? ' …' : ''}）`);
      lines.push(`${name}.json：${parts.join('；')}`);
      continue;
    }
    const x = (before ?? {}) as Raw;
    const y = (after ?? {}) as Raw;
    const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((key) => stable(x[key]) !== stable(y[key]));
    lines.push(`${name}.json：${keys.join('、')} 會變`);
  }
  return lines;
}

// ───────── 輸出 ─────────

/** 每個檔的文字內容。pack 展開兩層；plan 展開到任務一行一個。 */
export function serializeDe(files: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of DE_OBJECT_FILES) {
    if (name in files) out[`${name}.json`] = formatObject(files[name], name === 'pack' ? 2 : 4);
  }
  for (const name of DE_ITEM_FILES) {
    if (name in files) out[`${name}.json`] = formatItems(files[name] as unknown[]);
  }
  return out;
}

/** 給報告用：id 少就全列，多就只列頭尾。 */
function idRange(ids: readonly string[]): string {
  if (ids.length === 0) return '';
  return ids.length <= 6 ? `（${ids.join(' ')}）` : `（${ids[0]} … ${ids.at(-1)}）`;
}

export function formatReport(report: MigrateReport): string {
  const lines: string[] = [];
  const section = (title: string, rows: string[]) => {
    if (rows.length === 0) return;
    lines.push('', title, ...rows.map((r) => `  ${r}`));
  };
  const total = Object.values(report.counts).reduce((a, b) => a + b, 0);
  section(
    `轉出 ${total} 筆`,
    Object.entries(report.counts).map(([k, n]) => `${k}.json  ${n}`),
  );
  section(
    '改名',
    Object.entries(report.renamed).map(([k, n]) => `${k}  ${n} 筆`),
  );
  section(
    '沒帶過去',
    Object.entries(report.dropped).map(([k, n]) => `${k}  ${n} 筆`),
  );
  section(
    '搜尋字的去練碼解成文法卡',
    report.resolved.map((r) => `${r.where}  ${r.code} → ${r.ids.join(' ') || '（沒有）'}`),
  );
  section('照排除規則沒帶過去', [
    ...Object.entries(report.excluded).map(([k, ids]) => `${k}.json  ${ids.length} 筆${idRange(ids)}`),
    ...Object.entries(report.unlinked).map(([k, n]) => `${k}  ${n} 筆拿掉了指到它們的 id`),
  ]);
  section('套用改寫', report.overridden.length > 0 ? [report.overridden.join(' ')] : []);
  section('要注意', report.warnings);
  return lines.join('\n').trimStart();
}
