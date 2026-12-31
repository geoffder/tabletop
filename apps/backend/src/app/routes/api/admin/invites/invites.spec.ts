import fastifyAuth from '@fastify/auth'
import { Role, type User, UserStatus } from '@tabletop/common'
import { MemorySiteInviteStore, SiteInvites } from '@tabletop/backend-services'
import Fastify from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'
import invitesRoute from './invites.js'

vi.hoisted(() => {
    vi.stubEnv('GCLOUD_PROJECT', 'demo-tabletop')
})

const admin: User = {
    id: 'admin-1',
    status: UserStatus.Active,
    roles: [Role.User, Role.Admin],
    externalIds: []
}
const member: User = { ...admin, id: 'member-1', username: 'Sam', roles: [Role.User] }

const servers = new Set<ReturnType<typeof Fastify>>()
afterEach(async () => {
    await Promise.all([...servers].map((server) => server.close()))
    servers.clear()
})

async function createServer(isAdmin = true) {
    const server = Fastify()
    servers.add(server)
    await server.register(fastifyAuth)
    Reflect.set(server, 'verifyActiveUser', async (request: { user?: User }) => {
        request.user = admin
    })
    Reflect.set(server, 'verifyRoleAdmin', async () => {
        if (!isAdmin) throw new Error('User does not have admin role')
    })
    Reflect.set(server, 'userService', {
        getUsers: async (ids: string[]) => ids.map((id) => (id === member.id ? member : undefined))
    })
    const store = new MemorySiteInviteStore()
    Reflect.set(server, 'siteInvites', new SiteInvites(store))
    await server.register(invitesRoute)
    return { server, store }
}

describe('admin site invite routes', () => {
    it('creates, lists with its members, and cancels an invite', async () => {
        const { server, store } = await createServer()
        const created = await server.inject({
            method: 'POST',
            url: '/',
            payload: { maxUses: 2, days: 7 }
        })
        const { code, createdBy } = created.json().payload.invite
        expect(createdBy).toBe('admin-1')
        store.recordMember(code, member.id)
        store.recordMember(code, 'removed-1')

        const listed = await server.inject({ method: 'GET', url: '/' })
        expect(listed.json().payload.invites).toMatchObject([
            {
                invite: { code, maxUses: 2 },
                members: [
                    { userId: 'member-1', username: 'Sam', status: UserStatus.Active },
                    { userId: 'removed-1' }
                ]
            }
        ])

        const cancelled = await server.inject({ method: 'POST', url: `/${code}/cancel` })
        expect(cancelled.statusCode).toBe(200)
        expect((await store.find(code))?.cancelledAt).toBeInstanceOf(Date)
    })

    it.each([
        { maxUses: 0, days: 7 },
        { maxUses: 26, days: 7 },
        { maxUses: 1, days: 31 }
    ])('refuses terms outside the limits: %o', async (payload) => {
        const { server } = await createServer()
        const response = await server.inject({ method: 'POST', url: '/', payload })
        expect(response.statusCode).toBe(400)
    })

    it('is for administrators only', async () => {
        const { server, store } = await createServer(false)
        const responses = await Promise.all([
            server.inject({ method: 'GET', url: '/' }),
            server.inject({ method: 'POST', url: '/', payload: { maxUses: 1, days: 7 } }),
            server.inject({ method: 'POST', url: '/abcdefgh2345/cancel' })
        ])
        expect(responses.map(({ statusCode }) => statusCode)).toEqual([401, 401, 401])
        expect(await store.findNewest(10)).toEqual([])
    })
})
