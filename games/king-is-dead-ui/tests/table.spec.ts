import { expect, test, type Page } from '@playwright/test'
import { ActionCard, CunningCard } from '@tabletop/king-is-dead'
import { CARD_BRIEFS, CARD_NAMES } from '../src/lib/model/describe.js'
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

const map = (page: Page) => page.getByRole('group', { name: 'Map of Britain' })
const choices = (page: Page) => map(page).getByRole('button')
const passButton = (page: Page) => page.getByRole('button', { name: 'Pass', exact: true })

async function mapPlace(page: Page) {
    const box = await map(page).boundingBox()
    if (box === null) throw Error('The map is on the page')
    return [box.x, box.y, box.width].map(Math.round)
}

const cardNames = (page: Page) =>
    page
        .getByRole('group', { name: 'Your hand' })
        .getByRole('button')
        .evaluateAll((cards) => cards.map((card) => card.getAttribute('aria-label') ?? ''))

// Presses whatever is offered first until the card has been played.
async function carryOut(page: Page) {
    const before = await actionCount(page)
    for (let step = 0; step < 6 && (await actionCount(page)) === before; step++) {
        const copied = page.getByRole('button', { name: /^Copy / })
        if (await copied.count()) await copied.first().press('Enter')
        else await choices(page).first().press('Enter')
        await settle(page)
    }
    expect(await actionCount(page)).toBe(before + 1)
}

test('a turn: play a card, summon a follower, Undo and Redo', async ({ page }) => {
    await createGame(page)
    expect(await actionCount(page)).toBe(0)
    await page.getByRole('button', { name: 'Play Assemble' }).first().click()
    await press(page, 'Choose Devon')
    await undoButton(page).click()
    await press(page, 'Choose Devon')
    await press(page, 'Choose Warwick')
    await press(page, 'Choose Warwick')
    await settle(page)
    expect(await actionCount(page)).toBe(1)
    await expect(page.getByText('Summon a follower to your court')).toBeVisible()
    await choices(page).first().press('Enter')
    await settle(page)
    expect(await actionCount(page)).toBe(2)
    await expect(passButton(page)).toBeVisible()

    await undoButton(page).click()
    await settle(page)
    expect(await actionCount(page)).toBe(1)
    await page.getByRole('button', { name: 'Redo', exact: true }).click()
    await settle(page)
    expect(await actionCount(page)).toBe(2)
})

test('a follower is chosen where it is pressed', async ({ page }) => {
    await openScenario(page, 'Invasion looms')
    await page.getByRole('button', { name: 'Play Manoeuvre' }).click()
    for (const [name, id] of [
        [/Welsh in Warwick$/, 'warwick'],
        [/Scottish in Strathclyde$/, 'strathclyde']
    ] as const) {
        const row = page.getByRole('button', { name })
        const box = await row.boundingBox()
        if (box === null) throw Error('The row is on the page')
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
        if (id === 'warwick') {
            expect(await page.evaluate(() => window.kingIsDeadSession.lifted.size)).toBe(1)
            // A press on the sea lets go, and the same follower can be chosen again.
            const sea = await map(page).boundingBox()
            if (sea === null) throw Error('The map is on the page')
            await page.mouse.click(sea.x + sea.width * 0.82, sea.y + sea.height * 0.42)
            expect(await page.evaluate(() => window.kingIsDeadSession.lifted.size)).toBe(0)
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
        }
    }
    await settle(page)
    expect(await actionCount(page)).toBe(1)
})

test('two regions trade places from the order down the side', async ({ page }) => {
    await openScenario(page, 'A swap to undo')
    await page.getByRole('button', { name: 'Play Negotiate' }).click()
    const order = page.getByRole('button', { name: /, struggle \d$/ })
    await expect(order).toHaveCount(7)
    await page.getByRole('button', { name: 'Choose Moray, struggle 1' }).click()
    await page.getByRole('button', { name: 'Choose Warwick, struggle 4' }).click()
    await expect(order).toHaveCount(2)
    await page.getByRole('button', { name: 'Choose Warwick, struggle 1' }).click()
    await settle(page)
    expect(await actionCount(page)).toBe(1)
})

