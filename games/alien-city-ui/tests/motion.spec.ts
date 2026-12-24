import { expect, test, type Page } from '@playwright/test'
import { expectNoErrors, openScenario, press, settle, watchErrors } from './harness.js'

// Firefox 140 leaves the offset of an SVG matrix() transform out of a CSS zoom, and the board is
// drawn under one at view scale, so nothing on the board may move by a matrix() with an offset.
// Each step is sampled frame by frame on a paused clock.

test.beforeEach(({ page }) => watchErrors(page))
test.afterEach(({ page }) => expectNoErrors(page))

function offsetMatrices(page: Page) {
    return page.evaluate(() =>
        [...document.querySelectorAll('svg.alien-city-board *')]
            .flatMap(
                (node) =>
                    `${node.getAttribute('transform') ?? ''} ${node.getAttribute('style') ?? ''}`.match(
                        /matrix\([^)]*\)/g
                    ) ?? []
            )
            .filter((matrix) => {
                const values = matrix.slice(7, -1).split(/[ ,]+/).map(Number)
                return values[4] !== 0 || values[5] !== 0
            })
    )
}

// Every node a step moved or faded is back at rest once it lands; the ghost of a build being
// weighed rests faded by design.
function restless(page: Page) {
    return page.evaluate(
        () =>
            [...document.querySelectorAll('svg.alien-city-board g:not(.ghost)')].filter(
                (node) => getComputedStyle(node).opacity !== '1'
            ).length
    )
}

async function expectNoOffsetMatrix(page: Page, step: () => Promise<unknown>) {
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
    await page.clock.runFor(20)
    await step()
    const drawn: string[] = []
    for (let i = 0; i <= 30; i++) {
        drawn.push(...(await offsetMatrices(page)))
        await page.clock.runFor(20)
    }
    await page.clock.resume()
    await settle(page)
    drawn.push(...(await offsetMatrices(page)))
    expect(drawn).toEqual([])
    expect(await restless(page)).toBe(0)
}

for (const flat of [true, false]) {
    test(`builds, caps, Undo and history steps move without an offset matrix(), ${flat ? 'flat' : 'tilted'}`, async ({
        page
    }) => {
        await openScenario(page, 'Midgame', { clock: true })
        await page.evaluate((want) => {
            if (window.alienCitySession.flatBoard !== want)
                window.alienCitySession.toggleFlatBoard()
        }, flat)
        await page
            .getByRole('toolbar', { name: 'Your supply' })
            .getByRole('button', { name: /tower/, disabled: false })
            .first()
            .click()
        const lot = await page
            .getByRole('button', { name: /^build on / })
            .first()
            .getAttribute('aria-label')
        await expectNoOffsetMatrix(page, () => press(page, lot ?? ''))
        await settle(page)
        const tower = await page
            .getByRole('button', { name: /^cap the tower on / })
            .first()
            .getAttribute('aria-label')
        await expectNoOffsetMatrix(page, () => press(page, tower ?? ''))
        const history = (step: 'goToPreviousAction' | 'goToBeginning' | 'goToEnd') => () =>
            page.evaluate((name) => void window.alienCitySession.history[name](), step)
        await expectNoOffsetMatrix(page, history('goToPreviousAction'))
        await expectNoOffsetMatrix(page, history('goToEnd'))
        await expectNoOffsetMatrix(page, () =>
            page.evaluate(() => void window.alienCitySession.undo())
        )
        await expectNoOffsetMatrix(page, () =>
            page.evaluate(() => void window.alienCitySession.undo())
        )
    })
}
