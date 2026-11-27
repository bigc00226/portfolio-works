// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  devtools: { enabled: false },
  telemetry: false,
  css: ['~/assets/main.css'],
  app: { head: { title: '保育所の利用調整 DEMO', htmlAttrs: { lang: 'ja' } } },
  // 「今日」（通知書の日付）。開発用に NUXT_TODAY で固定できる
  runtimeConfig: { today: '' },
  // HMR の WebSocket もこの開発用のポートの範囲で
  vite: { server: { hmr: { port: 4702 } } },
});
