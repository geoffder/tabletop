import { expect, test } from '@playwright/test'
import {
    actionCount,
    createGame,
    expectNoErrors,
    openScenario,
    placeOn,
    settle,
    undoButton,
    watchErrors
} from './harness.js'

test.use({ reducedMotion: 'reduce' })

test.beforeEach(({ page }) => watchErrors(page))
test.afterEach(({ page }) => expectNoErrors(page))

const targets = (page: Parameters<typeof settle>[0]) =>
    page.getByRole('button', { name: /^place a .* stick on / })

test('a new game offers every line, black inside and your own on the edge', async ({ page }) => {
    await createGame(page)
    await expect(targets(page)).toHaveCount(156)
    await expect(page.getByRole('button', { name: /^place a black stick on / })).toHaveCount(132)
    await expect(page.getByRole('button', { name: /^place a red stick on / })).toHaveCount(24)
})

test('a click on a line places a stick there, and Undo takes it back', async ({ page }) => {
    await createGame(page)
    const target = page.getByRole('button', { name: 'place a black stick on E5–E6', exact: true })
    // A real click at the middle of its patch, which Playwright makes only once nothing drawn
    // over the patch would take it.
    await target.click()
    await settle(page)
    expect(await actionCount(page)).toBe(1)
    await expect(page.getByRole('img', { name: 'black stick on E5–E6' })).toHaveCount(1)
    await expect(targets(page)).toHaveCount(155)
    await undoButton(page).click()
    await settle(page)
    expect(await actionCount(page)).toBe(0)
    await expect(page.getByRole('img', { name: 'black stick on E5–E6' })).toHaveCount(0)
})

test('a coloured stick goes on the edge, and the card counts it', async ({ page }) => {
    await createGame(page)
    await placeOn(page, 'A1–A2')
    await settle(page)
    await expect(page.getByRole('img', { name: / stick on A1–A2$/ })).toHaveCount(1)
    await expect(page.getByText('11', { exact: true }).first()).toBeVisible()
})

test('lines that would close a region with no edge take no stick', async ({ page }) => {
    await openScenario(page, 'Closing off')
    await expect(page.getByRole('button', { name: 'place a black stick on C4–C5' })).toHaveCount(0)
    await expect(
        page.locator('svg.minoa-board .forbidden, svg.minoa-board .forbidden-mark')
    ).not.toHaveCount(0)
    await placeOn(page, 'A1–B2')
    await settle(page)
    expect(await actionCount(page)).toBe(1)
})

test("the last coloured stick fills the edge with the other player's", async ({ page }) => {
    await openScenario(page, 'Filling the edge')
    await placeOn(page, 'E9–F9')
    await settle(page)
    await expect(page.getByRole('img', { name: /^blue stick on / })).toHaveCount(12)
})

test('closing the last region ends the game with its score', async ({ page }) => {
    await openScenario(page, 'Last region')
    await placeOn(page, 'D4–E4')
    await settle(page)
    await expect(page.getByText('Alice wins')).toBeVisible()
    await expect(page.getByText(/55–41/)).toBeVisible()
    await expect(targets(page)).toHaveCount(0)
})

test('partners win together', async ({ page }) => {
    await openScenario(page, 'Partners')
    await placeOn(page, 'E9–F9')
    await settle(page)
    await expect(page.getByText('Alice and Carol win')).toBeVisible()
})

test('a player with no stick to place ends the game', async ({ page }) => {
    await openScenario(page, 'No move left')
    await page
        .getByRole('button', { name: /^place a black stick on / })
        .first()
        .press('Enter')
    await settle(page)
    await expect(page.getByText(/Carol had no stick left to place/)).toBeVisible()
})
