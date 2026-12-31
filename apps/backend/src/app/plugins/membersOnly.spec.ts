import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { closing, discordFixture } from '../tests/discordFixture.js'

vi.hoisted(() => {
    vi.stubEnv('GCLOUD_PROJECT', 'demo-tabletop')
})
import membersOnly from './membersOnly.js'

const servers = new Set<FastifyInstance>()
afterEach(closing(servers))

async function fixture() {
    const f = await discordFixture()
    servers.add(f.server)
    await f.server.register(membersOnly, { prefixes: ['/api/v1', '/games/'] })
    const answer = async () => ({ status: 'ok' })
    f.server.get('/api/v1/catalog', answer)
    f.server.get('/games/*', answer)
    f.server.get('/api/v1/sign-in', { config: { opensToVisitors: true } }, answer)
    f.server.get('/tasks/sweep', answer)
    f.server.get('/*', answer)
    const status = async (url: string, cookie?: string, method: 'GET' | 'HEAD' = 'GET') =>
        (await f.server.inject({ method, url, headers: cookie ? { cookie } : {} })).statusCode
    return { ...f, status }
}

describe('a members-only site', () => {
    it('refuses visitors its API and game files however the path is written', async () => {
        const { status } = await fixture()
        for (const url of [
            '/api/v1/catalog',
            '/api/v1/catalog?x=1',
            '/api/v1/%63atalog',
            '/games/gnostica/ui/1.0.0/index.js',
            '/%67ames/gnostica/ui/1.0.0/index.js'
        ]) {
            expect(await status(url), url).toBe(401)
            expect(await status(url, undefined, 'HEAD'), url).toBe(401)
        }
    })

    it('lets visitors reach the app itself and routes marked for them', async () => {
        const { status } = await fixture()
        for (const url of ['/', '/_app/start.js', '/api/v1/sign-in', '/tasks/sweep']) {
            expect(await status(url), url).toBe(200)
        }
    })

    it('admits anyone with a session', async () => {
        const f = await fixture()
        const { cookie } = await f.signIn('victim')
        expect(await f.status('/api/v1/catalog', cookie)).toBe(200)
        expect(await f.status('/games/gnostica/ui/1.0.0/index.js', cookie)).toBe(200)
    })
})
