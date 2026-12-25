import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

test('a scenario opens on the turn, and a pyramid picked offers its card', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
    })
    await page.goto('/', { waitUntil: 'networkidle' })
    const entry = page.getByText('Middle game', { exact: true })
    await expect(async () => {
        await page.getByRole('button', { name: 'Scenarios' }).click()
        await expect(entry).toBeVisible({ timeout: 1000 })
    }).toPass()
    await entry.click()
    await expect(page.locator('.panel')).toContainText('Play or activate a card')
    await page.getByRole('button', { name: 'Pyramid 11' }).click()
    await page.getByRole('button', { name: 'Activate The Lovers' }).click()
    await expect(page.locator('.panel')).toContainText('The Lovers')
    expect(errors).toEqual([])
})

test('a challenge won marks the territories that won it', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    const entry = page.getByText('Challenge won', { exact: true })
    await expect(async () => {
        await page.getByRole('button', { name: 'Scenarios' }).click()
        await expect(entry).toBeVisible({ timeout: 1000 })
    }).toPass()
    await entry.click()
    await page.getByRole('button', { name: 'Draw', exact: true }).click()
    await page.getByRole('button', { name: 'Pass', exact: true }).click()
    await expect(page.locator('.space-mark.won')).toHaveCount(0)
    await page.getByRole('button', { name: 'End turn', exact: true }).click()
    await expect(page.locator('.panel')).toContainText('Alice won')
    await expect(page.locator('.space-mark.won')).toHaveCount(3)
})
