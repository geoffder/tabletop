import type { Attachment } from 'svelte/attachments'
import { prefersReducedMotion } from 'svelte/motion'
import type { AnimationContext, TransitionStep } from '@tabletop/frontend-components'
import type { HydratedAlexandrosGameState } from '@tabletop/alexandros'
import type { AlexandrosGameSession } from '$lib/model/session.svelte.js'

type Step = TransitionStep<HydratedAlexandrosGameState, AnimationContext>

const COUNT = { delay: 0.35, time: 0.6 }
const QUICK = 0.18

// Counts each score up as taxes come in, wherever it is written: the full card and the small one
// are both on the page on a phone.
export class ScoreAnimator {
    private readonly nodes = new Map<string, Set<HTMLElement>>()
    private readonly listener = (step: Step) => this.present(step)

    constructor(private readonly session: AlexandrosGameSession) {}

    readonly attach: Attachment = () => {
        this.session.addGameStateChangeListener(this.listener)
        return () => this.session.removeGameStateChangeListener(this.listener)
    }

    scoreAt(playerId: string): Attachment<HTMLElement> {
        return (node) => {
            const nodes = this.nodes.get(playerId) ?? new Set()
            this.nodes.set(playerId, nodes.add(node))
            return () => nodes.delete(node)
        }
    }

    private async present({ kind, from, to, action, animationContext }: Step) {
        if (
            from === undefined ||
            kind === 'initial' ||
            kind === 'reconciliation' ||
            kind === 'view-switch' ||
            kind === 'edit' ||
            prefersReducedMotion.current
        ) {
            return
        }
        for (const { playerId, score } of to.players) {
            const before = from.getPlayerState(playerId).score
            if (before === score) continue
            const write = (value: number) => this.write(playerId, value)
            const count = {
                shown: before,
                get value() {
                    return this.shown
                },
                set value(value: number) {
                    this.shown = value
                    write(Math.round(value))
                }
            }
            animationContext.actionTimeline.to(
                count,
                { value: score, duration: action ? COUNT.time : QUICK, ease: 'power1.out' },
                action ? COUNT.delay : 0
            )
        }
    }

    // The text node Svelte keeps up to date is written to, not replaced.
    private write(playerId: string, value: number) {
        for (const node of this.nodes.get(playerId) ?? []) {
            if (node.firstChild) node.firstChild.nodeValue = String(value)
        }
    }
}
