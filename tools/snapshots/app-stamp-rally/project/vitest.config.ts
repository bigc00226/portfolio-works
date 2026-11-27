import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['server/**/*.test.ts', 'test/**/*.test.ts'],
    reporters: ['tree'],
    globalSetup: ['test/db.setup.ts'], // テスト用の DB（メモリ上の PGlite）
    fileParallelism: false,
    env: { NODE_ENV: 'test', DATABASE_URL: 'postgres://postgres@127.0.0.1:4753/postgres', WIN_RATE: '1' },
  },
});
