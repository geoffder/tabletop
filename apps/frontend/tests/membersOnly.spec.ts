import { expect, test } from '@playwright/test'
import { Role, UserStatus, type User } from '@tabletop/common'
import { mockLibrary } from './fixtures/library'

const member: User = {
    id: 'member',
    username: 'Alice',
    email: 'alice@example.com',
    emailVerified: true,
    status: UserStatus.Active,
    roles: [Role.User],
    externalIds: []
}

test.beforeEach(async ({ page }) => {
    await mockLibrary(page)
})

for (const path of ['/', '/about', '/library', '/library/landing-0', '/join/some-game']) {
    test(`a visitor to ${path} is asked to sign in`, async ({ page }) => {
        await page.goto(path)
        await expect(page).toHaveURL('/login')
    })
}

for (const path of ['/login', '/signup', '/forgot/password', '/invite', '/privacy', '/terms']) {
    test(`a visitor can open ${path}`, async ({ page }) => {
        await page.goto(path)
        await expect(page.getByRole('heading').first()).toBeVisible()
        await expect(page).toHaveURL(path)
    })
}

test('joining needs an invite', async ({ page }) => {
    await page.goto('/signup')
    await expect(page.getByText('invite')).toBeVisible()
    await expect(page.locator('input')).toHaveCount(0)
})

test('signing in leads back to the page the visitor asked for, with the header links', async ({
    page
}) => {
    let signedIn = false
    await page.route('**/api/v1/user/self', (route) =>
        route.fulfill({ json: { payload: signedIn ? { user: member } : {} } })
    )
    await page.route('**/api/v1/auth/login', (route) => {
        signedIn = true
        return route.fulfill({ json: { payload: { user: member } } })
    })
    const aboutLink = page.locator('.header-links a[href="/about"]')

    await page.goto('/about?from=friend')
    await expect(page).toHaveURL('/login')
    await expect(aboutLink).toHaveCount(0)

    await page.locator('input[name="username"]').fill('Alice')
    await page.locator('input[type="password"]').fill('password')
    await page.locator('form').getByRole('button', { name: 'Sign in' }).click()

    await expect(page).toHaveURL('/about?from=friend')
    await expect(aboutLink).toBeVisible()
})
