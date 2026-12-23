import { expect, test, type Page } from '@playwright/test'
import { expectNoErrors, openScenario, placeOn, settle, watchErrors } from './harness.js'

// A step without an action (Undo, another player's Undo, a history step) must finish its motion
// within 0.2 s. Each AnimationContext the presenter makes records when its motion ends.

type Step = { kind: string; action: string; end: number }

declare global {
    interface Window {
        steps: Step[]
    }
}

const ACTIONLESS_BUDGET = 0.2

test.beforeEach(({ page }) => watchErrors(page))
test.afterEach(({ page }) => expectNoErrors(page))

async function timeSteps(page: Page) {
    await page.evaluate(() => {
        window.steps = []
        // The presenter is the session's own; the spec reaches in to time each step.
        const presenter = Reflect.get(window.minoaSession, 'presenter')
        const deps = Reflect.get(presenter, 'deps')
        const create = deps.createAnimationContext
        deps.createAnimationContext = () => {
            const context = create()
            const step: Step = { kind: '', action: '', end: 0 }
            window.steps.push(step)
            const play = context.play.bind(context)
            context.play = async () => {
                const children: { startTime(): number; duration(): number }[] =
                    context.actionTimeline.getChildren(false)
                step.end = Math.max(0, ...children.map((c) => c.startTime() + c.duration()))
                return play()
            }
            context.step = step
            return context
        }
        window.minoaSession.addGameStateChangeListener(
            async ({ kind, action, animationContext }) => {
                const step: Step = Reflect.get(animationContext, 'step')
                step.kind = kind
                step.action = action?.type ?? '-'
            }
        )
    })
}

async function act(page: Page, run: () => unknown) {
    await page.evaluate(run)
    await settle(page)
}

async function expectActionlessWithinBudget(page: Page) {
    const steps = await page.evaluate(() => window.steps)
    const actionless = steps.filter((step) => step.action === '-' && step.kind !== '')
    expect(actionless.length).toBeGreaterThan(0)
    for (const step of actionless) {
        expect(step.end, `${step.kind} step`).toBeLessThanOrEqual(ACTIONLESS_BUDGET)
    }
}

// Alice's last coloured stick, which fills the edge with Bob's, then a black stick.
async function play(page: Page) {
    await openScenario(page, 'Filling the edge')
    await placeOn(page, 'E9–F9')
    await settle(page)
    await page
        .getByRole('button', { name: /^place a black stick on / })
        .first()
        .press('Enter')
    await settle(page)
}

test('your own Undo of a black stick and of a filled edge', async ({ page }) => {
    await play(page)
    await timeSteps(page)
    await act(page, () => window.minoaSession.undo())
    await act(page, () => window.minoaSession.undo())
    expect(await page.evaluate(() => window.minoaSession.gameState.actionCount)).toBe(0)
    await expectActionlessWithinBudget(page)
})

test("another player's Undo", async ({ page }) => {
    await play(page)
    await timeSteps(page)
    // As another client sees an Undo.
    await page.evaluate(() => {
        window.minoaSession.willUndo = () => {}
    })
    await act(page, () => window.minoaSession.undo())
    await expectActionlessWithinBudget(page)
})

test('history steps back and forward, and jumps to either end', async ({ page }) => {
    await play(page)
    await timeSteps(page)
    await act(page, () => window.minoaSession.history.goToPreviousAction())
    await act(page, () => window.minoaSession.history.goToPreviousAction())
    await act(page, () => window.minoaSession.history.goToNextAction())
    await act(page, () => window.minoaSession.history.goToBeginning())
    await act(page, () => window.minoaSession.history.goToEnd())
    await expectActionlessWithinBudget(page)
})
