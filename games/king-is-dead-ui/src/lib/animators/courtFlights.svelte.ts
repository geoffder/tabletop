import type { Attachment } from 'svelte/attachments'
import type { gsap } from 'gsap'
import { visualClientRect } from '@tabletop/frontend-components'
import {
    type Faction,
    factionOf,
    type FollowerId,
    type HydratedKingIsDeadGameState
} from '@tabletop/king-is-dead'
import type { KingIsDeadGameSession } from '$lib/model/session.svelte.js'

const SUMMON = { time: 0.62, rise: 46, swell: 0.35 }
const QUICK = 0.17
// The width a flying shield is drawn at before it is scaled.
export const FLIER_WIDTH = 40

type Step = { from: HydratedKingIsDeadGameState; to: HydratedKingIsDeadGameState; full: boolean }
type Spot = { x: number; y: number; size: number }

// A shield on its way between the map and a court: one is drawn over the whole table for each.
export type Flight = { key: number; faction: Faction }

// Followers leave the map for a player's court, and Undo sends them back. The courts are shown on
// the players' cards, outside the map, so a shield flies there over the whole table.
export class CourtFlights {
    flights: readonly Flight[] = $derived.by(() => {
        void this.session.gameState
        return []
    })

    private root: HTMLElement | undefined
    private readonly courts = new Map<string, Set<HTMLElement>>()
    private readonly fliers = new Map<number, HTMLElement>()

    constructor(private readonly session: KingIsDeadGameSession) {}

    readonly attach: Attachment<HTMLElement> = (node) => {
        this.root = node
        return () => {
            this.root = undefined
        }
    }

    // A faction's seal at a player's court. The full card and the small one are both on the page on
    // a phone.
    courtAt(playerId: string, faction: Faction): Attachment<HTMLElement> {
        return (node) => {
            const key = `${playerId}-${faction}`
            const nodes = this.courts.get(key) ?? new Set()
            this.courts.set(key, nodes.add(node))
            return () => nodes.delete(node)
        }
    }

    flierAt(key: number): Attachment<HTMLElement> {
        return (node) => {
            this.fliers.set(key, node)
            return () => this.fliers.delete(key)
        }
    }

    readonly summon = (
        timeline: gsap.core.Timeline,
        id: FollowerId,
        node: SVGElement,
        { to, full }: Step
    ) => {
        const playerId = courtOf(to, id)
        const start = this.spotOf(node)
        const end = playerId === undefined ? undefined : this.courtSpot(playerId, factionOf(id))
        node.style.opacity = '0'
        timeline.set(node, { opacity: 0 }, 0)
        if (start) this.fly(timeline, id, start, end ?? { ...start, y: start.y - 70 }, full)
    }

    readonly dismiss = (
        timeline: gsap.core.Timeline,
        id: FollowerId,
        node: SVGElement,
        { from, full }: Step
    ) => {
        const playerId = courtOf(from, id)
        const end = this.spotOf(node)
        const start = playerId === undefined ? undefined : this.courtSpot(playerId, factionOf(id))
        const time = full ? SUMMON.time : QUICK
        node.style.opacity = '0'
        timeline.set(node, { opacity: 1 }, time)
        if (end) this.fly(timeline, id, start ?? { ...end, y: end.y - 70 }, end, full)
    }

    private fly(timeline: gsap.core.Timeline, id: FollowerId, from: Spot, to: Spot, full: boolean) {
        this.flights = [...this.flights, { key: id, faction: factionOf(id) }]
        const time = full ? SUMMON.time : QUICK
        const way = { t: 0 }
        const pose = () => {
            const flier = this.fliers.get(id)
            if (flier === undefined) return
            const arc = Math.sin(Math.PI * way.t)
            const mix = (a: number, b: number) => a + (b - a) * way.t
            const size = mix(from.size, to.size) * (1 + (full ? SUMMON.swell * arc : 0))
            const y = mix(from.y, to.y) - (full ? SUMMON.rise * arc : 0)
            flier.style.transform = `translate(${mix(from.x, to.x)}px, ${y}px) scale(${size / FLIER_WIDTH})`
            flier.style.visibility = way.t >= 1 ? 'hidden' : 'visible'
        }
        const flown = {
            get t() {
                return way.t
            },
            set t(t: number) {
                way.t = t
                pose()
            }
        }
        timeline.to(flown, { t: 1, duration: time, ease: 'power2.inOut' }, 0)
        timeline.call(
            () => (this.flights = this.flights.filter(({ key }) => key !== id)),
            undefined,
            time
        )
    }

    // The court on screen, or nothing when neither card is.
    private courtSpot(playerId: string, faction: Faction): Spot | undefined {
        const nodes = [...(this.courts.get(`${playerId}-${faction}`) ?? [])]
        const shown = nodes.find((node) => {
            const { left, right, top, bottom, width } = node.getBoundingClientRect()
            return (
                width > 0 &&
                left >= 0 &&
                top >= 0 &&
                right <= window.innerWidth &&
                bottom <= window.innerHeight
            )
        })
        return shown && this.spotOf(shown)
    }

    // A shield's middle from the corner of the table, and its width in pixels.
    private spotOf(node: Element): Spot | undefined {
        if (this.root === undefined) return undefined
        const { left, top } = this.root.getBoundingClientRect()
        const box = visualClientRect(node)
        return {
            x: box.left + box.width / 2 - left,
            y: box.top + box.height / 2 - top,
            size: box.width
        }
    }
}

function courtOf(state: HydratedKingIsDeadGameState, id: FollowerId): string | undefined {
    return state.players.find((player) => player.court.includes(id))?.playerId
}
