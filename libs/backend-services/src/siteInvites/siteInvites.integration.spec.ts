import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
    ExternalAuthService,
    Role,
    SiteInviteStatus,
    siteInviteStatus,
    UserStatus
} from '@tabletop/common'
import { cacheFixture, cacheTestClient } from '../cache/tests/cacheFixture.js'
import { FirestoreSiteInviteStore } from '../persistence/firestore/siteInviteStore.js'
import { isolatedFirestore } from '../persistence/firestore/tests/isolatedFirestore.js'
import { FirestoreUserStore } from '../persistence/firestore/userStore.js'
import { AlreadyExistsError, NotFoundError } from '../persistence/stores/errors.js'
import { LocalTaskService } from '../tasks/localTasksService.js'
import { TokenService } from '../tokens/tokenService.js'
import { UserService } from '../users/userService.js'
import { SiteInviteNotOpenError, SiteInviteRequiredError } from './errors.js'
import { SiteInvites } from './siteInvites.js'

const DAY_MS = 24 * 60 * 60 * 1000

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST || !process.env.CACHE_TEST_REDIS_HOST)(
    'Joining with a Site Invite',
    { timeout: 30_000 },
    () => {
        const run = `invite-${Date.now()}`
        const firestore = isolatedFirestore({ ignoreUndefinedProperties: true })
        const client = cacheTestClient()
        const { cache } = cacheFixture(client)
        const userStore = new FirestoreUserStore(cache, firestore, { bump: async () => undefined })
        const inviteStore = new FirestoreSiteInviteStore(firestore)
        let now = new Date('2026-12-30T12:00:00Z')
        const invites = new SiteInvites(inviteStore, { now: () => now })
        const users = new UserService(
            userStore,
            TokenService.prototype,
            LocalTaskService.prototype,
            invites
        )
        let sequence = 0

        beforeAll(async () => {
            await client.connect()
        })
        afterAll(async () => {
            cache.destroy()
            client.destroy()
            await firestore.terminate()
        })

        const person = () => ({
            service: ExternalAuthService.Google,
            externalId: `${run}-${sequence++}`,
            emailVerified: true
        })
        const joined = async (code: string) => (await inviteStore.find(code))?.joinedUserIds
        const accountOf = ({ externalId, service }: ReturnType<typeof person>) =>
            userStore.findByExternalId(externalId, service)

        it('reports whether anyone has joined', async () => {
            const { code } = await invites.firstInvite()
            expect((await invites.firstInvite()).code).toBe(code)
            expect(await userStore.hasUsers()).toBe(false)
            await users.handleExternalAuth({ ...person(), inviteCode: code })
            expect(await userStore.hasUsers()).toBe(true)
        })

        it('creates an account and records who joined', async () => {
            const { code } = await invites.create({ maxUses: 2, days: 7 }, 'admin')
            const user = await users.handleExternalAuth({ ...person(), inviteCode: code })
            expect(user).toMatchObject({ status: UserStatus.Incomplete, roles: [Role.User] })
            expect(await joined(code)).toEqual([user.id])
        })

        it('creates nothing without an invite, or with a made-up one', async () => {
            const stranger = person()
            await expect(users.handleExternalAuth(stranger)).rejects.toThrow(
                SiteInviteRequiredError
            )
            await expect(
                users.handleExternalAuth({ ...stranger, inviteCode: 'madeUpCode22' })
            ).rejects.toThrow(SiteInviteNotOpenError)
            expect(await accountOf(stranger)).toBeUndefined()
        })

        it('admits exactly as many people as it allows when they all join at once', async () => {
            const { code } = await invites.create({ maxUses: 2, days: 7 })
            const people = Array.from({ length: 6 }, person)
            const outcomes = await Promise.allSettled(
                people.map((each) => users.handleExternalAuth({ ...each, inviteCode: code }))
            )
            expect(outcomes.filter(({ status }) => status === 'fulfilled')).toHaveLength(2)
            const accounts = await Promise.all(people.map(accountOf))
            const created = accounts.flatMap((user) => (user ? [user.id] : []))
            expect(created).toHaveLength(2)
            expect((await joined(code))?.toSorted()).toEqual(created.toSorted())
        })

        it('takes no use when the account cannot be created', async () => {
            const { code } = await invites.create({ maxUses: 1, days: 7 })
            const email = `${run}@example.test`
            const { code: other } = await invites.create({ maxUses: 1, days: 7 })
            await users.handleExternalAuth({ ...person(), email, inviteCode: other })
            await expect(
                users.handleExternalAuth({
                    ...person(),
                    email,
                    emailVerified: false,
                    inviteCode: code
                })
            ).rejects.toThrow(AlreadyExistsError)
            expect(await joined(code)).toEqual([])
        })

        it('takes no use when an existing member signs in', async () => {
            const { code } = await invites.create({ maxUses: 1, days: 7 })
            const { code: spare } = await invites.create({ maxUses: 1, days: 7 })
            const member = person()
            const user = await users.handleExternalAuth({ ...member, inviteCode: code })
            await expect(users.handleExternalAuth(member)).resolves.toMatchObject({ id: user.id })
            await users.handleExternalAuth({ ...member, inviteCode: spare })
            expect(await joined(spare)).toEqual([])
        })

        it('refuses an expired or cancelled invite', async () => {
            const expiring = await invites.create({ maxUses: 5, days: 1 })
            const cancelled = await invites.create({ maxUses: 5, days: 7 })
            await invites.requireOpen(expiring.code)
            await invites.requireOpen(cancelled.code)
            await invites.cancel(cancelled.code)
            now = new Date(now.getTime() + DAY_MS)
            for (const { code } of [expiring, cancelled]) {
                await expect(invites.requireOpen(code)).rejects.toThrow(SiteInviteNotOpenError)
                await expect(
                    users.handleExternalAuth({ ...person(), inviteCode: code })
                ).rejects.toThrow(SiteInviteNotOpenError)
            }
        })

        it('lists the newest invites first and cancels only ones that exist', async () => {
            now = new Date(now.getTime() + DAY_MS)
            const newest = await invites.create({ maxUses: 1, days: 30 }, 'admin')
            const [listed] = await invites.newest()
            expect(listed).toEqual(newest)
            expect(siteInviteStatus(listed, now)).toBe(SiteInviteStatus.Open)
            await expect(invites.cancel('madeUpCode22')).rejects.toThrow(NotFoundError)
        })

        it('refuses signing up with a password', async () => {
            await expect(
                users.createUser(
                    {
                        id: `${run}-password`,
                        username: `${run}-password`,
                        status: UserStatus.Incomplete,
                        roles: [Role.User],
                        externalIds: []
                    },
                    'a-long-enough-password'
                )
            ).rejects.toThrow(SiteInviteRequiredError)
        })
    }
)
