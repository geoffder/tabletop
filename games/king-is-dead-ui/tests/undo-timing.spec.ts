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
        const presenter = Reflect.get(window.kingIsDeadSession, 'presenter')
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
        window.kingIsDeadSession.addGameStateChangeListener(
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

// A swap, a summons and a pass.
async function aTurn(page: Page) {
    await openScenario(page, 'Invasion looms')
    await page.getByRole('button', { name: 'Play Manoeuvre' }).press('Enter')
    for (const name of [/Welsh in Warwick$/, /Scottish in Strathclyde$/, /English in Devon$/]) {
        await page.getByRole('button', { name }).press('Enter')
        await settle(page)
    }
}

test('your own Undo of a summons and of a card', async ({ page }) => {
    await aTurn(page)
    await timeSteps(page)
    await act(page, () => window.kingIsDeadSession.undo())
    await act(page, () => window.kingIsDeadSession.undo())
    await expectActionlessWithinBudget(page)
})

test('Undo of a region decided', async ({ page }) => {
    await openScenario(page, 'Last struggle')
    await act(page, () => window.kingIsDeadSession.pass())
    await timeSteps(page)
    await act(page, () => window.kingIsDeadSession.undo())
    await expectActionlessWithinBudget(page)
})

test("another player's Undo", async ({ page }) => {
    await aTurn(page)
    await timeSteps(page)
    // As another client sees an Undo: no action of this session's is being taken back.
    await page.evaluate(() => {
        window.kingIsDeadSession.willUndo = () => {}
    })
    await act(page, () => window.kingIsDeadSession.undo())
    await expectActionlessWithinBudget(page)
})

test('history steps back and forward, and jumps to either end', async ({ page }) => {
    await openScenario(page, 'Coronation')
    await timeSteps(page)
    await act(page, () => window.kingIsDeadSession.history.goToPreviousAction())
    await act(page, () => window.kingIsDeadSession.history.goToNextAction())
    await act(page, () => window.kingIsDeadSession.history.goToBeginning())
    await act(page, () => window.kingIsDeadSession.history.goToEnd())
    await expectActionlessWithinBudget(page)
})
