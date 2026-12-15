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
    await expect(page.locator('.panel')).toContainText('Activate a card you stand on')
    await page.getByRole('button', { name: 'Pyramid 11' }).click()
    await page.getByRole('button', { name: 'Activate The Lovers' }).click()
    await expect(page.locator('.panel')).toContainText('The Lovers')
    expect(errors).toEqual([])
})
