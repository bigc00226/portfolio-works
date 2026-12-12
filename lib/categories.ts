/*
 * The categories of the videos, in two levels: the field (ウェブ制作 / システム開発 / モバイルアプリ / AI / データ基盤) and, inside it,
 * the stack. Each video names its stack in content/videos.ts (`stack`); the stack decides the field.
 * Used by the filter of the 特別 tab (Library.tsx), the cards' labels, the hero's chips and the admin's grouping.
 *
 * Adding a stack: add a line below (key, field, label, sub = language / runtime shown small, colour of the dot).
 * Chips are ordered by number of videos, then by the order here (which keeps related stacks together); stacks
 * without videos are not shown. The type of Video.stack is the union of the keys, so a typo fails the type check.
 */

export const FIELDS = [
  { key: 'web', label: 'ウェブ制作', en: 'WEB', color: '#5b8cff' },
  { key: 'system', label: 'システム開発', en: 'SYSTEM', color: '#a3e635' },
  { key: 'mobile', label: 'モバイルアプリ', en: 'MOBILE', color: '#fb7185' },
  { key: 'ai', label: 'AI', en: 'AI', color: '#2dd4bf' },
  { key: 'data', label: 'データ基盤', en: 'DATA', color: '#fbbf24' },
] as const;

export type FieldKey = (typeof FIELDS)[number]['key'];

type StackDef = { key: string; field: FieldKey; label: string; sub?: string; color: string };

export const STACKS = [
  // ウェブ制作 — CMS / EC platforms
  { key: 'wordpress', field: 'web', label: 'WordPress', sub: 'PHP', color: '#5b8cff' },
  { key: 'eccube', field: 'web', label: 'EC-CUBE', sub: 'PHP', color: '#f5a524' },
  { key: 'shopify', field: 'web', label: 'Shopify', sub: 'Liquid', color: '#34d399' },
  { key: 'makeshop', field: 'web', label: 'makeshop', color: '#e879f9' },
  { key: 'studio', field: 'web', label: 'STUDIO', color: '#94a3b8' },
  { key: 'wix', field: 'web', label: 'Wix', color: '#38bdf8' },
  { key: 'astro', field: 'web', label: 'Astro', sub: 'Figma', color: '#ff7e5f' },
  // システム開発 — by language: TypeScript, PHP, Python, Ruby, Java, C#, Go, Rust; then kintone (business apps on JavaScript)
  { key: 'nodejs', field: 'system', label: 'Node.js', sub: 'TypeScript', color: '#6cc24a' },
  { key: 'nextjs', field: 'system', label: 'Next.js', sub: 'TypeScript', color: '#a1a1aa' },
  { key: 'nestjs', field: 'system', label: 'NestJS', sub: 'TypeScript', color: '#ea2845' },
  { key: 'nuxt', field: 'system', label: 'Nuxt', sub: 'Vue.js', color: '#00dc82' },
  { key: 'laravel', field: 'system', label: 'Laravel', sub: 'PHP', color: '#ff5a4f' },
  { key: 'django', field: 'system', label: 'Django', sub: 'Python', color: '#3fb68b' },
  { key: 'fastapi', field: 'system', label: 'FastAPI', sub: 'Python', color: '#14b8a6' },
  { key: 'rails', field: 'system', label: 'Ruby on Rails', sub: 'Ruby', color: '#e0525f' },
  { key: 'spring', field: 'system', label: 'Spring Boot', sub: 'Java', color: '#6db33f' },
  { key: 'aspnet', field: 'system', label: 'ASP.NET Core', sub: 'C#', color: '#9b7cf0' },
  { key: 'go', field: 'system', label: 'Go', color: '#00add8' },
  { key: 'rust', field: 'system', label: 'Rust', color: '#f08d49' },
  { key: 'kintone', field: 'system', label: 'kintone', sub: 'JavaScript', color: '#e5a800' },
  // モバイルアプリ — cross-platform, Android native, web-based
  { key: 'react-native', field: 'mobile', label: 'React Native', sub: 'Expo', color: '#61dafb' },
  { key: 'flutter', field: 'mobile', label: 'Flutter', sub: 'Dart', color: '#54c5f8' },
  { key: 'kmp', field: 'mobile', label: 'Kotlin Multiplatform', sub: 'Compose', color: '#a97bff' },
  { key: 'maui', field: 'mobile', label: '.NET MAUI', sub: 'C#', color: '#b18cff' },
  { key: 'compose', field: 'mobile', label: 'Jetpack Compose', sub: 'Kotlin', color: '#3ddc84' },
  { key: 'ionic', field: 'mobile', label: 'Ionic', sub: 'Angular', color: '#4f8ef7' },
  { key: 'capacitor', field: 'mobile', label: 'Capacitor', sub: 'React', color: '#53b9ff' },
  { key: 'liff', field: 'mobile', label: 'LINE ミニアプリ', sub: 'LIFF', color: '#06c755' },
  { key: 'pwa', field: 'mobile', label: 'PWA', sub: 'SvelteKit', color: '#a78bfa' },
  // AI — in the browser / Node.js, then Python (models, LLM, optimisation, forecasting, NLP, MLOps)
  { key: 'transformersjs', field: 'ai', label: 'transformers.js', sub: 'JavaScript', color: '#ffcc4d' },
  { key: 'tesseract', field: 'ai', label: 'tesseract.js', sub: 'OCR', color: '#7dd3fc' },
  { key: 'ts-ml', field: 'ai', label: 'TypeScript', sub: '機械学習', color: '#60a5fa' },
  { key: 'sklearn', field: 'ai', label: 'scikit-learn', sub: 'Python', color: '#f89939' },
  { key: 'lightgbm', field: 'ai', label: 'LightGBM', sub: 'Python', color: '#9ccc65' },
  { key: 'pytorch', field: 'ai', label: 'PyTorch', sub: 'Python', color: '#ee4c2c' },
  { key: 'yolo', field: 'ai', label: 'YOLO', sub: 'Ultralytics', color: '#7c8cff' },
  { key: 'hf-transformers', field: 'ai', label: 'Hugging Face', sub: 'Transformers', color: '#ffd21e' },
  { key: 'langgraph', field: 'ai', label: 'LangGraph', sub: 'ローカル LLM', color: '#2dd4bf' },
  { key: 'ortools', field: 'ai', label: 'OR-Tools', sub: '数理最適化', color: '#4285f4' },
  { key: 'prophet', field: 'ai', label: 'Prophet', sub: '時系列予測', color: '#3b82f6' },
  { key: 'ginza', field: 'ai', label: 'GiNZA', sub: 'spaCy', color: '#09a3d5' },
  { key: 'mlflow', field: 'ai', label: 'MLflow', sub: 'MLOps', color: '#0194e2' },
  // データ基盤 — Google Cloud (BigQuery, Cloud Run, Dataform), the tools around it (Apps Script, FileMaker, Claude Code)
  { key: 'bigquery', field: 'data', label: 'BigQuery', sub: 'SQL', color: '#4386fa' },
  { key: 'cloudrun', field: 'data', label: 'Cloud Run', sub: 'Python', color: '#26a69a' },
  { key: 'dataform', field: 'data', label: 'Dataform', sub: 'SQLX', color: '#ff8f00' },
  { key: 'gas', field: 'data', label: 'Google Apps Script', sub: 'JavaScript', color: '#34a853' },
  { key: 'filemaker', field: 'data', label: 'FileMaker 連携', sub: 'Data API', color: '#a78bfa' },
  { key: 'claude-code', field: 'data', label: 'Claude Code', sub: 'MCP', color: '#d97757' },
] as const satisfies readonly StackDef[];

