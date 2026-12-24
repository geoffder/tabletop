import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

test('a pyramid moved onto the last card of a power block wins', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
    })
    await page.goto('/', { waitUntil: 'networkidle' })
    const entry = page.getByText('Near a win', { exact: true })
    await expect(async () => {
        await page.getByRole('button', { name: 'Scenarios' }).click()
        await expect(entry).toBeVisible({ timeout: 1000 })
    }).toPass()
    await entry.click()
    await page.locator('[aria-label="Pyramid 1"]').click({ force: true })
    await expect(page.locator('.panel')).toContainText('Move, Grow, or Spawn a')
    await page.locator('[aria-label="Space 1, 1"]').click({ force: true })
    await expect(page.locator('.panel')).toContainText('Alice won')
    await expect(page.locator('.panel')).toContainText('power block')
    expect(errors).toEqual([])
})
