import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: { executablePath: process.env.CHROME },
  },
  webServer: {
    command: 'node_modules/.bin/vite preview --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
  },
})
