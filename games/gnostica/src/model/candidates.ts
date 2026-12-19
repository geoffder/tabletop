import { isSpace, type Space, SpaceKind, stepFrom, targetSpaceOf } from './board.js'
import { cardValue, isMajor, Major, majorOf } from './cards.js'
import type { HydratedGnosticaGameState } from './gameState.js'
import { allowsSuit, PowerKind } from './powers.js'
import { DIRECTIONS, Facing, FACINGS, pieceFaction, pieceSize } from './pyramids.js'
import { isLegalUse, type PowerUse, UseKind } from './uses.js'

const MAX_DISTANCE = 3

// Every space a pyramid or territory could be sent to: the board and one ring of wasteland.
export function spacesInPlay(state: HydratedGnosticaGameState): Space[] {
    const seen = new Map<string, Space>()
    const add = (space: Space) => {
        if (isSpace(space)) seen.set(`${space.x},${space.y}`, space)
    }
    for (const territory of state.board.territories) {
        add(territory)
        for (const direction of DIRECTIONS) add(stepFrom(territory, direction))
    }
    for (const pyramid of state.board.pyramids) add(pyramid)
    return [...seen.values()]
}

function targetsOf(state: HydratedGnosticaGameState, minionId: number): number[] {
    const minion = state.board.requirePyramid(minionId)
    const space = targetSpaceOf(minion)
    const others = state.board.pyramidsAt(space).map((pyramid) => pyramid.id)
    return [minionId, ...others.filter((id) => id !== minionId)]
}

