import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.lassu.test.ts'],
    environment: 'node',
    testTimeout: 600_000,
    // A generátorok lassú tesztjei az U2–U5-tel érkeznek.
    passWithNoTests: true,
  },
});
