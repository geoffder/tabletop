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
        return {
            matrices: nodes.flatMap(
                (node) =>
                    `${node.getAttribute('transform') ?? ''} ${node.getAttribute('style') ?? ''}`.match(
                        /matrix\([^)]*\)/g
                    ) ?? []
            ),
            alexander: document.querySelector('.alexander')?.getBoundingClientRect().x
        }
    })
}

async function film(page: Page, step: () => Promise<unknown>) {
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
    await page.clock.runFor(20)
    await step()
    const places = new Set<number | undefined>()
    for (let frame = 0; frame <= 70; frame++) {
        const { matrices, alexander } = await sample(page)
        expect(matrices).toEqual([])
        places.add(alexander)
        await page.clock.runFor(20)
    }
    await page.clock.resume()
    await settle(page)
    // Whatever moved is back at rest where the state has it.
    const restless = await page.evaluate(() =>
        [...document.querySelectorAll<SVGElement>('svg.board g')]
            .filter((node) => node.style.opacity !== '' || node.style.visibility !== '')
            .map((node) => node.outerHTML.slice(0, 80))
    )
    expect(restless).toEqual([])
    return places.size
}

const act = (page: Page, name: string) => () =>
    page.locator('.act', { hasText: name }).press('Enter')

test('a march walks Alexander along his way, and Undo and history slide him', async ({ page }) => {
    await openScenario(page, 'Midgame', { clock: true })
    // A card from the hand turns nothing up, so the march can be undone.
    await page
        .getByRole('button', { name: /in hand\. March with it$/ })
        .first()
        .press('Enter')
    await page
        .getByRole('button', { name: /^Stop at / })
        .first()
        .press('Enter')
    expect(await film(page, act(page, 'March'))).toBeGreaterThan(8)
    expect(
        await film(page, () =>
            page.evaluate(() => void window.alexandrosSession.history.goToPreviousAction())
        )
    ).toBeGreaterThan(2)
    await film(page, () => page.evaluate(() => void window.alexandrosSession.history.goToEnd()))
    expect(
        await film(page, () => page.evaluate(() => void window.alexandrosSession.undo()))
    ).toBeGreaterThan(2)
})

test('guards are turned out, posted and recalled', async ({ page }) => {
    await openScenario(page, 'Take over', { clock: true })
    await page.getByRole('button', { name: /^Bartholomew’s province/ }).press('Enter')
    await film(page, act(page, 'Take over'))
    await film(page, () => page.evaluate(() => void window.alexandrosSession.undo()))
    await expect(page.getByRole('button', { name: /^Bartholomew’s province/ })).toHaveCount(1)
})

test('taxes count every score up to where it ends', async ({ page }) => {
    await openScenario(page, 'Four governors', { clock: true })
    await page.locator('.act', { hasText: 'Levy' }).press('Enter')
    await film(page, act(page, 'Levy taxes'))
    const shown = await page
        .locator('.player .score')
        .evaluateAll((nodes) => nodes.map((node) => Number(node.textContent)))
    const scores = await page.evaluate(() => {
        const state = window.alexandrosSession.gameState
        return state.turnManager.turnOrder.map((id) => state.getPlayerState(id).score)
    })
    expect(shown).toEqual(scores)
})

test('a turn replayed from the history ends where it was', async ({ page }) => {
    await openScenario(page, 'Four governors', { clock: true })
    const before = await page.evaluate(() => window.alexandrosSession.gameState.actionCount)
    await page.getByRole('tab', { name: 'History' }).or(page.getByText('History')).first().click()
    await film(page, () => page.getByTitle('Replay on the map').nth(2).press('Enter'))
    await page.clock.runFor(6000)
    await settle(page)
    expect(await page.evaluate(() => window.alexandrosSession.gameState.actionCount)).toBe(before)
})
