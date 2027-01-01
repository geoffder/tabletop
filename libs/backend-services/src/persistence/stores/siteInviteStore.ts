import type { SiteInvite } from '@tabletop/common'
import type { Transaction } from '@google-cloud/firestore'

export interface SiteInviteStore {
    find(code: string, transaction?: Transaction): Promise<SiteInvite | undefined>
    findNewest(limit: number): Promise<SiteInvite[]>
    create(invite: SiteInvite): Promise<void>
    recordMember(code: string, userId: string, transaction: Transaction): void
    recordCancellation(code: string, cancelledAt: Date): Promise<void>
}
