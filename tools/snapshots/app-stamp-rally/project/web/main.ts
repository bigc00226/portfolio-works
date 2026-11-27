import liff from '@line/liff';
import { LiffMockPlugin } from '@line/liff-mock';
import { createApp } from 'vue';
import App from './App.vue';
import './style.css';

// 開発中は LIFF Mock：LINE アプリの外・ログインなしで LIFF の API が動く（本番は LIFF ID で LINE の中で動く）
if (import.meta.env.DEV) {
  liff.use(new LiffMockPlugin());
  liff.$mock.set((p: object) => ({ ...p, getProfile: { displayName: 'テスト利用者', userId: 'U-dev-0001' } }));
  Object.assign(window, { liff }); // 開発用：モックの値（QR の読み取りなど）をコンソールから変えられるように
}
await liff.init({ liffId: import.meta.env.VITE_LIFF_ID ?? '0000000000-mock', mock: import.meta.env.DEV });
if (!liff.isLoggedIn()) liff.login();
createApp(App).mount('#app');
