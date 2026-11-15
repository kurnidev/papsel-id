import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// Prefer the already-installed Edge; never download a browser implicitly.
const edgeInstalled = process.platform === 'win32' && [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  path.join(process.env.LOCALAPPDATA ?? '', 'Microsoft/Edge/Application/msedge.exe'),
].some((candidate) => existsSync(candidate));
const channel = process.env.PLAYWRIGHT_CHANNEL || (edgeInstalled ? 'msedge' : undefined);

export default defineConfig({
  testDir: './tests',
  testMatch: 'acceptance.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  // Deliberately no webServer: the parent owns starting/stopping the app.
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:3000',
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{
    name: channel || 'chromium',
    use: { ...devices['Desktop Chrome'], browserName: 'chromium', ...(channel ? { channel } : {}) },
  }],
});