for (const scenario of [
    'Midgame',
    'No effect',
    'Cunning spy ambush march',
    'Cunning aid influence dispute',
    'Cunning edict resist quell',
    'Cunning muster suppress plot'
]) {
    test(`every card can be played: ${scenario}`, async ({ page }) => {
        await openScenario(page, scenario)
        for (const name of new Set(await cardNames(page))) {
            if (!name.startsWith('Play ')) continue
            await page.getByRole('button', { name, exact: true }).last().click()
            const idle = page.locator('.does', { hasText: 'Play' })
            if (await idle.count()) await idle.click()
            else await carryOut(page)
            await settle(page)
            await expect(page.getByText('Summon a follower to your court')).toBeVisible()
            await undoButton(page).click()
            await settle(page)
        }
    })
}

test('cunning actions of the others show their backs alone', async ({ page }) => {
    await openScenario(page, 'Cunning muster suppress plot')
    const cards = (name: string) =>
        page
            .locator('.player', { hasText: name })
            .locator('.cards > .card')
            .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('title')))
    expect((await cards('Alice')).slice(-3)).toEqual(['Muster', 'Suppress', 'Plot'])
    expect((await cards('Bartholomew')).slice(-3)).toEqual(Array(3).fill('A cunning action'))
    expect((await cards('Chen')).slice(-3)).toEqual(Array(3).fill('A cunning action'))
})

test('a card is read when it cannot be played', async ({ page }) => {
    await openScenario(page, 'Cunning muster suppress plot')
    await page.getByRole('button', { name: 'Read Plot' }).click()
    await expect(page.getByText(/wins you a tie for the crown/)).toBeVisible()
})

test('the last pass says what it decides, and the ending says why', async ({ page }) => {
    await openScenario(page, 'Last struggle')
    await passButton(page).click()
    await settle(page)
    await passButton(page).click()
    await settle(page)
    await expect(
        page.getByText('If you pass, Devon goes to the Scots and the crown is settled')
    ).toBeVisible()
    await passButton(page).click()
    await settle(page)
    await expect(page.getByText('Alice is crowned')).toBeVisible()
    await expect(page.getByText('Level on the Scots, ahead on the English')).toBeVisible()
})

for (const width of [1440, 393, 320]) {
    test(`the ending is told in full at ${width} wide`, async ({ page }) => {
        await page.setViewportSize({ width, height: 760 })
        await openScenario(page, 'Partners')
        await page.evaluate(() => window.kingIsDeadSession.pass())
        for (let step = 0; step < 40; step++) {
            await settle(page)
            if (await page.evaluate(() => window.kingIsDeadSession.gameState.result)) break
            await page.evaluate(() => window.kingIsDeadSession.pass())
        }
        await expect(page.locator('.ending strong')).toBeVisible()
        const spill = await page.locator('.sheet').evaluate((sheet) => {
            const words = sheet.querySelector('.ending')?.getBoundingClientRect()
            const room = sheet.getBoundingClientRect()
            return words && [room.top - words.top, words.bottom - room.bottom].map(Math.round)
        })
        expect(Math.max(...(spill ?? [Infinity]))).toBeLessThanOrEqual(0)
    })
}

test('a third region in unrest brings the French', async ({ page }) => {
    await openScenario(page, 'Invasion looms')
    await expect(
        page.getByText('If you pass, Warwick falls into unrest and the French invade')
    ).toBeVisible()
    await passButton(page).click()
    await settle(page)
    await expect(page.getByText('Alice repels the French')).toBeVisible()
    await expect(
        map(page).getByRole('img', { name: 'Warwick: unstable', exact: true })
    ).toBeVisible()
})

for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [820, 1100],
    [393, 760],
    [320, 640]
] as const) {
    test(`the map keeps its place and every prompt fits at ${width} wide`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        for (const scenario of ['Partners', 'Cunning spy ambush march', 'No effect']) {
            await openScenario(page, scenario)
            // The map is still being fitted as the scenario opens.
            await page.waitForTimeout(600)
            const place = await mapPlace(page)
            const start = await actionCount(page)
            const steady = async () => {
                expect(await mapPlace(page)).toEqual(place)
                const spill = await page.locator('.sheet').evaluate((sheet) => {
                    const room = sheet.getBoundingClientRect()
                    return [...sheet.querySelectorAll('.words, .buttons')].map((node) => {
                        const box = node.getBoundingClientRect()
                        return {
                            above: Math.round(room.top - box.top),
                            below: Math.round(box.bottom - room.bottom),
                            right: Math.round(box.right - room.right)
                        }
                    })
                })
                for (const { above, below, right } of spill) {
                    expect(above).toBeLessThanOrEqual(0)
                    expect(below).toBeLessThanOrEqual(0)
                    expect(right).toBeLessThanOrEqual(0)
                }
            }
            for (const name of new Set(await cardNames(page))) {
                await page.getByRole('button', { name, exact: true }).last().click()
                await steady()
                const copied = page.getByRole('button', { name: /^Copy / })
                if (await copied.count()) await copied.first().press('Enter')
                if (await choices(page).count()) {
                    const offered = await choices(page).count()
                    if (offered > 1) await choices(page).first().press('Enter')
                    await settle(page)
                    await steady()
                }
                // Back to where the scenario began, a press at a time.
                const open = () => page.evaluate(() => window.kingIsDeadSession.hasLocalSelection)
                while ((await actionCount(page)) > start || (await open())) {
                    await undoButton(page).click()
                    await settle(page)
                }
            }
        }
    })
}

