import type { SiteInvite } from '@tabletop/common'
import type { SiteInviteStore } from '../stores/siteInviteStore.js'
import { AlreadyExistsError, NotFoundError } from '../stores/errors.js'

export class MemorySiteInviteStore implements SiteInviteStore {
    private readonly invites = new Map<string, SiteInvite>()

    async find(code: string): Promise<SiteInvite | undefined> {
        const invite = this.invites.get(code)
        return invite ? structuredClone(invite) : undefined
    }

    async findNewest(limit: number): Promise<SiteInvite[]> {
        return [...this.invites.values()]
            .toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .slice(0, limit)
            .map((invite) => structuredClone(invite))
    }

    async create(invite: SiteInvite): Promise<void> {
        if (this.invites.has(invite.code)) {
            throw new AlreadyExistsError({ type: 'SiteInvite', id: invite.code, field: 'id' })
        }
        this.invites.set(invite.code, structuredClone(invite))
    }

    recordMember(code: string, userId: string): void {
        this.stored(code).joinedUserIds.push(userId)
    }

    async recordCancellation(code: string, cancelledAt: Date): Promise<void> {
        this.stored(code).cancelledAt = cancelledAt
    }

    private stored(code: string): SiteInvite {
        const invite = this.invites.get(code)
        if (!invite) throw new NotFoundError({ type: 'SiteInvite', id: code })
        return invite
    }
}
