import { expect, test, type Page } from '@playwright/test'
import {
    actionCount,
    expectNoErrors,
    expectOnlyErrors,
    openScenario,
    press,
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
        [...document.querySelectorAll('svg.fendo-board *')]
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

// Every node a step moved or faded is back at rest once it lands. The rings of the pawns not
// chosen rest faded by design: an Undo of a move chooses its pawn again.
function restless(page: Page) {
    return page.evaluate(
        () =>
            [...document.querySelectorAll('svg.fendo-board g:not(.unchosen)')].filter(
                (node) =>
                    node.getAttribute('opacity') !== '0' && getComputedStyle(node).opacity !== '1'
            ).length
    )
}

async function expectNoOffsetMatrix(page: Page, step: () => Promise<unknown>) {
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
    await page.clock.runFor(20)
    await step()
    const drawn: string[] = []
    for (let i = 0; i <= 45; i++) {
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
    test(`moves, fences, placements, Undo and history steps move without an offset matrix(), ${flat ? 'flat' : 'tilted'}`, async ({
        page
    }) => {
        await openScenario(page, 'Closing off', { clock: true })
        await page.evaluate((want) => {
            if (window.fendoSession.flatBoard !== want) window.fendoSession.toggleFlatBoard()
        }, flat)
        await press(page, 'pawn on D4')
        // Up the D file and round the corner.
        await expectNoOffsetMatrix(page, () => press(page, 'move to E6'))
        await settle(page)
        await expectNoOffsetMatrix(page, () => press(page, 'fence E6-E7'))
        await settle(page)
        await page.getByRole('button', { name: 'Place', exact: true }).click()
        await expectNoOffsetMatrix(page, () => press(page, 'place a pawn on A6'))
        const history = (step: 'goToPreviousAction' | 'goToBeginning' | 'goToEnd') => () =>
            page.evaluate((name) => void window.fendoSession.history[name](), step)
        await expectNoOffsetMatrix(page, history('goToPreviousAction'))
        await expectNoOffsetMatrix(page, history('goToBeginning'))
        await expectNoOffsetMatrix(page, history('goToEnd'))
        for (let i = 0; i < 3; i++) {
            await expectNoOffsetMatrix(page, () =>
                page.evaluate(() => void window.fendoSession.undo())
            )
        }
    })
}

test('a fence that ends the game lands without an offset matrix()', async ({ page }) => {
    await openScenario(page, 'Majority', { clock: true })
    await press(page, 'pawn on E5')
    await expectNoOffsetMatrix(page, () => press(page, 'fence E5-F5'))
})

test('a step that fails to play leaves the next choices on show', async ({ page }) => {
    await openScenario(page, 'Closing off')
    await press(page, 'pawn on D4')
    await page.evaluate(() => {
        const animator = window.fendoSession.moveInterrupter
        if (animator === undefined) throw Error('The board animates')
        const dropStick = () => {
            Reflect.deleteProperty(animator, 'dropStick')
            throw Error('A failure to play the fence')
        }
        Object.assign(animator, { dropStick })
    })
    const before = await actionCount(page)
    await press(page, 'fence D4-D5')
    await settle(page)
    expect(await actionCount(page)).toBe(before + 1)
    await press(page, 'pawn on F6')
    const marks = page.locator('svg.fendo-board .mark')
    expect(await marks.count()).toBeGreaterThan(1)
    await expect
        .poll(() =>
            marks.evaluateAll((nodes) => nodes.map((node) => node.style.opacity).filter(Boolean))
        )
        .toEqual([])
    expectOnlyErrors(page, 'A failure to play the fence')
})

test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('a fence shows its stick at rest at once', async ({ page }) => {
        await openScenario(page, 'Closing off')
        await press(page, 'pawn on B2')
        const shown = await page.evaluate(async () => {
            const session = window.fendoSession
            const before = session.gameState.board.fences.length
            const [groove] = session.grooves
            await session.chooseGroove(groove)
            return {
                added: session.gameState.board.fences.length - before,
                playing: session.updatingVisibleState
            }
        })
        expect(shown).toEqual({ added: 1, playing: false })
    })
})
