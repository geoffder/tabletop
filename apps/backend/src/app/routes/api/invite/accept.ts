import type { FastifyInstance } from 'fastify'
import { Type, type Static } from 'typebox'
import { SiteInviteCode } from '@tabletop/common'
import { holdSiteInvite } from '../../../lib/session.js'

type AcceptRequest = Static<typeof AcceptRequest>
const AcceptRequest = Type.Object({ code: SiteInviteCode }, { additionalProperties: false })

export default async function (fastify: FastifyInstance) {
    fastify.post<{ Body: AcceptRequest }>(
        '/accept',
        {
            config: { opensToVisitors: true, rateLimit: { max: 20, timeWindow: '1 minute' } },
            schema: { body: AcceptRequest }
        },
        async function (request) {
            await fastify.siteInvites.requireOpen(request.body.code)
            holdSiteInvite(request.session, request.body.code)
            return { status: 'ok' }
        }
    )
}
