import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/agent-pets/',
  build: {
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        library: resolve(import.meta.dirname, 'library/index.html'),
      },
    },
  },
});
