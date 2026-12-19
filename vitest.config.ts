import { defineConfig } from 'vitest/config';

// Gyors egységtesztek (a minőségkapu része). A lassú tesztek *.lassu.test.ts
// nevűek, és csak az `npm run test:lassu` futtatja őket.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    exclude: ['tests/unit/**/*.lassu.test.ts', 'node_modules/**'],
    environment: 'node',
  },
});
