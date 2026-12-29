import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

test('a scenario opens on the turn, and a pyramid picked offers its card', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
    })
    await page.goto('/', { waitUntil: 'networkidle' })
    const entry = page.getByText('Middle game', { exact: true })
    await expect(async () => {
        await page.getByRole('button', { name: 'Scenarios' }).click()
        await expect(entry).toBeVisible({ timeout: 1000 })
    }).toPass()
    await entry.click()
    await expect(page.locator('.panel')).toContainText('Play or activate a card')
    await page.getByRole('button', { name: 'Pyramid 11' }).click()
    await page.getByRole('button', { name: 'Activate The Lovers' }).click()
    await expect(page.locator('.panel')).toContainText('The Lovers')
    expect(errors).toEqual([])
})

test('a challenge won marks the territories that won it', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    const entry = page.getByText('Challenge won', { exact: true })
    await expect(async () => {
        await page.getByRole('button', { name: 'Scenarios' }).click()
        await expect(entry).toBeVisible({ timeout: 1000 })
    }).toPass()
    await entry.click()
    await page.getByRole('button', { name: 'Draw', exact: true }).click()
    await page.getByRole('button', { name: 'Pass', exact: true }).click()
    await expect(page.locator('.space-mark.won')).toHaveCount(0)
    await page.getByRole('button', { name: 'End turn', exact: true }).click()
    await expect(page.locator('.panel')).toContainText('Alice won')
    await expect(page.locator('.space-mark.won')).toHaveCount(3)
})

test("the Magician's power is used as the suit chosen for it, and only that suit", async ({
    page
}) => {
    const file = new URL('../src/scenarios/middle-game.json', import.meta.url)
    const position = JSON.parse(readFileSync(file, 'utf8'))
    const [mine, theirs] = position.state.factions
    const MAGICIAN = 1
    theirs.hand[theirs.hand.indexOf(MAGICIAN)] = mine.hand[0]
    mine.hand[0] = MAGICIAN
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.getByLabel('Scenario file').setInputFiles({
        name: 'position.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(position))
    })
    const panel = page.locator('.panel')
    const suit = (name: string) => panel.getByRole('button', { name })
    const chosen = (name: string) => panel.getByRole('img', { name })
    const minion = page.locator('[aria-label="Pyramid 0"]')
    await page.locator('.fan .hit[aria-label="The Magician"]').click()
    await expect(panel).toContainText('use it as which suit?')
    await expect(minion).toHaveAttribute('aria-disabled', 'true')

    await suit('Disc').click()
    await minion.dispatchEvent('click')
    await expect(panel).toContainText('grow')
    // Undo steps back through the minion to choosing a suit, where another may be taken instead,
    // then puts the card down.
    const undo = page.getByRole('button', { name: 'Undo', exact: true })
    await undo.click()
    await expect(panel).toContainText('choose a minion')
    await undo.click()
    await expect(panel).toContainText('use it as which suit?')
    await suit('Cup').click()
    await expect(chosen('Cup')).toBeVisible()
    await undo.click()
    await expect(panel).toContainText('use it as which suit?')

    // The suit may be tapped on the card's coin too.
    await page.locator('.slot.out .coin.open button[title^="Sword"]').click({
        position: await page
            .locator('.slot.out .coin')
            .evaluate((coin) => ({ x: coin.clientWidth * 0.15, y: coin.clientHeight * 0.5 }))
    })
    await expect(chosen('Sword')).toBeVisible()
    await undo.click()
    await undo.click()
    await expect(panel).toContainText('Play or activate a card')
})

test('Judgement shows every discard over their pile, and takes those picked', async ({ page }) => {
    const file = new URL('../src/scenarios/more-major-arcana.json', import.meta.url)
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.getByLabel('Scenario file').setInputFiles({
        name: 'position.json',
        mimeType: 'application/json',
        buffer: readFileSync(file)
    })
    const cards = page.getByRole('group', { name: 'Cards to take back' })
    const count = page.locator('.discard-pile .count')
    await page.locator('.fan .hit[aria-label="Judgement"]').click()
    await page.locator('[aria-label="Pyramid 10"]').dispatchEvent('click')
    await expect(page.locator('.panel')).toContainText('take back up to 2 discards')
    await expect(cards.getByRole('button', { name: 'Take 0 cards' })).toBeDisabled()
    const held = Number(await count.innerText())

    await cards.locator('.hit').first().dispatchEvent('click')
    await cards.locator('.hit').last().dispatchEvent('click')
    await cards.getByRole('button', { name: 'Take 2 cards' }).click()
    await expect(cards).toHaveCount(0)
    await expect(count).toHaveText(String(held - 1))
})

