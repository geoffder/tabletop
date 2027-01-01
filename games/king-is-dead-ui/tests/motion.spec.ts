import { expect, type Page, test } from '@playwright/test'
import { expectNoErrors, openScenario, settle, watchErrors } from './harness.js'

// Firefox 140 leaves the offset of an SVG matrix() transform out of a CSS zoom, and the map is
// drawn under one at view scale, so nothing on it may move by a matrix() with an offset. Each step
// is sampled frame by frame on a paused clock.

test.beforeEach(({ page }) => watchErrors(page))
test.afterEach(({ page }) => expectNoErrors(page))

function sample(page: Page) {
    return page.evaluate(() => {
        const nodes = [...document.querySelectorAll('svg.board *')]
        const transforms = nodes.map((node) => node.getAttribute('transform') ?? '')
        return {
            matrices: nodes.flatMap(
                (node) =>
                    `${node.getAttribute('transform') ?? ''} ${node.getAttribute('style') ?? ''}`.match(
                        /matrix\([^)]*\)/g
                    ) ?? []
            ),
            picture: transforms.join('|'),
            flights: [...document.querySelectorAll<HTMLElement>('.flier')].map(
                (node) => node.style.transform
            )
        }
    })
}

async function film(page: Page, step: () => Promise<unknown>, frames = 70) {
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
    await page.clock.runFor(20)
    await step()
    const pictures = new Set<string>()
    const flights = new Set<string>()
    for (let frame = 0; frame <= frames; frame++) {
        const shown = await sample(page)
        expect(shown.matrices).toEqual([])
        pictures.add(shown.picture)
        for (const flight of shown.flights) flights.add(flight)
        await page.clock.runFor(20)
    }
    await page.clock.resume()
    await settle(page)
    // Whatever moved is back at rest where the state has it.
    const restless = await page.evaluate(() =>
        [...document.querySelectorAll<SVGElement>('svg.board g, svg.board circle')]
            .filter((node) => node.style.opacity !== '' || node.style.visibility !== '')
            .map((node) => node.outerHTML.slice(0, 80))
    )
    expect(restless).toEqual([])
    expect(await page.locator('.flier').count()).toBe(0)
    return { pictures: pictures.size, flights: flights.size }
}

const enter = (page: Page, name: RegExp | string) => () =>
    page.getByRole('button', { name }).first().press('Enter')
const back = (page: Page) => () =>
    page.evaluate(() => void window.kingIsDeadSession.history.goToPreviousAction())
const undo = (page: Page) => () => page.evaluate(() => void window.kingIsDeadSession.undo())

// Everything that moves stands where the state has it, with nothing left of its motion.
async function expectAtRest(page: Page) {
    await expect(page.locator('svg.board .mover[transform]')).toHaveCount(0)
}

test('followers trade places, one is summoned, and Undo and history bring them back', async ({
    page
}) => {
    await openScenario(page, 'Invasion looms', { clock: true })
    await enter(page, 'Play Manoeuvre')()
    // The one pressed rises at once.
    await film(page, enter(page, /Welsh in Warwick$/), 20)
    const swap = await film(page, enter(page, /Scottish in Strathclyde$/))
    expect(swap.pictures).toBeGreaterThan(12)
    const summons = await film(page, enter(page, /English in Devon$/))
    expect(summons.flights).toBeGreaterThan(12)
    await expectAtRest(page)
    const undone = await film(page, undo(page), 30)
    expect(undone.flights).toBeGreaterThan(3)
    expect((await film(page, undo(page), 30)).pictures).toBeGreaterThan(3)
    await expectAtRest(page)
})

test('what a choice moves slides there, and back as it is let go', async ({ page }) => {
    await openScenario(page, 'Invasion looms', { clock: true })
    await enter(page, 'Play Assemble')()
    expect((await film(page, enter(page, 'Choose Devon'), 20)).pictures).toBeGreaterThan(5)
    expect((await film(page, undo(page), 20)).pictures).toBeGreaterThan(5)
    await expectAtRest(page)
})

test('regions trade places in the order', async ({ page }) => {
    await openScenario(page, 'A swap to undo', { clock: true })
    await enter(page, 'Play Negotiate')()
    await enter(page, 'Choose Moray')()
    expect((await film(page, enter(page, 'Choose Warwick'), 20)).pictures).toBeGreaterThan(5)
    await film(page, enter(page, 'Choose Warwick'))
    expect((await film(page, undo(page), 30)).pictures).toBeGreaterThan(3)
    await expectAtRest(page)
})

test('a struggle raises a banner and clears the region', async ({ page }) => {
    await openScenario(page, 'Invasion looms', { clock: true })
    const struggle = await film(page, enter(page, 'Pass'), 90)
    expect(struggle.pictures).toBeGreaterThan(30)
    await expectAtRest(page)
    expect((await film(page, back(page), 30)).pictures).toBeGreaterThan(2)
    await film(page, () => page.evaluate(() => void window.kingIsDeadSession.history.goToEnd()), 30)
    await expectAtRest(page)
})

test('a turn replayed from the history ends where it was', async ({ page }) => {
    await openScenario(page, 'Midgame', { clock: true })
    const before = await page.evaluate(() => window.kingIsDeadSession.gameState.actionCount)
    await page.getByText('History').first().click()
    await film(page, () => page.getByTitle('Replay on the map').nth(1).press('Enter'))
    await page.clock.runFor(6000)
    await settle(page)
    expect(await page.evaluate(() => window.kingIsDeadSession.gameState.actionCount)).toBe(before)
    await expectAtRest(page)
})
