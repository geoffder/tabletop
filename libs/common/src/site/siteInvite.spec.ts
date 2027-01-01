import { describe, expect, it } from 'vitest'
import { siteInviteStatus, SiteInviteStatus, type SiteInvite } from './siteInvite.js'

const now = new Date('2026-12-30T12:00:00Z')
const invite: SiteInvite = {
    code: 'abcdefgh2345',
    createdAt: new Date('2026-12-29T12:00:00Z'),
    expiresAt: new Date('2027-01-05T12:00:00Z'),
    maxUses: 2,
    joinedUserIds: ['a']
}

describe('siteInviteStatus', () => {
    it.each([
        [SiteInviteStatus.Open, {}],
        [SiteInviteStatus.Used, { joinedUserIds: ['a', 'b'] }],
        [SiteInviteStatus.Expired, { expiresAt: now }],
        [SiteInviteStatus.Cancelled, { cancelledAt: now, joinedUserIds: ['a', 'b'] }]
    ])('is %s', (status, changes) => {
        expect(siteInviteStatus({ ...invite, ...changes }, now)).toBe(status)
    })
})
