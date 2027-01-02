import { expect, test, type Page } from '@playwright/test'
import {
    actionCount,
    createGame,
    expectNoErrors,
    openScenario,
    press,
    settle,
    undoButton,
    watchErrors
} from './harness.js'

test.use({ reducedMotion: 'reduce' })
test.beforeEach(({ page }) => watchErrors(page))
test.afterEach(({ page }) => expectNoErrors(page))

const map = (page: Page) => page.getByRole('group', { name: 'Map of the empire' })
const corners = (page: Page) => page.getByRole('button', { name: /^Stop at / })

async function mapPlace(page: Page) {
    const box = await map(page).boundingBox()
    if (box === null) throw Error('The map is on the page')
    return [box.x, box.y, box.width].map(Math.round)
}

async function chooseMarch(page: Page) {
    await page
        .getByRole('button', { name: /^March with the / })
        .first()
        .click()
    await corners(page).first().press('Enter')
}

test('a turn: march, take a card, end the turn, and Undo', async ({ page }) => {
    await createGame(page)
    expect(await actionCount(page)).toBe(0)
    await chooseMarch(page)
    await undoButton(page).click()
    await expect(page.getByText('Choose where Alexander stops')).toBeVisible()
    await corners(page).first().press('Enter')
    await page.getByRole('button', { name: /^March\b.*turns up a card/ }).click()
    await settle(page)
    expect(await actionCount(page)).toBe(1)

    await page
        .getByRole('button', { name: /^Take the / })
        .first()
        .click()
    await settle(page)
    expect(await actionCount(page)).toBe(2)
    await undoButton(page).click()
    await settle(page)
    expect(await actionCount(page)).toBe(1)
    await page.getByRole('button', { name: 'Redo', exact: true }).click()
    await settle(page)
    expect(await actionCount(page)).toBe(2)
})

test('a card chosen leaves its place for the prompt, and goes back when pressed', async ({
    page
}) => {
    await openScenario(page, 'Midgame')
    const held = page.getByRole('button', { name: /in hand\. March with it$/ })
    const count = await held.count()
    await held.nth(2).press('Enter')
    await expect(held).toHaveCount(count - 1)
    const inPlay = page.getByRole('button', { name: /^Put the .* back$/ })
    await expect(inPlay).toHaveCount(1)
    // Another card takes its place in one press.
    const [first] = await page.getByRole('button', { name: /^March with the / }).all()
    await first?.press('Enter')
    await expect(held).toHaveCount(count)
    await expect(inPlay).toHaveCount(1)
    await inPlay.press('Enter')
    await expect(inPlay).toHaveCount(0)
    await expect(page.getByText('Choose a card, face up or from your hand')).toBeVisible()
})

test('a corner is chosen where it is pressed', async ({ page }) => {
    await openScenario(page, 'Midgame')
    await page
        .getByRole('button', { name: /^March with the / })
        .first()
        .click()
    const corner = corners(page).nth(2)
    const box = await corner.boundingBox()
    if (box === null) throw Error('The corner is on the page')
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(corner).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.act', { hasText: 'March' })).toBeEnabled()
    // A press on the sea lets go of it.
    const sea = await map(page).boundingBox()
    if (sea === null) throw Error('The map is on the page')
    await page.mouse.click(sea.x + sea.width * 0.44, sea.y + sea.height * 0.07)
    await expect(corner).toHaveAttribute('aria-pressed', 'false')
})

test('another way is a press away, and every corner stays a place to stop', async ({ page }) => {
    await openScenario(page, 'Midgame')
    await page
        .getByRole('button', { name: /^March with the / })
        .first()
        .click()
    const stops = await corners(page).count()
    const way = () => page.evaluate(() => window.alexandrosSession.marchPlan?.route.join())
    for (let index = 0; index < stops; index++) {
        await corners(page).nth(index).press('Enter')
        await expect(corners(page)).toHaveCount(stops)
        const other = page.getByRole('button', { name: 'Other way' })
        if ((await other.count()) === 0) continue
        const before = await way()
        await other.click()
        expect(await way()).not.toBe(before)
    }
})

test('taking a province over from the player who holds it', async ({ page }) => {
    await openScenario(page, 'Take over')
    await page.getByRole('button', { name: /^Bartholomew’s province/ }).press('Enter')
    await expect(page.getByText(/keeps/)).toBeVisible()
    await page
        .getByRole('button', { name: /^Post a guard on the / })
        .first()
        .press('Enter')
    await page.getByRole('button', { name: 'Take over', exact: true }).click()
    await settle(page)
    expect(await actionCount(page)).toBe(1)
    await expect(page.getByRole('button', { name: /^Bartholomew’s province/ })).toHaveCount(0)
})

test('levying taxes shows everybody’s share, then the ending', async ({ page }) => {
    await openScenario(page, 'Near a hundred')
    await page.locator('.act', { hasText: 'Levy' }).click()
    await expect(page.locator('.incomes .income')).toHaveCount(3)
    await page.locator('.act', { hasText: 'Levy taxes' }).click()
    await settle(page)
    await expect(page.getByText(/Alice wins/i)).toBeVisible()
    await expect(page.getByText('A hundred points were reached')).toBeVisible()
})

