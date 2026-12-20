import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Többoldalas build (terv D1): minden rögzített cím saját index.html-t kap.
// Az U1a csak a főoldal-vázat építi; a többi belépési pontot az U1b veszi fel.
export default defineConfig({
  base: '/qr-feladvanyok/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        fooldal: resolve(import.meta.dirname, 'index.html'),
        szamzar: resolve(import.meta.dirname, 'szamzar/index.html'),
      },
    },
  },
});
