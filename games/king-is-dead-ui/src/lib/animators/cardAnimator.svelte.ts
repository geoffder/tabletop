import { tick } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import { prefersReducedMotion } from 'svelte/motion'
import { gsap } from 'gsap'
import type { AnimationContext, TransitionStep } from '@tabletop/frontend-components'
import { type Card, type HydratedKingIsDeadGameState, isPlayCard } from '@tabletop/king-is-dead'
import { latestPlay } from '$lib/history/historyEntries.js'
import type { HeldCard, KingIsDeadGameSession } from '$lib/model/session.svelte.js'

type Step = TransitionStep<HydratedKingIsDeadGameState, AnimationContext>
type Spot = { x: number; y: number; width: number }

const PLAY = { time: 0.42, rise: 26 }

export function heldKey({ card, copy }: HeldCard): string {
    return `${card}-${copy}`
}

// The card just played, lying beside the prompt: it comes out of the hand that played it, or down
// from above when that hand is not on the table.
export class CardAnimator {
    played: Card | undefined = $derived.by(() => latestPlay(this.session.actions)?.card)
    // Left the hand, though the state shown still has it there.
    gone: string | undefined = $derived.by(() => {
        void this.session.gameState
        return undefined
    })

    private place: HTMLElement | undefined
    // Lays the card on its way down at once.
    private land: (() => void) | undefined
    private readonly held = new Map<string, HTMLElement>()
    private readonly listener = (step: Step) => this.present(step)

    constructor(private readonly session: KingIsDeadGameSession) {}

    readonly attach: Attachment = () => {
        const interrupter = { abandon: () => this.land?.() }
        this.session.addGameStateChangeListener(this.listener)
        this.session.interrupters.add(interrupter)
        return () => {
            this.session.removeGameStateChangeListener(this.listener)
            this.session.interrupters.delete(interrupter)
            this.land?.()
        }
    }

    readonly placeAt: Attachment<HTMLElement> = (node) => {
        this.place = node
        return () => {
            if (this.place === node) this.place = undefined
        }
    }

    cardAt(key: string): Attachment<HTMLElement> {
        return (node) => {
            this.held.set(key, node)
            return () => {
                if (this.held.get(key) === node) this.held.delete(key)
            }
        }
    }

    private async present({ kind, action, animationContext }: Step) {
        if (
            !isPlayCard(action) ||
            kind === 'reconciliation' ||
            kind === 'edit' ||
            prefersReducedMotion.current
        ) {
            return
        }
        const mine = action.playerId === this.session.myPlayer?.id
        const held = mine
            ? this.session.hand?.findLast(({ card }) => card === action.card)
            : undefined
        const key = held && heldKey(held)
        const from = key === undefined ? undefined : spotOf(this.held.get(key))
        this.played = action.card
        this.gone = key
        await tick()
        const { place } = this
        const to = spotOf(place)
        if (place === undefined || to === undefined || to.width === 0) return
        const start = from ?? { ...to, y: to.y - to.width }
        const way = {
            at: 0,
            get t() {
                return this.at
            },
            set t(t: number) {
                this.at = t
                const left = 1 - t
                const rise = Math.sin(Math.PI * t) * PLAY.rise
                const scale = 1 + (start.width / to.width - 1) * left
                place.style.transform =
                    t === 1
                        ? ''
                        : `translate(${(start.x - to.x) * left}px, ${(start.y - to.y) * left - rise}px) scale(${scale})`
                place.style.opacity = from || t === 1 ? '' : String(Math.min(1, t * 3))
            }
        }
        way.t = 0
        const flight = gsap.timeline()
        flight.to(way, { t: 1, duration: PLAY.time, ease: 'power2.inOut' }, 0)
        this.land = () => {
            flight.kill()
            way.t = 1
            this.land = undefined
        }
        animationContext.actionTimeline.add(flight, 0)
        animationContext.afterAnimations(() => this.land?.())
    }
}

function spotOf(node: HTMLElement | undefined): Spot | undefined {
    if (node === undefined) return undefined
    const { left, top, width, height } = node.getBoundingClientRect()
    return { x: left + width / 2, y: top + height / 2, width }
}
