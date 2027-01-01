import { expect, test, type Page } from '@playwright/test'
import { Role, UserStatus, type SiteInviteOverview, type User } from '@tabletop/common'
import { mockLibrary } from './fixtures/library'

const admin: User = {
    id: 'admin',
    username: 'Alice',
    email: 'alice@example.com',
    emailVerified: true,
    status: UserStatus.Active,
    roles: [Role.User, Role.Admin],
    externalIds: []
}

async function signedInAs(page: Page, user: User) {
    await page.addInitScript((stored) => {
        localStorage.setItem('sessionUser', JSON.stringify(stored))
    }, user)
    await page.route('**/api/v1/user/self', (route) =>
        route.fulfill({ json: { status: 'ok', payload: { user } } })
    )
}

test.beforeEach(async ({ page }) => {
    await mockLibrary(page)
})

test('an open invite is accepted and keeps its code out of the request path', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url().split('#')[0]))
    await page.route('**/api/v1/invite/accept', async (route) => {
        expect(route.request().postDataJSON()).toEqual({ code: 'abcdefgh2345' })
        await route.fulfill({ json: { status: 'ok' } })
    })
    await page.goto('/invite#abcdefgh2345')
    await expect(page.getByRole('heading', { name: 'You’re invited' })).toBeVisible()
    expect(requests.filter((url) => url.includes('abcdefgh2345'))).toEqual([])
})

test('a closed invite says so, and a failed check can be retried', async ({ page }) => {
    let attempts = 0
    await page.route('**/api/v1/invite/accept', (route) =>
        ++attempts === 1
            ? route.fulfill({ status: 500, json: {} })
            : route.fulfill({
                  status: 400,
                  json: {
                      status: 'error',
                      error: { name: 'SiteInviteNotOpenError', message: 'No longer works' }
                  }
              })
    )
    await page.goto('/invite#abcdefgh2345')
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('heading', { name: 'This invite no longer works' })).toBeVisible()
})

test('someone who already joined does not take the invite', async ({ page }) => {
    let accepted = false
    await signedInAs(page, admin)
    await page.route('**/api/v1/invite/accept', (route) => {
        accepted = true
        return route.fulfill({ json: { status: 'ok' } })
    })
    await page.goto('/invite#abcdefgh2345')
    await expect(page.getByText('You’ve already joined')).toBeVisible()
    expect(accepted).toBe(false)
})

test('an invite that expires while it is on screen stops offering its link', async ({ page }) => {
    await page.clock.install()
    const overview: SiteInviteOverview = {
        invite: {
            code: 'abcdefgh2345',
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + 10 * 60_000),
            maxUses: 1,
            joinedUserIds: []
        },
        members: []
    }
    await signedInAs(page, admin)
    await page.route('**/api/v1/admin/invites', (route) =>
        route.fulfill({ json: { status: 'ok', payload: { invites: [overview] } } })
    )
    await page.goto('/admin/invites')
    await expect(page.getByText('Works until')).toBeVisible()
    await page.clock.fastForward('11:00')
    await expect(page.getByText(/^Expired /)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Copy link' })).toBeHidden()
})

test('an administrator creates and cancels invites', async ({ page }) => {
    const overview: SiteInviteOverview = {
        invite: {
            code: 'usedupCode22',
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + 86400000),
            maxUses: 1,
            joinedUserIds: ['sam']
        },
        members: [{ userId: 'sam', username: 'Sam', status: UserStatus.Active }]
    }
    const invites = [overview]
    await signedInAs(page, admin)
    await page.route('**/api/v1/admin/invites', async (route) => {
        if (route.request().method() === 'GET') {
            await route.fulfill({ json: { status: 'ok', payload: { invites } } })
            return
        }
        expect(route.request().postDataJSON()).toEqual({ maxUses: 5, days: 7 })
        const invite = { ...overview.invite, code: 'abcdefgh2345', maxUses: 5, joinedUserIds: [] }
        invites.unshift({ invite, members: [] })
        await route.fulfill({ json: { status: 'ok', payload: { invite } } })
    })
    await page.route('**/api/v1/admin/invites/abcdefgh2345/cancel', async (route) => {
        invites[0].invite.cancelledAt = new Date()
        await route.fulfill({ json: { status: 'ok' } })
    })
    await page.goto('/admin/invites')
    await expect(page.getByText('Joined: Sam')).toBeVisible()
    await page.getByLabel('Can be used by').selectOption('5')
    await page.getByRole('button', { name: 'Create invite' }).click()
    await expect(page.getByText('0 of 5 used')).toBeVisible()
    page.on('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(page.getByText('Cancelled')).toBeVisible()
})