// The uses the current power allows, with any optional new orientation left out: a pyramid
// of the player's own colour that a use moves, grows or shrinks may also be turned.
export function* candidateUses(state: HydratedGnosticaGameState): Generator<PowerUse> {
    const current = state.currentStep()
    if (current === undefined) return
    const { step } = current
    const minions = state.minionIds()
    const next = state.combinedStep()
    const hand = state.turnFaction().hand ?? []
    const cardsFor = (value: number, fromDiscard: boolean) => [
        ...hand.filter((cardId) => cardValue(cardId) === value).map((cardId) => ({ cardId })),
        ...(fromDiscard
            ? state.discard
                  .filter((cardId) => cardValue(cardId) === value)
                  .map((cardId) => ({ cardId, fromDiscard: true as const }))
            : [])
    ]

    for (const minionId of minions) {
        const minion = state.board.requirePyramid(minionId)
        const space = targetSpaceOf(minion)
        const targets = targetsOf(state, minionId)
        const territory = state.board.territoryAt(space)

        if (allowsSuit(step, PowerKind.Cup)) {
            const grownToo = next !== undefined && allowsSuit(next, PowerKind.Disc)
            for (const grown of grownToo ? [false, true] : [false]) {
                for (const facing of FACINGS) {
                    yield { kind: UseKind.CreatePyramid, minionId, ...space, facing, grown }
                }
                for (const copied of state.board.pyramidsAt(space)) {
                    yield {
                        kind: UseKind.CreatePyramid,
                        minionId,
                        ...space,
                        copyOf: copied.id,
                        grown
                    }
                }
            }
            for (const cardId of hand) {
                yield { kind: UseKind.CreateTerritory, minionId, ...space, cardId }
            }
            if (step.fortune) {
                yield { kind: UseKind.CreateTerritory, minionId, ...space, fromDrawPile: true }
            }
        }

        if (allowsSuit(step, PowerKind.Rod) && minion.facing !== Facing.Up) {
            const chariot = next !== undefined && allowsSuit(next, PowerKind.Rod)
            for (const pieceId of targets) {
                for (let distance = 1; distance <= MAX_DISTANCE; distance++) {
                    const leg = { minionId, distance }
                    yield { kind: UseKind.Move, pieceId, legs: [leg] }
                    if (!chariot) continue
                    // A pyramid moving itself with the second rod may turn where the first
                    // leaves it, and goes on the way it then points.
                    const turns = FACINGS.filter(
                        (facing) =>
                            facing !== Facing.Up && facing !== state.board.pyramid(pieceId)?.facing
                    )
                    for (const second of minions) {
                        for (let more = 1; more <= MAX_DISTANCE; more++) {
                            const then = { minionId: second, distance: more }
                            yield { kind: UseKind.Move, pieceId, legs: [leg, then] }
                            if (second !== pieceId) continue
                            for (const facing of turns) {
                                yield {
                                    kind: UseKind.Move,
                                    pieceId,
                                    legs: [{ ...leg, facing }, then]
                                }
                            }
                        }
                    }
                }
            }
            for (let distance = 1; distance <= MAX_DISTANCE; distance++) {
                yield { kind: UseKind.PushTerritory, minionId, distance }
            }
        }

        const pairs: number[][] = [[minionId]]
        const twice = (power: PowerKind.Disc | PowerKind.Sword) =>
            next !== undefined && allowsSuit(next, power)

        if (allowsSuit(step, PowerKind.Disc)) {
            const groups = twice(PowerKind.Disc)
                ? [...pairs, ...minions.map((other) => [minionId, other])]
                : pairs
            for (const minionIds of groups) {
                for (const pieceId of targets)
                    yield { kind: UseKind.GrowPyramid, minionIds, pieceId }
                if (territory && !isMajor(territory.cardId)) {
                    const value = cardValue(territory.cardId) + minionIds.length
                    for (const card of cardsFor(value, step.fromDiscard === true)) {
                        yield { kind: UseKind.GrowTerritory, minionIds, ...space, ...card }
                    }
                }
            }
        }

        if (allowsSuit(step, PowerKind.Sword)) {
            const groups = twice(PowerKind.Sword)
                ? [...pairs, ...minions.map((other) => [minionId, other])]
                : pairs
            for (const minionIds of groups) {
                for (let damage = minionIds.length; damage <= 6; damage++) {
                    for (const pieceId of targets) {
                        yield { kind: UseKind.AttackPyramid, minionIds, pieceId, damage }
                    }
                    if (territory) {
                        const value = cardValue(territory.cardId) - damage
                        if (value <= 0) {
                            yield { kind: UseKind.AttackTerritory, minionIds, ...space, damage }
                        } else {
                            for (const card of cardsFor(value, step.fromDiscard === true)) {
                                yield {
                                    kind: UseKind.AttackTerritory,
                                    minionIds,
                                    ...space,
                                    damage,
                                    ...card
                                }
                            }
                        }
                    }
                }
            }
        }

        if (step.kind === PowerKind.OrientMinion || step.kind === PowerKind.OrientTarget) {
            const pieces = step.kind === PowerKind.OrientMinion ? [minionId] : targets
            for (const pieceId of pieces) {
                for (const facing of FACINGS) {
                    yield { kind: UseKind.Orient, minionId, pieceId, facing }
                }
            }
        }

        if (step.kind === PowerKind.Replace) {
            for (const pieceId of targets) {
                for (const facing of FACINGS)
                    yield { kind: UseKind.Replace, minionId, pieceId, facing }
            }
        }

        if (step.kind === PowerKind.Relocate) {
            for (const to of spacesInPlay(state)) {
                for (const pieceId of targets) {
                    yield { kind: UseKind.RelocatePyramid, minionId, pieceId, ...to }
                }
                yield { kind: UseKind.RelocateTerritory, minionId, ...to }
            }
        }

        if (step.kind === PowerKind.Trade) {
            for (const pieceId of targets) yield { kind: UseKind.Trade, minionId, pieceId }
        }

        if (step.kind === PowerKind.Recall) {
            for (const cardId of state.discard)
                yield { kind: UseKind.Recall, minionId, cardIds: [cardId] }
            const most = Math.min(state.minionPips(minionId), state.turnFaction().room())
            if (most > 1)
                yield { kind: UseKind.Recall, minionId, cardIds: state.discard.slice(-most) }
        }
    }

    if (step.kind === PowerKind.Copy) {
        for (const territory of state.board.territories) {
            const major = majorOf(territory.cardId)
            if (major !== undefined && major !== Major.World) {
                yield { kind: UseKind.Copy, x: territory.x, y: territory.y }
            }
        }
    }
}

export function legalUses(state: HydratedGnosticaGameState): PowerUse[] {
    const legal: PowerUse[] = []
    for (const use of candidateUses(state)) if (isLegalUse(state, use)) legal.push(use)
    return legal
}

// Whether the use may also turn the pyramid it acts on: one of the player's own that stays.
export function mayTurn(state: HydratedGnosticaGameState, use: PowerUse): boolean {
    const own = (pieceId: number) => pieceFaction(pieceId) === state.currentTurn().factionId
    switch (use.kind) {
        case UseKind.Move:
        case UseKind.GrowPyramid:
        case UseKind.RelocatePyramid:
            return own(use.pieceId)
        case UseKind.AttackPyramid:
            return own(use.pieceId) && use.damage < pieceSize(use.pieceId)
        default:
            return false
    }
}

export function wastelandSpaces(state: HydratedGnosticaGameState): Space[] {
    return spacesInPlay(state).filter((space) => state.board.kindOf(space) === SpaceKind.Wasteland)
}
