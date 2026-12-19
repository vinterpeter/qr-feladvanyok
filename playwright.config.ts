import { defineConfig, devices } from '@playwright/test';

// iPad mini nézetek (tesztesetek, Közös megállapodások): álló 744×1000,
// fekvő 1133×640, érintés bekapcsolva, WebKit.
const ipadMini = {
  ...devices['iPad Mini'],
  viewport: { width: 744, height: 1000 },
  hasTouch: true,
  isMobile: true,
};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? 'list' : [['list']],
  use: {
    baseURL: 'http://localhost:4318/qr-feladvanyok/',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'webkit-ipad-mini',
      use: { ...ipadMini, browserName: 'webkit' },
    },
  ],
  webServer: [
    {
      command: 'npm run build:proba && npx vite preview --config vite.proba.config.ts',
      url: 'http://localhost:4318/qr-feladvanyok/',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
