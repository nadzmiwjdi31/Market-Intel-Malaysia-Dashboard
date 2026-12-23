import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { proxy: { '/api': { target: 'http://127.0.0.1:8787' } } },
  build: {
    target: 'es2022', chunkSizeWarningLimit: 900, modulePreload: { polyfill: false },
    rollupOptions: { output: { entryFileNames: 'assets/[name].js', chunkFileNames: 'assets/[name].js', assetFileNames: a => `assets/${(a.names?.[0] ?? 'asset').replace(/\.mjs$/, '.js')}` } },
  },
});
