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
    return page.evaluate(() => window.fendoSession.gameState.activePlayerIds[0])
}

test('a turn moves a pawn and fences, and Undo takes it back a step at a time', async ({
    page
}) => {
    await createGame(page)
    const mover = await activePlayer(page)
    await press(page, 'pawn on D1')
    await press(page, 'move to B3')
    await expect.poll(() => actionCount(page)).toBe(1)
    expect(await activePlayer(page)).toBe(mover)
    await press(page, 'fence B3-C3')
    await expect.poll(() => actionCount(page)).toBe(2)
    expect(await activePlayer(page)).not.toBe(mover)

    await undoButton(page).click()
    await expect.poll(() => actionCount(page)).toBe(1)
    await expect(page.getByRole('button', { name: 'fence B3-C3' })).toHaveCount(1)
    // Undoing the move sends the pawn home still chosen; the next Undo lets it go.
    await undoButton(page).click()
    await expect.poll(() => actionCount(page)).toBe(0)
    await expect(page.getByRole('button', { name: 'move to B3' })).toHaveCount(1)
    await undoButton(page).click()
    await expect(page.getByRole('button', { name: 'move to B3' })).toHaveCount(0)
})

test('Place offers the squares a pawn may come in on, and places one', async ({ page }) => {
    await createGame(page)
    await page.getByRole('button', { name: 'Place', exact: true }).click()
    await press(page, 'place a pawn on A1')
    await expect.poll(() => actionCount(page)).toBe(1)
    await settle(page)
    expect(
        await page.evaluate(() => window.fendoSession.gameState.board.pawns.map((p) => p.id))
    ).toContain(1)
})

test('a tap off the choices lets go of the chosen pawn', async ({ page }) => {
    await createGame(page)
    await press(page, 'pawn on D1')
    await expect(page.getByRole('button', { name: 'move to D5' })).toHaveCount(1)
    await page.locator('svg.fendo-board').click({ position: { x: 5, y: 5 } })
    await expect(page.getByRole('button', { name: 'move to D5' })).toHaveCount(0)
    await expect(page.getByText('Choose a pawn to move, or')).toHaveCount(1)
})

test("a tap on a square's centre or a groove reaches it, among pieces on every side", async ({
    page
}) => {
    await openScenario(page, 'Midgame')
    const pawn = page.getByRole('button', { name: /^pawn on / }).first()
    const box = await pawn.boundingBox()
    expect(box).not.toBeNull()
    if (box === null) return
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    const groove = page.getByRole('button', { name: /^fence / }).first()
    await expect(groove).toHaveCount(1)
    const band = await groove.boundingBox()
    expect(band).not.toBeNull()
    if (band === null) return
    await page.mouse.click(band.x + band.width / 2, band.y + band.height / 2)
    await settle(page)
    expect(await actionCount(page)).toBe(1)
})

test('closing off a corner closes it for White, offering only the groove that may close it', async ({
    page
}) => {
    await openScenario(page, 'Closing off')
    await press(page, 'pawn on B2')
    await expect(page.getByRole('button', { name: /^fence / })).toHaveCount(1)
    await press(page, 'fence B2-C2')
    await settle(page)
    await expect(page.locator('svg.fendo-board path.area.white')).toHaveAttribute('d', /M/)
})

test('a move may not stop where no fence can follow', async ({ page }) => {
    await openScenario(page, 'No fence no stop')
    await press(page, 'pawn on A4')
    await expect(page.getByRole('button', { name: 'move to C4' })).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'move to D4' })).toHaveCount(0)
})

test('the last fence ends the game', async ({ page }) => {
    await openScenario(page, 'Last fence')
    await press(page, 'pawn on D4')
    await press(page, 'fence D4-E4')
    await settle(page)
    await press(page, 'pawn on F2')
    await press(page, 'move to F4')
    await settle(page)
    await press(page, 'fence F4-F5')
    await settle(page)
    await expect(page.getByText('Alice wins')).toBeVisible()
    await expect(page.getByText('Every area closed, 28 to 21')).toBeVisible()
})

test('a majority wins a 9×9 game at once', async ({ page }) => {
    await openScenario(page, 'Majority')
    await press(page, 'pawn on E5')
    await press(page, 'fence E5-F5')
    await settle(page)
    await expect(page.getByText('Alice wins')).toBeVisible()
    await expect(page.getByText('A majority of the board, 45 to 0')).toBeVisible()
})

test('a player who cannot act passes, and the banner says so', async ({ page }) => {
    await openScenario(page, 'Passing')
    await press(page, 'pawn on D4')
    await press(page, 'fence D4-D5')
    await settle(page)
    expect(await activePlayer(page)).toBe('player-1')
    await expect(page.getByText('Bob passes')).toBeVisible()
})

test('the view menu turns and flattens the board and hides the closed areas', async ({ page }) => {
    await openScenario(page, 'Midgame')
    const board = page.locator('svg.fendo-board')
    const option = (name: string) => page.getByRole('menuitemcheckbox', { name })
    await expect(board.locator('.area')).toHaveCount(2)
    await page.getByRole('button', { name: 'View options' }).click()
    // The menu stays open while options are changed.
    await option('Closed areas').click()
    await expect(option('Closed areas')).toHaveAttribute('aria-checked', 'false')
    await expect(board.locator('.area')).toHaveCount(0)
    const viewBox = await board.getAttribute('viewBox')
    await option('Top-down view').click()
    await expect.poll(() => board.getAttribute('viewBox')).not.toBe(viewBox)
    const turns = () => page.evaluate(() => window.fendoSession.quarterTurns)
    await page.getByRole('menuitem', { name: 'Turn board 90° clockwise' }).click()
    await expect.poll(turns).toBe(1)
    await page.getByRole('menuitem', { name: 'Turn board 90° anticlockwise' }).click()
    await page.getByRole('menuitem', { name: 'Turn board 90° anticlockwise' }).click()
    await expect.poll(turns).toBe(3)
    // Escape closes it.
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
})
