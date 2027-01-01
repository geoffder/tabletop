import * as Type from 'typebox'
import { DateType } from '../util/typebox.js'
import { UserStatus } from './user.js'

export const SITE_INVITE_MAX_USES = 25
export const SITE_INVITE_MAX_DAYS = 30
export const DEFAULT_SITE_INVITE_USES = 1
export const DEFAULT_SITE_INVITE_DAYS = 7

export type SiteInviteCode = Type.Static<typeof SiteInviteCode>
export const SiteInviteCode = Type.String({ pattern: '^[A-Za-z0-9]{8,32}$' })

export type SiteInviteTerms = Type.Static<typeof SiteInviteTerms>
export const SiteInviteTerms = Type.Object(
    {
        maxUses: Type.Integer({ minimum: 1, maximum: SITE_INVITE_MAX_USES }),
        days: Type.Integer({ minimum: 1, maximum: SITE_INVITE_MAX_DAYS })
    },
    { additionalProperties: false }
)

export type SiteInvite = Type.Static<typeof SiteInvite>
export const SiteInvite = Type.Object({
    code: Type.String(),
    createdBy: Type.Optional(Type.String()),
    createdAt: DateType(),
    expiresAt: DateType(),
    maxUses: Type.Integer(),
    joinedUserIds: Type.Array(Type.String()),
    cancelledAt: Type.Optional(DateType())
})

export type SiteInviteMember = Type.Static<typeof SiteInviteMember>
export const SiteInviteMember = Type.Object({
    userId: Type.String(),
    username: Type.Optional(Type.String()),
    status: Type.Optional(Type.Enum(UserStatus))
})

export type SiteInviteOverview = Type.Static<typeof SiteInviteOverview>
export const SiteInviteOverview = Type.Object({
    invite: SiteInvite,
    members: Type.Array(SiteInviteMember)
})

export enum SiteInviteStatus {
    Open = 'open',
    Used = 'used',
    Expired = 'expired',
    Cancelled = 'cancelled'
}

export function siteInviteStatus(invite: SiteInvite, now: Date): SiteInviteStatus {
    if (invite.cancelledAt) return SiteInviteStatus.Cancelled
    if (invite.joinedUserIds.length >= invite.maxUses) return SiteInviteStatus.Used
    if (invite.expiresAt <= now) return SiteInviteStatus.Expired
    return SiteInviteStatus.Open
}

// The code follows a # so that browsers never send it to a server, proxy or link preview.
export function siteInvitePath(code: string): string {
    return `/invite#${code}`
}
