import type { PlaywrightTestConfig } from '@playwright/test'

const config: PlaywrightTestConfig = {
    use: { baseURL: 'http://localhost:4173' },
    webServer: {
        command: 'pnpm run build && pnpm run preview',
        port: 4173,
        env: { PUBLIC_OPEN_SITE: 'true' }
    },
    testDir: 'tests',
    testMatch: /(.+\.)?(test|spec)\.[jt]s/,
    // Needs a closed build, so it runs from playwright.membersOnly.config.ts
    testIgnore: 'membersOnly.spec.ts'
}

export default config
