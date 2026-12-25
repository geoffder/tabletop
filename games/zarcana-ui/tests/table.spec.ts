import { expect, type Page, test } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

async function openScenario(page: Page, name: string) {
    await page.goto('/', { waitUntil: 'networkidle' })
    const entry = page.getByText(name, { exact: true })
    await expect(async () => {
        await page.getByRole('button', { name: 'Scenarios' }).click()
        await expect(entry).toBeVisible({ timeout: 1000 })
    }).toPass()
    await entry.click()
    await expect(page.locator('.panel')).toContainText('Play or activate a card')
}

test('a scenario opens on the turn, and a card stood on offers its power', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
    })
    await openScenario(page, 'Middle game')
    await page.locator('[aria-label="Space 0, -1"]').click({ force: true })
    await expect(page.locator('.panel')).toContainText('The Chariot')
    expect(errors).toEqual([])
})

test('the Devil turns as many pyramids as the player likes, each undone in turn', async ({
    page
}) => {
    await openScenario(page, 'Extra cards')
    const panel = page.locator('.panel')
    const pyramid = (id: number) =>
        page.locator(`[aria-label="Pyramid ${id}"]`).dispatchEvent('click')
    const point = (way: string) => page.getByLabel(way, { exact: true }).dispatchEvent('click')
    // The Doppelganger is the Devil, last discarded.
    await page.getByLabel('The Doppelganger').first().dispatchEvent('click')
    await expect(panel).toContainText('as The Devil')
    await pyramid(5)
    await expect(panel).toContainText('turn any pyramids')
    await pyramid(15)
    await point('Point left')
    await expect(panel).toContainText('turn more, or')
    await pyramid(5)
    await point('Stand upright')
    await page
        .getByText(/^undo$/i)
        .first()
        .click()
    await expect(panel).toContainText('turn more, or')
    await pyramid(5)
    await point('Point towards you')
    await panel.getByRole('button', { name: 'Done' }).click()
    await expect(panel).not.toContainText('The Devil')
    await page.getByText('History', { exact: true }).click()
    await expect(page.locator('body')).toContainText('turned 2 pyramids')
})

test('a stack says how many cards it holds, and opens to look through', async ({ page }) => {
    await openScenario(page, 'Middle game')
    const view = page.getByRole('dialog', { name: 'Cards on this space, the top one first' })
    await page.getByRole('button', { name: '2 cards here: look through them' }).click()
    await expect(view).toContainText(/top.*bottom/i)
    const cards = view.locator('button.hit')
    await expect(cards).toHaveCount(2)
    await expect(cards.first()).toHaveAttribute('aria-label', 'The Sun')
    await expect(cards.last()).toHaveAttribute('aria-label', 'Eight of Rods')
    await page.locator('.panel').click()
    await expect(view).toBeHidden()
})

for (const [screen, viewport] of [
    ['phone', { width: 390, height: 640 }],
    ['desktop', { width: 1280, height: 800 }]
] as const) {
    test(`on a ${screen} the table ends at the hand, with nothing to scroll to below`, async ({
        page
    }) => {
        await page.setViewportSize(viewport)
        await openScenario(page, 'Middle game')
        const spare = () =>
            page
                .locator('.game-column')
                .evaluate((column) => column.scrollHeight - column.clientHeight)
        await expect.poll(spare).toBe(0)
        await page.locator('.fan .slot .hit').first().dispatchEvent('click')
        await expect(page.locator('.panel')).not.toContainText('Play or activate a card')
        await expect.poll(spare).toBe(0)
    })
}