export type StackKey = (typeof STACKS)[number]['key'];
export type Field = { key: FieldKey; label: string; en: string; color: string };
export type Stack = { key: string; field: FieldKey; label: string; sub?: string; color: string };

const byKey = new Map<string, Stack>(STACKS.map((s) => [s.key, s]));
const fieldByKey = new Map<string, Field>(FIELDS.map((f) => [f.key, f]));

/** the stack of a video (an unknown key — only possible in unchecked data — shows as its own name under ウェブ制作) */
export const stackOf = (key: string): Stack => byKey.get(key) ?? { key, field: 'web', label: key, color: '#a3b1cf' };
export const fieldOf = (key: FieldKey): Field => fieldByKey.get(key)!;

/** a field or a stack with the number of its videos (what the filter shows) */
export type CatCount = { key: string; label: string; sub?: string; color: string; n: number };
export type FieldGroup = CatCount & { en: string; stacks: CatCount[] };

/** the fields that have videos, each with its stacks that have videos (most videos first, then the order above) */
export function groupByField(items: { stack: string }[]): FieldGroup[] {
  const n = new Map<string, number>();
  items.forEach((v) => n.set(v.stack, (n.get(v.stack) ?? 0) + 1));
  const order = new Map<string, number>(STACKS.map((s, i) => [s.key, i]));
  const known = [...n.keys()].map(stackOf);
  return FIELDS.map((f) => {
    const stacks = known.filter((s) => s.field === f.key)
      .map((s) => ({ key: s.key, label: s.label, sub: s.sub, color: s.color, n: n.get(s.key)! }))
      .sort((a, b) => b.n - a.n || (order.get(a.key) ?? 999) - (order.get(b.key) ?? 999));
    return { key: f.key, label: f.label, en: f.en, color: f.color, n: stacks.reduce((s, x) => s + x.n, 0), stacks };
  }).filter((f) => f.n > 0);
}
