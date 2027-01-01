import { siteInvitePath } from '@tabletop/common'
import type { SiteInvites, UserStore } from '@tabletop/backend-services'

// Invite codes stay out of the logs except here: with no Administrator yet, the server's own output
// is the only place the first person can get a link from.
export async function offerFirstInvite({
    siteInvites,
    users,
    frontendHost
}: {
    siteInvites: Pick<SiteInvites, 'firstInvite'>
    users: Pick<UserStore, 'hasUsers'>
    frontendHost: string
}): Promise<void> {
    if (await users.hasUsers()) return
    const invite = await siteInvites.firstInvite()
    console.log(`No one has joined yet. Join with ${frontendHost}${siteInvitePath(invite.code)}`)
}
