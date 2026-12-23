import { expect, test, type Page } from '@playwright/test'
import {
    actionCount,
    createGame,
    expectNoErrors,
    openScenario,
    placeOn,
    settle,
    watchErrors
} from './harness.js'

// Firefox 140 leaves the offset of an SVG matrix() transform out of a CSS zoom, and the board is
// drawn under one at view scale, so nothing on the board may move by a matrix() with an offset.
// Each step is sampled frame by frame on a paused clock.

test.beforeEach(({ page }) => watchErrors(page))
test.afterEach(({ page }) => expectNoErrors(page))

function offsetMatrices(page: Page) {
    return page.evaluate(() =>
        [...document.querySelectorAll('svg.minoa-board *')]
            .map(
                (node) =>
                    `${node.getAttribute('transform') ?? ''} ${node.getAttribute('style') ?? ''}`
            )
            .filter((drawn) =>
                [...drawn.matchAll(/matrix\(([^)]*)\)/g)].some((match) => {
                    const [, , , , e, f] = match[1].split(/[\s,]+/).map(Number)
                    return Math.abs(e) > 1e-6 || Math.abs(f) > 1e-6
                })
            )
    )
}

// How high each stick's body is drawn above the board, in screen units.
function lifts(page: Page) {
    return page.evaluate(() =>
        Object.fromEntries(
            [...document.querySelectorAll('svg.minoa-board .stick')].map((stick) => {
                const body = stick.querySelector(':scope > g')
                const match = /translate\(0 (-?[\d.]+)\)/.exec(
                    body?.getAttribute('transform') ?? ''
                )
                return [stick.getAttribute('aria-label') ?? '', match ? 0 - Number(match[1]) : 0]
            })
        )
    )
}

async function expectNoOffsetMatrix(page: Page, step: () => Promise<unknown>) {
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
    await page.clock.runFor(20)
    await step()
    const drawn: string[] = []
    for (let i = 0; i <= 60; i++) {
        drawn.push(...(await offsetMatrices(page)))
        await page.clock.runFor(20)
    }
    await page.clock.resume()
    await settle(page)
    drawn.push(...(await offsetMatrices(page)))
    expect(drawn).toEqual([])
}

test('a placed stick drops in, and lifts off on Undo', async ({ page }) => {
    await createGame(page, { clock: true })
    const before = await actionCount(page)
    // Partway through its drop the stick is still above the board: the move is made on a paused
    // clock, which then runs just into the drop.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
    await page.evaluate(() => void window.minoaSession.place(window.minoaSession.placements[30]))
    await page.clock.runFor(60)
    expect(Math.max(...Object.values(await lifts(page)))).toBeGreaterThan(0)
    await page.clock.resume()
    await settle(page)
    expect(await actionCount(page)).toBe(before + 1)
    expect(Math.max(...Object.values(await lifts(page)))).toBe(0)
    await page.evaluate(() => void window.minoaSession.undo())
    await settle(page)
    expect(await page.evaluate(() => window.minoaSession.gameState.board.sticks.length)).toBe(0)
})

test('placing, filling the edge, Undo and history move without an offset matrix()', async ({
    page
}) => {
    await openScenario(page, 'Filling the edge', { clock: true })
    await expectNoOffsetMatrix(page, () => placeOn(page, 'E9–F9'))
    await expectNoOffsetMatrix(page, () => page.evaluate(() => void window.minoaSession.undo()))
    await expectNoOffsetMatrix(page, () => placeOn(page, 'E9–F9'))
    const history = (step: 'goToPreviousAction' | 'goToBeginning' | 'goToEnd') => () =>
        page.evaluate((name) => void window.minoaSession.history[name](), step)
    await expectNoOffsetMatrix(page, history('goToPreviousAction'))
    await expectNoOffsetMatrix(page, history('goToEnd'))
})

test('a scored region tints in as its last stick lands', async ({ page }) => {
    await openScenario(page, 'Last region', { clock: true })
    await expect(page.locator('svg.minoa-board .tint')).toHaveCount(0)
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
    await placeOn(page, 'D4–E4')
    await page.clock.runFor(100)
    const early = await page.evaluate(() =>
        [...document.querySelectorAll<SVGElement>('svg.minoa-board .tint')].map((tint) =>
            Number(getComputedStyle(tint).fillOpacity)
        )
    )
    expect(early.length).toBe(2)
    for (const opacity of early) expect(opacity).toBeLessThan(0.1)
    await page.clock.resume()
    await settle(page)
    const rest = await page.evaluate(() =>
        [...document.querySelectorAll<SVGElement>('svg.minoa-board .tint')].map((tint) =>
            Number(getComputedStyle(tint).fillOpacity)
        )
    )
    for (const opacity of rest) expect(opacity).toBeCloseTo(0.32, 2)
})

test('after each step every stick stands at rest', async ({ page }) => {
    await openScenario(page, 'Filling the edge')
    await placeOn(page, 'E9–F9')
    await settle(page)
    for (const step of [
        'goToBeginning',
        'goToEnd',
        'goToPreviousAction',
        'goToNextAction'
    ] as const) {
        await page.evaluate((name) => void window.minoaSession.history[name](), step)
        await settle(page)
        const moved = await page.evaluate(() =>
            [
                ...document.querySelectorAll(
                    'svg.minoa-board .stick > g, svg.minoa-board .stick-shadow > g'
                )
            ]
                .map(
                    (node) =>
                        `${node.getAttribute('transform') ?? ''}${node.getAttribute('style') ?? ''}`
                )
                .filter((drawn) => drawn !== '' && drawn !== 'translate(0 0)')
        )
        expect(moved, step).toEqual([])
    }
})
