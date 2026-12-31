import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemorySiteInviteStore, SiteInvites } from '@tabletop/backend-services'
import { closing, discordFixture } from '../../../tests/discordFixture.js'
import accept from './accept.js'

vi.hoisted(() => {
    vi.stubEnv('GCLOUD_PROJECT', 'demo-tabletop')
})

const servers = new Set<FastifyInstance>()
afterEach(closing(servers))

async function fixture() {
    const f = await discordFixture()
    servers.add(f.server)
    const siteInvites = new SiteInvites(new MemorySiteInviteStore())
    f.server.decorate('siteInvites', siteInvites)
    await f.server.register(accept, { prefix: '/invite' })
    return { ...f, siteInvites }
}

describe('POST /invite/accept', () => {
    it('carries the invite through a Discord sign-in, once', async () => {
        const f = await fixture()
        const { code } = await f.siteInvites.create({ maxUses: 1, days: 7 })
        const accepted = await f.post('/invite/accept', { code })
        expect(accepted.statusCode).toBe(200)

        const signInWithDiscord = async (code: string, cookie: string) => {
            const begun = await f.post('/auth/discord/begin/login', undefined, cookie)
            return f.post(
                '/auth/discord/login',
                { code, state: begun.json().payload.state },
                f.cookieOf(begun)
            )
        }
        const signedIn = await signInWithDiscord('stranger-code', f.cookieOf(accepted))
        expect(signedIn.statusCode).toBe(200)
        expect(f.handleExternalAuth).toHaveBeenLastCalledWith(
            expect.objectContaining({ inviteCode: code })
        )
        await signInWithDiscord('victim-code', f.cookieOf(signedIn))
        expect(f.handleExternalAuth).toHaveBeenLastCalledWith(
            expect.objectContaining({ inviteCode: undefined })
        )
    })

    it('refuses a code that is not an open invite', async () => {
        const f = await fixture()
        const { code } = await f.siteInvites.create({ maxUses: 1, days: 7 })
        await f.siteInvites.cancel(code)
        for (const refused of [code, 'madeUpCode22', 'not/a/code']) {
            const response = await f.post('/invite/accept', { code: refused })
            expect(response.statusCode).toBe(400)
            expect(response.headers['set-cookie']).toBeUndefined()
        }
    })
})
