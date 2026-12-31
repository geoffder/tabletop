import { expect, test, type Page } from '@playwright/test'
import { expectNoErrors, openScenario, settle, watchErrors } from './harness.js'

// A step without an action (Undo, another player's Undo, a history step) must finish its motion
// within 0.2 s. Each AnimationContext the presenter makes records when its motion ends.

type Step = { kind: string; action: string; end: number; fades: number[] }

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
        const presenter = Reflect.get(window.alexandrosSession, 'presenter')
        const deps = Reflect.get(presenter, 'deps')
        const create = deps.createAnimationContext
        deps.createAnimationContext = () => {
            const context = create()
            const step: Step = { kind: '', action: '', end: 0, fades: [] }
            window.steps.push(step)
            const play = context.play.bind(context)
            context.play = async () => {
                const children: { startTime(): number; duration(): number }[] =
                    context.actionTimeline.getChildren(false)
                step.end = Math.max(0, ...children.map((c) => c.startTime() + c.duration()))
                const tweens: { vars: { opacity?: number } }[] = context.actionTimeline.getChildren(
                    true,
                    true,
                    false
                )
                step.fades = tweens.flatMap(({ vars }) =>
                    vars.opacity === undefined ? [] : [vars.opacity]
                )
                return play()
            }
            context.step = step
            return context
        }
        window.alexandrosSession.addGameStateChangeListener(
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

// A march with a card from the hand, which can be undone, and a card taken after it.
async function aTurn(page: Page) {
    await openScenario(page, 'Midgame')
    await page
        .getByRole('button', { name: /in hand\. March with it$/ })
        .first()
        .press('Enter')
    await page
        .getByRole('button', { name: /^Stop at / })
        .first()
        .press('Enter')
    await page.locator('.act', { hasText: 'March' }).press('Enter')
    await settle(page)
    await page
        .getByRole('button', { name: /^Take the / })
        .first()
        .press('Enter')
    await settle(page)
}

test('your own Undo of a card and of a march', async ({ page }) => {
    await aTurn(page)
    await timeSteps(page)
    await act(page, () => window.alexandrosSession.undo())
    await act(page, () => window.alexandrosSession.undo())
    await expectActionlessWithinBudget(page)
})

test("another player's Undo", async ({ page }) => {
    await aTurn(page)
    await timeSteps(page)
    // As another client sees an Undo: no action of this session's is being taken back.
    await page.evaluate(() => {
        window.alexandrosSession.willUndo = () => {}
    })
    await act(page, () => window.alexandrosSession.undo())
    await expectActionlessWithinBudget(page)
})

test('history steps back and forward, and jumps to either end', async ({ page }) => {
    await aTurn(page)
    await timeSteps(page)
    await act(page, () => window.alexandrosSession.history.goToPreviousAction())
    await act(page, () => window.alexandrosSession.history.goToNextAction())
    await act(page, () => window.alexandrosSession.history.goToBeginning())
    await act(page, () => window.alexandrosSession.history.goToEnd())
    await expectActionlessWithinBudget(page)
})
