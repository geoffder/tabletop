import { assertExists } from '@tabletop/common'
import {
    ActionCard,
    type Card,
    CunningCard,
    type Effect,
    Faction,
    type FactionTransfer,
    factionOf,
    type FollowerId,
    type HydratedKingIsDeadGameState,
    type Move,
    type Place,
    type PlayCard,
    type Region,
    REGIONS,
    SUPPLY
} from '@tabletop/king-is-dead'

// One press on the way to carrying out a card.
export type Choice =
    // Where followers go.
    | { kind: 'region'; region: Region }
    // Who leaves a region.
    | { kind: 'follower'; region: Region; faction: Faction }
    // Who comes from the supply.
    | { kind: 'supply'; faction: Faction }
    // A region's place in the order of the struggles.
    | { kind: 'place'; region: Region }

// A choice made, with the very follower pressed.
export type Pick = Choice & { followerId?: FollowerId }

type Negotiation = NonNullable<PlayCard['negotiation']>

// One way of carrying out a card, and the presses that lead to it: group after group, those of a
// group in any order.
export type Play = {
    steps: readonly (readonly Choice[])[]
    transfers: Effect
    negotiation?: Negotiation
}

export function choiceKey(choice: Choice): string {
    switch (choice.kind) {
        case 'follower':
            return `follower:${choice.region}:${choice.faction}`
        case 'supply':
            return `supply:${choice.faction}`
        default:
            return `${choice.kind}:${choice.region}`
    }
}

const into = (place: Place): Choice[] =>
    place === SUPPLY ? [] : [{ kind: 'region', region: place }]

const outOf = ({ faction, from }: FactionTransfer): Choice[] =>
    from === SUPPLY ? [{ kind: 'supply', faction }] : [{ kind: 'follower', region: from, faction }]

// The regions an effect touches are settled by its first transfer, whichever way that goes.
function regionOf(effect: Effect): Choice[] {
    const [first] = effect
    assertExists(first, 'An effect moves somebody')
    return first.to === SUPPLY ? into(first.from) : into(first.to)
}

function stepsFor(card: Card, effect: Effect, aided: number): Choice[][] {
    const arriving = effect.filter(({ from }) => from === SUPPLY)
    const leaving = effect.filter(({ to }) => to === SUPPLY)
    switch (card) {
        case ActionCard.Assemble:
            return effect.map(({ to }) => into(to))
        case ActionCard.Manoeuvre:
        case ActionCard.Outmanoeuvre:
        case CunningCard.Influence:
        case CunningCard.Dispute:
        case CunningCard.Edict:
            return [effect.flatMap(outOf)]
        case CunningCard.March: {
            const [first] = effect
            assertExists(first, 'A march moves somebody')
            return [effect.flatMap(outOf), into(first.to)]
        }
        case CunningCard.Ambush:
            return [regionOf(effect), leaving.flatMap(outOf)]
        case CunningCard.Aid: {
            const [first] = effect
            assertExists(first, 'Aid brings somebody')
            return aided > 1 ? [outOf(first), regionOf(effect)] : [regionOf(effect)]
        }
        case CunningCard.Resist:
        case CunningCard.Quell:
        case CunningCard.Muster:
            return [regionOf(effect), arriving.flatMap(outOf)]
        case CunningCard.Suppress: {
            // An English follower goes without asking; the other one is chosen.
            const english = leaving.findIndex(({ faction }) => faction === Faction.English)
            const chosen = leaving.filter((_, index) => index !== english)
            return [regionOf(effect), chosen.flatMap(outOf), arriving.flatMap(outOf)]
        }
        default:
            return [regionOf(effect)]
    }
}

// Every way a player may carry out a card; none when it can do nothing.
export function playsFor(state: HydratedKingIsDeadGameState, playerId: string, card: Card): Play[] {
    if (card === ActionCard.Negotiate) return negotiations(state.negotiableRegions())
    const effects = state.effectsFor(playerId, card)
    const aided = new Set(effects.map(([first]) => first?.faction)).size
    return effects.map((effect) => ({
        steps: stepsFor(card, effect, aided).filter((group) => group.length > 0),
        transfers: effect
    }))
}

function negotiations(open: readonly Region[]): Play[] {
    const place = (region: Region): Choice => ({ kind: 'place', region })
    return open.flatMap((one, index) =>
        open.slice(index + 1).flatMap((other) =>
            [one, other].map((fixed) => ({
                steps: [[place(one), place(other)], [place(fixed)]],
                transfers: [],
                negotiation: { one, other, fixed }
            }))
        )
    )
}

// What is still to choose for a play after some picks, or nothing if they do not lead to it.
function remaining(play: Play, picks: readonly Pick[]): readonly Choice[] | undefined {
    const waiting = [...picks]
    for (const group of play.steps) {
        const left = [...group]
        while (waiting.length > 0 && left.length > 0) {
            const [pick] = waiting
            assertExists(pick, 'A pick is waiting')
            const index = left.findIndex((choice) => choiceKey(choice) === choiceKey(pick))
            if (index < 0) return undefined
            left.splice(index, 1)
            waiting.shift()
        }
        if (left.length > 0) return left
    }
    return waiting.length === 0 ? [] : undefined
}

export type Prospect = {
    // The plays the picks made can still lead to.
    plays: readonly Play[]
    // What may be picked next.
    next: readonly Choice[]
}

export function prospectOf(plays: readonly Play[], picks: readonly Pick[]): Prospect {
    const next = new Map<string, Choice>()
    const open = plays.filter((play) => {
        const left = remaining(play, picks)
        for (const choice of left ?? []) next.set(choiceKey(choice), choice)
        return left !== undefined
    })
    return { plays: open, next: [...next.values()] }
}

// What the picks settle already: the transfers every play they can lead to has in common.
export function settledTransfers({ plays }: Prospect): FactionTransfer[] {
    const [first, ...others] = plays
    if (first === undefined) return []
    return first.transfers.filter((transfer, index) => {
        const same = (other: FactionTransfer) =>
            other.faction === transfer.faction &&
            other.from === transfer.from &&
            other.to === transfer.to
        const nth = first.transfers.slice(0, index + 1).filter(same).length
        return others.every((play) => play.transfers.filter(same).length >= nth)
    })
}

// Real followers for some transfers: those pressed where they were pressed, and for the rest the
// last of their faction in a region or the first in the supply that has not just come there.
export function followersFor(
    state: HydratedKingIsDeadGameState,
    transfers: readonly FactionTransfer[],
    picks: readonly Pick[]
): Move[] {
    const where = new Map<FollowerId, Place>([
        ...REGIONS.flatMap((region) =>
            state.followers[region].toReversed().map((id): [FollowerId, Place] => [id, region])
        ),
        ...state.supply().map((id): [FollowerId, Place] => [id, SUPPLY])
    ])
    const pressed = picks.flatMap(({ followerId }) => followerId ?? [])
    const moved = new Set<FollowerId>()
    return transfers.map(({ faction, from, to }) => {
        const there = [...where]
            .filter(([id, place]) => place === from && factionOf(id) === faction)
            .map(([id]) => id)
        const wanted = from === SUPPLY ? [] : there.filter((id) => pressed.includes(id))
        const followerId =
            wanted.find((id) => !moved.has(id)) ??
            wanted[0] ??
            there.find((id) => !moved.has(id)) ??
            there[0]
        assertExists(followerId, `A ${faction} follower is there to go`)
        where.set(followerId, to)
        moved.add(followerId)
        return { followerId, to }
    })
}