test('red walls make the turn the last, and the table says so', async ({ page }) => {
    await openScenario(page, 'Last walls')
    const cards = page.getByRole('button', { name: /^March with the |in hand\. March with it$/ })
    const warning = page.getByText('Last turn of the game')
    for (let card = 0; card < (await cards.count()); card++) {
        await cards.nth(card).press('Enter')
        const stops = await corners(page).count()
        for (let stop = 0; stop < stops; stop++) {
            await corners(page).nth(stop).press('Enter')
            if (await warning.isVisible()) break
        }
        if (await warning.isVisible()) break
    }
    await expect(warning).toBeVisible()
    await page.locator('.act', { hasText: 'March' }).click()
    await settle(page)
    await expect(page.locator('.walls')).toHaveText('Last turn')
    await page.getByRole('button', { name: 'End game', exact: true }).click()
    await settle(page)
    await expect(page.getByText(/^The dark walls ran out, so .* turn was the last$/)).toBeVisible()
})

for (const [width, height] of [
    [1440, 900],
    [1280, 900],
    [390, 760],
    [320, 640]
] as const) {
    test(`the map keeps its place through a turn at ${width} wide`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await openScenario(page, 'Four governors')
        const place = await mapPlace(page)
        await page.locator('.act', { hasText: 'Levy' }).click()
        expect(await mapPlace(page)).toEqual(place)
        await undoButton(page).click()
        const provinces = page.locator('.land-target')
        for (let index = 0; index < Math.min(6, await provinces.count()); index++) {
            await provinces.nth(index).press('Enter')
            expect(await mapPlace(page)).toEqual(place)
        }
        // The harness shows a banner of its own in History, which moves the whole table.
        const dock = page.locator('.dock')
        const tall = (await dock.boundingBox())?.height
        await page.evaluate(() => window.alexandrosSession.history.goToPreviousAction())
        await settle(page)
        expect((await dock.boundingBox())?.height).toBe(tall)
    })
}

test.describe('a phone held upright', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

    test('shows small player cards that open the full ones', async ({ page }) => {
        await openScenario(page, 'Midgame')
        const full = page.locator('.player', { hasText: 'Alice' })
        const left = async () => (await full.boundingBox())?.x ?? Number.NaN
        expect(await left()).toBeLessThan(0)
        await page.getByRole('button', { name: /^Alice: .*Show the players$/ }).click()
        await expect.poll(left).toBeGreaterThanOrEqual(0)
        await expect.poll(async () => (await full.boundingBox())?.width).toBeLessThanOrEqual(390)
    })

    // As much of a phone's page as its browser's own bars leave.
    test('gives the map most of the width under the browser’s bars', async ({ page }) => {
        await page.setViewportSize({ width: 393, height: 660 })
        await openScenario(page, 'Midgame')
        expect((await map(page).boundingBox())?.width).toBeGreaterThan(393 * 0.88)
        await page
            .getByRole('button', { name: /in hand\. March with it$/ })
            .first()
            .press('Enter')
        await corners(page).first().press('Enter')
        expect((await map(page).boundingBox())?.width).toBeGreaterThan(393 * 0.88)
    })

    test('fits every card of the dock on the screen', async ({ page }) => {
        for (const width of [390, 360, 320]) {
            await page.setViewportSize({ width, height: 844 })
            await openScenario(page, 'Midgame')
            const sides = (cards: string) =>
                page.locator(cards).evaluateAll((nodes) => {
                    const boxes = nodes.map((node) => node.getBoundingClientRect())
                    return {
                        count: nodes.length,
                        left: Math.min(...boxes.map(({ left }) => left)),
                        right: Math.max(...boxes.map(({ right }) => right))
                    }
                })
            const [offer, hand] = [await sides('.market .slot'), await sides('.hand .held')]
            expect([offer.count, hand.count]).toEqual([3, 8])
            expect(offer.left).toBeGreaterThanOrEqual(8)
            expect(hand.left).toBeGreaterThanOrEqual(offer.right)
            expect(hand.right).toBeLessThanOrEqual(width - 8)
        }
    })
})

for (const [width, height] of [
    [568, 320],
    [600, 540]
] as const) {
    test(`no small player cards at ${width} by ${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await openScenario(page, 'Midgame')
        await expect(page.locator('.strip')).toHaveCount(0)
    })
}

test('a card that stands for any emblem says so', async ({ page }) => {
    await openScenario(page, 'Any emblem')
    await press(page, 'March with the lyre')
    await expect(page.getByText(/is free, so choose/)).toBeVisible()
    expect(await corners(page).count()).toBeGreaterThan(3)
})

test('the last turn is told in a sentence while looking back', async ({ page }) => {
    await openScenario(page, 'Four governors')
    await page.evaluate(() => window.alexandrosSession.history.goToPreviousAction())
    await settle(page)
    const told = await page.locator('.prompt .told').innerText()
    expect(told.replace(/\s+/g, ' ')).toMatch(
        /^\w+ marched with ?(from hand)?, (no new|\d+) walls?(, \w+.*)*$/
    )
})

test('Restart turn is not offered for the turn of the player before', async ({ page }) => {
    await openScenario(page, 'Midgame')
    await page
        .getByRole('button', { name: /^March with the / })
        .first()
        .click()
    await expect(undoButton(page)).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Restart turn' })).toHaveCount(0)
})

test('a card a guard could stand in for is kept with a press', async ({ page }) => {
    await openScenario(page, 'Four governors')
    const land = page.locator('.land-target')
    const kept = page.getByRole('button', { name: /Keep it and stand the guard there$/ })
    // The first province where the guard could stand on either emblem.
    for (let index = 0; index < (await land.count()); index++) {
        await land.nth(index).press('Enter')
        if ((await kept.count()) > 0) break
    }
    const emblem = (await kept.first().getAttribute('aria-label'))?.split(' ')[0] ?? ''
    await kept.first().press('Enter')
    await expect(
        page.getByRole('button', { name: `Guard on the ${emblem}`, exact: true })
    ).toHaveCount(1)
})
