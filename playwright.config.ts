import { defineConfig, devices } from '@playwright/test';

// iPad mini nézetek (tesztesetek, Közös megállapodások): álló 744×1000,
// fekvő 1133×640, érintés bekapcsolva, WebKit.
// A port felülírható (QRF_PORT), hogy két worktree preview-ja ne ütközzön.
const port = Number(process.env.QRF_PORT ?? 4318);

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
    baseURL: `http://localhost:${port}/qr-feladvanyok/`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'webkit-ipad-mini',
      use: { ...ipadMini, browserName: 'webkit' },
      testIgnore: /nyomtatas\.spec\.ts/,
    },
    {
      // Nyomtatás (terv 9.): PDF és QR-dekódolás csak Chromiumban (Mac Chrome a célnyomtató).
      name: 'chromium-nyomtatas',
      use: { ...devices['Desktop Chrome'], deviceScaleFactor: 2 },
      testMatch: /nyomtatas\.spec\.ts/,
    },
  ],
  webServer: [
    {
      command: `npm run build && npx vite preview --port ${port} --strictPort`,
      url: `http://localhost:${port}/qr-feladvanyok/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
