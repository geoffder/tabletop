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
}

test('a pyramid moved onto the last card of a power block wins', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
    })
    await openScenario(page, 'Near a win')
    await page.locator('[aria-label="Pyramid 1"]').click({ force: true })
    await expect(page.locator('.panel')).toContainText('Move, Grow, or Spawn a')
    await page.locator('[aria-label="Space 1, 1"]').click({ force: true })
    await expect(page.locator('.panel')).toContainText('Alice won')
    await expect(page.locator('.panel')).toContainText('power block')
    expect(errors).toEqual([])
})

test('the cards turn dark and light from the view menu, and stay as left', async ({ page }) => {
    await openScenario(page, 'Court cards')
    const menu = page.getByRole('button', { name: 'View options' })
    const dark = page.locator('.view-menu .list button', { hasText: 'Dark cards' })
    const stock = (fill: string) => page.locator(`rect[fill="${fill}"]`)
    await expect(stock('#fffdf7')).not.toHaveCount(0)
    await expect(stock('#1d2029')).toHaveCount(0)
    await menu.click()
    await expect(page.locator('.view-menu .list')).not.toContainText('Minimal faces')
    await dark.click()
    await expect(stock('#fffdf7')).toHaveCount(0)
    await expect(stock('#1d2029')).not.toHaveCount(0)
    await openScenario(page, 'Court cards')
    await expect(stock('#1d2029')).not.toHaveCount(0)
    await menu.click()
    await dark.click()
    await expect(stock('#1d2029')).toHaveCount(0)
})

test.describe('with motion', () => {
    test.use({ reducedMotion: 'no-preference' })

    test('three cards lift off the pile as a fan, and each flies to the hand from its place', async ({
        page
    }) => {
        await openScenario(page, 'Near a win')
        const deck = page.locator('.pile button.back')
        const lifted = page.locator('.lifted-back')
        const left = page.locator('.pile').first().locator('.count')
        await expect(left).toHaveText('54')
        const middles = (selector: string) =>
            page.locator(selector).evaluateAll((cards) =>
                cards.map((card) => {
                    const { left, width } = card.getBoundingClientRect()
                    return left + width / 2
                })
            )
        const settled = () =>
            page.waitForFunction(() =>
                [...document.querySelectorAll('.lifted-back, .pile .count')].every(
                    (card) => card.getAnimations().length === 0
                )
            )

        await deck.click()
        await expect(lifted).toHaveCount(3)
        await page.getByRole('button', { name: 'Undo', exact: true }).click()
        await expect(lifted).toHaveCount(0)

        // Without the pointer over the pile, which raises it and its count further.
        await settled()
        const chip = await left.boundingBox()
        await deck.dispatchEvent('click')
        await expect(lifted).toHaveCount(3)
        await settled()
        expect(await left.boundingBox()).toEqual(chip)
        // The pile's top card, last, is fanned left and leaves first.
        const hung = (await middles('.lifted-back')).toReversed()
        expect(hung).toEqual(hung.toSorted((a, b) => a - b))
        const flew = page.waitForFunction(() => {
            const flying = [...document.querySelectorAll('.flyer.face-down')]
            return (
                flying.length === 3 &&
                flying.map((card) => {
                    const { left, width } = card.getBoundingClientRect()
                    return left + width / 2
                })
            )
        })
        await deck.click()
        const start = await (await flew).jsonValue()
        if (!start) throw Error('Three cards fly')
        for (const [index, x] of start.entries()) expect(Math.abs(x - hung[index])).toBeLessThan(6)
        await expect(left).toHaveText('51')
        await expect(page.locator('.flyer')).toHaveCount(0)
    })
})
