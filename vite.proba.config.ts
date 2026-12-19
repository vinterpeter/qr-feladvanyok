import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Csak tesztben használt próba-feladvány (terv 10. U1a): a közös keretet a
// kirakandóval azonos módon (build → preview) teszteljük, de a próbaoldal a
// kirakott buildbe nem kerül be.
const gyoker = resolve(import.meta.dirname, 'tests/proba');

export default defineConfig({
  root: gyoker,
  base: '/qr-feladvanyok/',
  build: {
    outDir: resolve(import.meta.dirname, 'dist-proba'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        proba: resolve(gyoker, 'index.html'),
        ujraNelkul: resolve(gyoker, 'ujra-nelkul.html'),
      },
    },
  },
  preview: { port: 4318, strictPort: true },
});
