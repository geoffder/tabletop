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
    await expect(page.locator('.panel')).toContainText('Activate a card you stand on')
    await page.getByRole('button', { name: 'Pyramid 11' }).click()
    await page.getByRole('button', { name: 'Activate The Lovers' }).click()
    await expect(page.locator('.panel')).toContainText('The Lovers')
    expect(errors).toEqual([])
})

test('with a mouse, the card pressed is the card pointed at', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    const entry = page.getByText('Middle game', { exact: true })
    await expect(async () => {
        await page.getByRole('button', { name: 'Scenarios' }).click()
        await expect(entry).toBeVisible({ timeout: 1000 })
    }).toPass()
    await entry.click()
    await expect(page.locator('.panel')).toContainText('Activate a card you stand on')
    // Only what a press lands on is told: nothing is played.
    await page.evaluate(() => {
        const landed: string[] = []
        Object.assign(window, { landed })
        for (const kind of ['pointerdown', 'pointerup', 'click']) {
            const tell = (event: Event) => {
                const { target } = event
                const hit = target instanceof Element ? target.closest('.hit') : null
                landed.push(`${kind} ${hit?.getAttribute('aria-label') ?? 'nothing'}`)
                event.stopPropagation()
                event.preventDefault()
            }
            window.addEventListener(kind, tell, true)
        }
    })
    const hits = page.locator('.fan .hit')
    const count = await hits.count()
    expect(count).toBeGreaterThan(3)
    for (let index = 0; index < count; index++) {
        await page.mouse.move(200, 300)
        await page.waitForTimeout(100)
        // The middle of what shows of the card.
        const at = await hits.nth(index).evaluate((hit) => {
            const { left, right, top, height } = hit.getBoundingClientRect()
            const y = top + height * 0.4
            const xs = Array.from({ length: Math.floor(right - left) }, (_, x) => left + x)
            const own = xs.filter((x) => document.elementFromPoint(x, y) === hit)
            const x = own[Math.floor(own.length / 2)] ?? left
            return { x, y, name: hit.getAttribute('aria-label') }
        })
        await page.mouse.move(at.x, at.y - 120)
        await page.mouse.move(at.x, at.y, { steps: 8 })
        await page.waitForTimeout(100)
        await page.mouse.down()
        await page.mouse.up()
        const landed = await page.evaluate(() => {
            const told: unknown = Reflect.get(window, 'landed')
            return Array.isArray(told) ? told.splice(0) : []
        })
        expect(landed).toEqual([
            `pointerdown ${at.name}`,
            `pointerup ${at.name}`,
            `click ${at.name}`
        ])
    }
})
