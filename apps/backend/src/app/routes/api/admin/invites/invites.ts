import type { FastifyInstance } from 'fastify'
import { Type, type Static } from 'typebox'
import {
    assertExists,
    SiteInviteCode,
    SiteInviteTerms,
    type SiteInvite,
    type SiteInviteOverview
} from '@tabletop/common'

// Named `token` so that the logging boundary conceals the code in the request path.
type InviteParams = Static<typeof InviteParams>
const InviteParams = Type.Object({ token: SiteInviteCode }, { additionalProperties: false })

export default async function (fastify: FastifyInstance) {
    const onRequest = fastify.auth([fastify.verifyActiveUser, fastify.verifyRoleAdmin], {
        relation: 'and'
    })

    async function overviews(invites: SiteInvite[]): Promise<SiteInviteOverview[]> {
        const userIds = [...new Set(invites.flatMap((invite) => invite.joinedUserIds))]
        const users = await fastify.userService.getUsers(userIds)
        const usersById = new Map(userIds.map((id, index) => [id, users[index]]))
        return invites.map((invite) => ({
            invite,
            members: invite.joinedUserIds.map((userId) => {
                const user = usersById.get(userId)
                return { userId, username: user?.username, status: user?.status }
            })
        }))
    }

    fastify.get('/', { onRequest }, async function () {
        const invites = await overviews(await fastify.siteInvites.newest())
        return { status: 'ok', payload: { invites } }
    })

    fastify.post<{ Body: SiteInviteTerms }>(
        '/',
        { schema: { body: SiteInviteTerms }, onRequest },
        async function (request) {
            assertExists(request.user, 'Creating an invite requires an administrator')
            const invite = await fastify.siteInvites.create(request.body, request.user.id)
            request.log.info({ adminId: request.user.id }, 'Administrator created a site invite')
            return { status: 'ok', payload: { invite } }
        }
    )

    fastify.post<{ Params: InviteParams }>(
        '/:token/cancel',
        { schema: { params: InviteParams }, onRequest },
        async function (request) {
            await fastify.siteInvites.cancel(request.params.token)
            request.log.info({ adminId: request.user?.id }, 'Administrator cancelled a site invite')
            return { status: 'ok' }
        }
    )
}
