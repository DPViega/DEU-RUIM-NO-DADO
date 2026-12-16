import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 1,
  use: { baseURL: 'http://localhost:5173' },
  webServer: [
    { command: 'npm run start -w server', url: 'http://localhost:3001/health', reuseExistingServer: true, timeout: 60_000 },
    { command: 'npm run dev -w client', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 60_000 },
  ],
});
