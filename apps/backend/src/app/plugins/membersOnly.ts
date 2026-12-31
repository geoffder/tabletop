import type { FastifyInstance, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'

declare module 'fastify' {
    interface FastifyContextConfig {
        opensToVisitors?: boolean
    }
}

export interface MembersOnlyOptions {
    prefixes: string[]
}

// Every route under the prefixes needs a session unless it says otherwise, so a route added later
// is private until someone decides it is not.
export default fp<MembersOnlyOptions>(async (fastify: FastifyInstance, { prefixes }) => {
    const requireSession = fastify.auth([fastify.verifyUser])

    function isForMembers({ routeOptions }: FastifyRequest): boolean {
        const { url, config } = routeOptions
        return Boolean(
            url && prefixes.some((prefix) => url.startsWith(prefix)) && !config.opensToVisitors
        )
    }

    fastify.addHook('onRequest', function (request, reply, done) {
        if (isForMembers(request)) requireSession.call(this, request, reply, done)
        else done()
    })
})
