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
    await expect(panel).toContainText('choose a suit')
    await expect(minion).toHaveAttribute('aria-disabled', 'true')

    await suit('Coin').click()
    await minion.dispatchEvent('click')
    await expect(panel).toContainText('grow')
    // Undo steps back through the minion to choosing a suit, where another may be taken instead,
    // then puts the card down.
    const undo = page.getByRole('button', { name: 'Undo', exact: true })
    await undo.click()
    await expect(panel).toContainText('choose a minion')
    await undo.click()
    await expect(panel).toContainText('choose a suit')
    await suit('Cup').click()
    await expect(chosen('Cup')).toBeVisible()
    await undo.click()
    await expect(panel).toContainText('choose a suit')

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
    await expect(page.locator('.panel')).toContainText('take up to 2 from the discard pile')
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

test('a discard is drawn large when pressed, or held where a press would choose it', async ({
    browser
}) => {
    const file = (name: string) => new URL(`../src/scenarios/${name}.json`, import.meta.url)
    const open = async (name: string, touch: boolean) => {
        const context = await browser.newContext({
            hasTouch: touch,
            viewport: touch ? { width: 390, height: 664 } : { width: 1280, height: 860 },
            reducedMotion: 'reduce'
        })
        const page = await context.newPage()
        await page.goto('/', { waitUntil: 'networkidle' })
        await page.getByLabel('Scenario file').setInputFiles({
            name: 'position.json',
            mimeType: 'application/json',
            buffer: readFileSync(file(name))
        })
        return page
    }
    const pile = { name: /^Look through the discard pile/ }

    const desk = await open('middle-game', false)
    await desk.getByRole('button', pile).click()
    await desk
        .locator('.discard-view .view-card')
        .first()
        .click({ position: { x: 8, y: 40 } })
    await expect(desk.locator('.close-look')).toBeVisible()
    await desk.locator('.close-look').click()
    await expect(desk.locator('.close-look')).toHaveCount(0)
    await expect(desk.locator('.discard-view')).toBeVisible()
    await desk.context().close()

    const phone = await open('middle-game', true)
    await phone.getByRole('button', pile).tap()
    await phone
        .locator('.discard-view .view-card')
        .first()
        .tap({ position: { x: 8, y: 40 } })
    await expect(phone.locator('.close-look')).toBeVisible()
    await phone.locator('.close-look').tap()
    await expect(phone.locator('.close-look')).toHaveCount(0)
    await expect(phone.locator('.discard-view')).toBeVisible()
    await phone.context().close()

    const choosing = await open('more-major-arcana', true)
    await choosing.locator('.fan .hit[aria-label="Judgement"]').dispatchEvent('click')
    await choosing.locator('[aria-label="Pyramid 10"]').dispatchEvent('click')
    const panel = choosing.getByRole('group', { name: 'Cards to take back' })
    const card = panel.locator('.view-card').first()
    const spot = await card.boundingBox()
    if (!spot) throw Error('A card to hold')
    const at = [{ x: spot.x + 8, y: spot.y + spot.height / 2 }]
    const touches = await choosing.context().newCDPSession(choosing)
    await touches.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at })
    await expect(choosing.locator('.close-look')).toBeVisible()
    await touches.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(choosing.locator('.close-look')).toBeVisible()
    await expect(panel.getByRole('button', { name: 'Take 0 cards' })).toBeVisible()
    await choosing.locator('.close-look').tap()
    await card.tap({ position: { x: 8, y: 20 } })
    await expect(choosing.locator('.close-look')).toHaveCount(0)
    await expect(panel.getByRole('button', { name: 'Take 1 card' })).toBeVisible()
    await choosing.context().close()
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
    await expect(view.locator('.run-across')).toHaveText(/Newest\s*Oldest/)
    await open()
    await expect(newestFirst).toHaveAttribute('aria-pressed', 'true')
    await named(['Page of Rods', 'Nine of Cups'])
})

test('destroying the last territory warns that everyone loses, then ends the game', async ({
    page
}) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/', { waitUntil: 'networkidle' })
    const entry = page.getByText('Last territory', { exact: true })
    await expect(async () => {
        await page.getByRole('button', { name: 'Scenarios' }).click()
        await expect(entry).toBeVisible({ timeout: 1000 })
    }).toPass()
    await entry.click()
    const panel = page.locator('.panel')
    await expect(panel).toContainText('Play or activate a card')
    await page.getByRole('button', { name: /Three of Swords/ }).click()
    await page.getByRole('button', { name: 'Pyramid 5', exact: true }).click()
    // Near the card's edge: the pyramid covers its middle.
    await page.getByRole('button', { name: 'Space 0, 0' }).click({ position: { x: 40, y: 30 } })
    await page.getByRole('button', { name: /everyone loses/ }).click()
    await expect(panel).toContainText('Everyone was lost to the void')
    await expect(panel).toContainText('The last territory was destroyed')
    await page.getByRole('tab', { name: 'History' }).click()
    await expect(page.getByText(/the last territory: everyone was lost to the void$/)).toBeVisible()
    expect(errors).toEqual([])
})

test('a sword that can only destroy the last territory waits for that choice', async ({ page }) => {
    const file = new URL('../src/scenarios/last-territory.json', import.meta.url)
    const position = JSON.parse(readFileSync(file, 'utf8'))
    const [last] = position.state.board.territories
    const deck = position.state.deck.items
    const TWO_OF_CUPS = last.cardId - 12
    deck[deck.indexOf(TWO_OF_CUPS)] = last.cardId
    last.cardId = TWO_OF_CUPS
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.getByLabel('Scenario file').setInputFiles({
        name: 'position.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(position))
    })
    const panel = page.locator('.panel')
    await expect(panel).toContainText('Play or activate a card')
    await page.getByRole('button', { name: /Three of Swords/ }).click()
    await page.getByRole('button', { name: 'Pyramid 5', exact: true }).click()
    await page.getByRole('button', { name: 'Space 0, 0' }).click({ position: { x: 40, y: 30 } })
    await expect(panel).toContainText('Two of Cups: everyone loses')
    await page.getByRole('button', { name: /everyone loses/ }).click()
    await expect(panel).toContainText('Everyone was lost to the void')
})

test('a draw takes as many cards as the player asks for', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('/', { waitUntil: 'networkidle' })
    const entry = page.getByText('Middle game', { exact: true })
    await expect(async () => {
        await page.getByRole('button', { name: 'Scenarios' }).click()
        await expect(entry).toBeVisible({ timeout: 1000 })
    }).toPass()
    await entry.click()
    const panel = page.locator('.panel')
    await panel.getByRole('button', { name: 'Draw', exact: true }).click()
    const fewer = panel.getByRole('button', { name: 'Draw one fewer' })
    const more = panel.getByRole('button', { name: 'Draw one more' })
    await expect(fewer).toHaveCount(0)
    await page.locator('.fan button').first().click()
    await expect(panel).toContainText('Draw 1')
    await expect(more).toBeDisabled()
    await fewer.click()
    await expect(fewer).toBeDisabled()
    await panel.getByRole('button', { name: 'Draw none' }).click()
    await expect(panel).toContainText('Score')
})
