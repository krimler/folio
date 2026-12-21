import { defineConfig } from '@playwright/test'
export default defineConfig({
  testMatch: '**/*.spec.js',
  use: {
    baseURL: 'http://localhost:4174',
    channel: process.env.CI ? undefined : 'chrome',
  },
  webServer: {
    command: 'npm run preview -- --port 4174 --strictPort --bypass-lock',
    url: 'http://localhost:4174',
  },
})
