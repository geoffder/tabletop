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

function activePlayer(page: Page) {
    return page.evaluate(() => window.alienCitySession.gameState.activePlayerIds[0])
}

function chooseStructure(page: Page, label: RegExp) {
    return page
        .getByRole('toolbar', { name: 'Your supply' })
        .getByRole('button', { name: label, disabled: false })
}

test('a turn builds, then caps or skips, and Undo takes it back a step at a time', async ({
    page
}) => {
    await createGame(page)
    const builder = await activePlayer(page)
    await chooseStructure(page, /red towers?$/).click()
    const lot = page.getByRole('button', { name: /^build on / }).first()
    const name = await lot.getAttribute('aria-label')
    await lot.press('Enter')
    await expect.poll(() => actionCount(page)).toBe(1)
    expect(await activePlayer(page)).toBe(builder)
    await expect(page.getByRole('button', { name: /^cap the tower on / })).toHaveCount(1)
    await page.getByRole('button', { name: 'Skip capping', exact: true }).click()
    await expect.poll(() => actionCount(page)).toBe(2)
    expect(await activePlayer(page)).not.toBe(builder)

    await undoButton(page).click()
    await expect.poll(() => actionCount(page)).toBe(1)
    // Undoing the build takes it off with its structure still chosen; the next Undo lets it go.
    await undoButton(page).click()
    await expect.poll(() => actionCount(page)).toBe(0)
    await expect(page.getByRole('button', { name: name ?? '' })).toHaveCount(1)
    await undoButton(page).click()
    await expect(page.getByRole('button', { name: /^build on / })).toHaveCount(0)
})

test('Restart turn takes back a build and its skip, and Redo plays them again', async ({
    page
}) => {
    await createGame(page)
    await chooseStructure(page, /red towers?$/).click()
    await page
        .getByRole('button', { name: /^build on / })
        .first()
        .press('Enter')
    await expect.poll(() => actionCount(page)).toBe(1)
    await expect(page.getByRole('button', { name: 'Restart turn' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Skip capping', exact: true }).click()
    await expect.poll(() => actionCount(page)).toBe(2)

    await page.getByRole('button', { name: 'Restart turn' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Restart turn' }).click()
    await expect.poll(() => actionCount(page)).toBe(0)
    // A turn taken back whole leaves nothing chosen.
    await expect(page.getByRole('button', { name: /^build on / })).toHaveCount(0)
    await page.getByRole('button', { name: 'REDO', exact: true }).click()
    await expect.poll(() => actionCount(page)).toBe(1)
    await page.getByRole('button', { name: 'REDO', exact: true }).click()
    await expect.poll(() => actionCount(page)).toBe(2)
})

test("a click on a lot's centre builds there, among towers on every side", async ({ page }) => {
    await openScenario(page, 'Midgame')
    await chooseStructure(page, /dome/).first().click()
    const lots = page.getByRole('button', { name: /^build on / })
    await expect(lots.first()).toBeVisible()
    const box = await lots.last().boundingBox()
    expect(box).not.toBeNull()
    if (box === null) return
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await settle(page)
    expect(await actionCount(page)).toBe(1)
})

test('pointing at a lot shows the build there before it is made', async ({ page }) => {
    await openScenario(page, 'Midgame')
    await chooseStructure(page, /tower/).first().click()
    const lot = page.getByRole('button', { name: /^build on / }).first()
    const box = await lot.boundingBox()
    expect(box).not.toBeNull()
    if (box === null) return
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.locator('svg.alien-city-board .ghost')).toHaveCount(1)
    await expect(page.locator('svg.alien-city-board .formula')).toHaveCount(1)
    expect(await actionCount(page)).toBe(0)
})

test('the last build ends the game with no cap offered', async ({ page }) => {
    await openScenario(page, 'Last build')
    await chooseStructure(page, /green domes?$/).click()
    await press(page, 'build on G9')
    await expect(page.getByText(/wins|A draw/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Skip capping', exact: true })).toHaveCount(0)
})
