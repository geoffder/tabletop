import { customAlphabet } from 'nanoid'
import {
    DEFAULT_SITE_INVITE_DAYS,
    siteInviteStatus,
    SiteInviteStatus,
    type SiteInvite,
    type SiteInviteTerms
} from '@tabletop/common'
import type { SiteInviteStore } from '../persistence/stores/siteInviteStore.js'
import type { TransactionParticipant } from '../persistence/stores/transaction.js'
import { SiteInviteNotOpenError } from './errors.js'

const CODE_LENGTH = 12
const LISTED_INVITES = 100
const DAY_MS = 24 * 60 * 60 * 1000

const newCode = customAlphabet(
    '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz',
    CODE_LENGTH
)

export class SiteInvites {
    constructor(
        private readonly store: SiteInviteStore,
        private readonly options: { now?: () => Date } = {}
    ) {}

    async create({ maxUses, days }: SiteInviteTerms, createdBy?: string): Promise<SiteInvite> {
        const createdAt = this.now()
        const invite: SiteInvite = {
            code: newCode(),
            createdAt,
            expiresAt: new Date(createdAt.getTime() + days * DAY_MS),
            maxUses,
            joinedUserIds: [],
            ...(createdBy ? { createdBy } : {})
        }
        await this.store.create(invite)
        return invite
    }

    async newest(): Promise<SiteInvite[]> {
        return this.store.findNewest(LISTED_INVITES)
    }

    async cancel(code: string): Promise<void> {
        await this.store.recordCancellation(code, this.now())
    }

    async requireOpen(code: string): Promise<void> {
        this.assertOpen(await this.store.find(code))
    }

    // Until someone has joined there is no Administrator to create an invite, so the server issues
    // its own, and offers the same one again after a restart.
    async firstInvite(): Promise<SiteInvite> {
        const issued = (await this.newest()).find(
            (invite) => !invite.createdBy && this.isOpen(invite)
        )
        return issued ?? this.create({ maxUses: 1, days: DEFAULT_SITE_INVITE_DAYS })
    }

    redeem(code: string, userId: string): TransactionParticipant {
        return async (transaction) => {
            this.assertOpen(await this.store.find(code, transaction))
            this.store.recordMember(code, userId, transaction)
        }
    }

    private assertOpen(invite: SiteInvite | undefined): void {
        if (!invite || !this.isOpen(invite)) throw new SiteInviteNotOpenError()
    }

    private isOpen(invite: SiteInvite): boolean {
        return siteInviteStatus(invite, this.now()) === SiteInviteStatus.Open
    }

    private now(): Date {
        return this.options.now?.() ?? new Date()
    }
}
