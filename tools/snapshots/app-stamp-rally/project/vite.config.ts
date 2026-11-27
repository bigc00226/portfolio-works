import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  plugins: [vue()],
  server: {
    port: 4750,
    strictPort: true,
    proxy: { '/api': 'http://localhost:4751', '/admin': 'http://localhost:4751' },
  },
});
