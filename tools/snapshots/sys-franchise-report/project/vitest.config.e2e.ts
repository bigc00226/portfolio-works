import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    reporters: ['tree'],
    globalSetup: ['test/db.setup.ts'], // テスト用の DB（メモリ上の PGlite）
    fileParallelism: false, // 同じ DB を使うので 1 ファイルずつ
  },
});
