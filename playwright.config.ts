import { defineConfig } from '@playwright/test'

// Tests the built app, as visitors get it. Needs `aws amplifygen3 local run`, or set BASE_URL to a deployed copy.
const url = 'http://localhost:4181'
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  fullyParallel: true,
  workers: 3,
  use: { baseURL: process.env.BASE_URL ?? url, locale: 'en-IN' },
  projects: [
    { name: 'chrome', use: { channel: 'chrome', permissions: ['camera', 'microphone'], launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } } },
    // Safari's engine has no pretend camera here, so it runs everything that does not need one.
    { name: 'safari', use: { browserName: 'webkit' }, grepInvert: /stops for pain|without internet/ },
  ],
  webServer: process.env.BASE_URL ? undefined : {
    command: 'npm run build && npx vite preview --port 4181 --strictPort', url,
    env: { AMPLIFY_BACKEND_URL: url, AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.local' },
  },
})
