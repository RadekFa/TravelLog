import { defineConfig, devices } from '@playwright/test';

// UI modelové scénáře (end-to-end) – vyžadují běžící frontend i backend:
//   E2E_BASE_URL (výchozí http://localhost:5173) a E2E_API_URL (výchozí http://localhost:8080)
// Prohlížeč se nestahuje, používá se nainstalovaný Microsoft Edge (případně E2E_CHANNEL=chrome).
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'e2e-report' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    channel: process.env.E2E_CHANNEL ?? 'msedge',
    locale: 'cs-CZ',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Edge'], channel: process.env.E2E_CHANNEL ?? 'msedge' }, grepInvert: /@mobile/ },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, grep: /@mobile/ },
  ],
});
