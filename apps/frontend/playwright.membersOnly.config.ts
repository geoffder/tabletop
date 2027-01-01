import type { PlaywrightTestConfig } from '@playwright/test'
import openSite from './playwright.config'

const config: PlaywrightTestConfig = {
    use: openSite.use,
    webServer: {
        command: 'pnpm run build && pnpm run preview',
        port: 4173,
        env: {
            PUBLIC_OPEN_SITE: 'false',
            PUBLIC_ENABLE_DISCORD_LOGIN: '',
            PUBLIC_GOOGLE_CLIENT_ID: ''
        }
    },
    testDir: 'tests',
    testMatch: 'membersOnly.spec.ts'
}

export default config