test.describe('a phone held upright', () => {
    test.use({ viewport: { width: 393, height: 844 }, hasTouch: true })

    test('shows small player cards that open the full ones', async ({ page }) => {
        await openScenario(page, 'Midgame')
        const full = page.locator('.player', { hasText: 'Alice' })
        const left = async () => (await full.boundingBox())?.x ?? Number.NaN
        expect(await left()).toBeLessThan(0)
        await page.getByRole('button', { name: /^Alice: .*Show the players$/ }).click()
        await expect.poll(left).toBeGreaterThanOrEqual(0)
        await expect.poll(async () => (await full.boundingBox())?.width).toBeLessThanOrEqual(393)
    })

    test('counts the same courts on the small cards and the full ones', async ({ page }) => {
        await openScenario(page, 'Partners')
        const small = await page
            .locator('.strip .count')
            .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim()))
        const full = await page
            .locator('.player .backing b')
            .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim()))
        expect(small).toHaveLength(12)
        expect(small).toEqual(full)
    })

    // As much of a phone's page as its browser's own bars leave.
    test('gives the map half the screen under the browser’s bars', async ({ page }) => {
        await page.setViewportSize({ width: 393, height: 760 })
        await openScenario(page, 'Midgame')
        // The harness's own bars take 100 px of it.
        expect((await map(page).boundingBox())?.height).toBeGreaterThan(660 * 0.55)
    })

    test('keeps a full hand on the screen', async ({ page }) => {
        for (const width of [393, 360, 320]) {
            await page.setViewportSize({ width, height: 844 })
            await openScenario(page, 'A swap to undo')
            const sides = await page.locator('.hand .held').evaluateAll((nodes) => {
                const boxes = nodes.map((node) => node.getBoundingClientRect())
                return {
                    count: nodes.length,
                    left: Math.min(...boxes.map(({ left }) => left)),
                    right: Math.max(...boxes.map(({ right }) => right))
                }
            })
            expect(sides.count).toBe(8)
            expect(sides.left).toBeGreaterThanOrEqual(0)
            expect(sides.right).toBeLessThanOrEqual(width)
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

test('the last step is told in a sentence while looking back', async ({ page }) => {
    await openScenario(page, 'Two players')
    const told = () => page.locator('.prompt .told').innerText()
    for (let step = 0; step < 6; step++) {
        await page.evaluate(() => window.kingIsDeadSession.history.goToPreviousAction())
        await settle(page)
        expect((await told()).replace(/\s+/g, ' ')).toMatch(
            /^(\w+(, \w+)*( and \w+)? passed|\w+: .+|\w+ took from \w+|\w+ (went to the|fell into) .+)$/
        )
    }
})

test('the scroll has room for what any card does', async ({ page }) => {
    for (const [width, height] of [
        [1440, 900],
        [393, 760],
        [320, 640]
    ] as const) {
        await page.setViewportSize({ width, height })
        await openScenario(page, 'Cunning muster suppress plot')
        await page.getByRole('button', { name: 'Read Plot' }).click()
        const words = page.locator('.prompt .read')
        await expect(words).toContainText('Plot')
        for (const card of Object.values({ ...ActionCard, ...CunningCard })) {
            const cut = await words.evaluate((node, text) => {
                node.textContent = text
                return node.scrollHeight - node.clientHeight
            }, `${CARD_NAMES[card]}. ${CARD_BRIEFS[card]}`)
            expect(cut, `${card} at ${width}`).toBeLessThanOrEqual(1)
        }
    }
})