test('on a short phone the open Star Wheel fits the board, every sign within reach', async ({
    page
}) => {
    await page.setViewportSize({ width: 375, height: 548 })
    await page.goto('/', { waitUntil: 'networkidle' })
    const entry = page.getByText('Star wheel', { exact: true })
    await expect(async () => {
        await page.getByRole('button', { name: 'Scenarios' }).click()
        await expect(entry).toBeVisible({ timeout: 1000 })
    }).toPass()
    await entry.click()
    await expect(page.locator('.panel')).toContainText('Choose your sign')
    const wheel = page.getByLabel('Star Wheel')
    await expect(async () => {
        const [open, board] = [
            await wheel.boundingBox(),
            await page.locator('.board-area').boundingBox()
        ]
        if (!open || !board) throw Error('The wheel lies on the board')
        expect(open.height).toBeGreaterThan(100)
        expect(open.y + open.height).toBeLessThanOrEqual(board.y + board.height)
    }).toPass()
    await wheel.getByRole('button', { name: 'Libra' }).click()
    await expect(page.locator('.panel')).toContainText('Play or activate a card')
})

test('a spectator sees the hand in play by its backs', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    const entry = page.getByText('Middle game', { exact: true })
    await expect(async () => {
        await page.getByRole('button', { name: 'Scenarios' }).click()
        await expect(entry).toBeVisible({ timeout: 1000 })
    }).toPass()
    await entry.click()
    await expect(page.getByLabel('Your hand').locator('.hit')).toHaveCount(6)
    await page.getByRole('button', { name: 'Options', exact: true }).click()
    await page.getByText('Protected mode').click()
    await page.getByLabel('Protected view').selectOption('spectator')
    const hand = page.getByLabel('Alice, 6 cards in hand')
    await expect(hand.locator('.down')).toHaveCount(6)
    await expect(hand.locator('.hit')).toHaveCount(0)
})

test('cards discarded for a draw show to everyone before they are shuffled away', async ({
    page
}) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const file = new URL('../src/scenarios/middle-game.json', import.meta.url)
    const position = JSON.parse(readFileSync(file, 'utf8'))
    const { deck, discard } = position.state
    discard.push(...deck.items.splice(1))
    deck.remaining = 1
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.getByLabel('Scenario file').setInputFiles({
        name: 'position.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(position))
    })
    const counts = page.locator('.piles .count')
    const flyers = page.locator('.flyer')
    const panel = page.locator('.panel')
    await expect(counts).toHaveText(['1', String(discard.length)])
    await panel.getByRole('button', { name: 'Draw', exact: true }).click()
    for (const name of ['The Chariot', 'Two of Cups']) {
        await page.locator(`.fan .hit[aria-label="${name}"]`).dispatchEvent('click')
    }
    await panel.getByRole('button', { name: 'Draw 2' }).click()
    const after = [String(discard.length + 1), '0']
    await expect(counts).toHaveText(after)
    await expect(flyers).toHaveCount(0)
    await page.getByText('History', { exact: true }).click()
    await expect(page.locator('.history')).toContainText(
        'discarded The Chariot and Two of Cups, drawing 2'
    )

    await page.locator('#harness-options').click()
    await page.locator('label', { hasText: 'Protected mode' }).first().click()
    for (const viewer of ['player-2', 'spectator']) {
        await page.getByLabel('Protected view').selectOption(viewer)
        await page.getByRole('button', { name: 'step backwards' }).click()
        await expect(counts).toHaveText(['1', String(discard.length)])
        await expect(flyers).toHaveCount(0)
        await page.getByRole('button', { name: 'step forwards' }).click({ modifiers: ['Shift'] })
        await expect(page.locator('.flyer:not(.packed) > svg')).toHaveCount(2)
        await expect(counts).toHaveText(after)
        await expect(flyers).toHaveCount(0)
    }
})

test('the discards show by suit or newest first, as last picked', async ({ page }) => {
    const file = new URL('../src/scenarios/middle-game.json', import.meta.url)
    const view = page.locator('.discard-view')
    const cards = view.locator('.hit')
    const named = (names: string[]) =>
        expect
            .poll(() => cards.evaluateAll((all) => all.map((card) => card.ariaLabel)))
            .toEqual(names)
    const newestFirst = view.getByRole('button', { name: 'Newest first' })
    const open = async () => {
        await page.goto('/', { waitUntil: 'networkidle' })
        await page.getByLabel('Scenario file').setInputFiles({
            name: 'position.json',
            mimeType: 'application/json',
            buffer: readFileSync(file)
        })
        await page.getByRole('button', { name: /^Look through the discard pile/ }).click()
    }
    await open()
    await named(['Nine of Cups', 'Page of Rods'])
    await newestFirst.click()
    await named(['Page of Rods', 'Nine of Cups'])
    await open()
    await expect(newestFirst).toHaveAttribute('aria-pressed', 'true')
    await named(['Page of Rods', 'Nine of Cups'])
})
