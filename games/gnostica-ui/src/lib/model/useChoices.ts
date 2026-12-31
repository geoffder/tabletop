import { CHOOSE, pieceTargetKey, spaceTargetKey } from '@tabletop/card-territory-ui'
import {
    cardName,
    cardValue,
    Facing,
    type HydratedGnosticaGameState,
    pieceSize,
    PowerKind,
    type PowerUse,
    sizeName,
    type Space,
    stepFrom,
    targetSpaceOf,
    UseKind
} from '@tabletop/gnostica'
import { asPyramidColor, pyramidColor } from '$lib/board/placement.js'
import type { PyramidColor } from '@tabletop/card-territory-ui'

// A card by name after a verb: a major keeps its own capital "The", any other takes "the".
export function theCard(cardId: number): string {
    const name = cardName(cardId)
    return name.startsWith('The ') ? name : `the ${name}`
}

// The card on a territory a use acts on, by name, or plain "the territory" if none is there.
function theTerritory(state: HydratedGnosticaGameState, space: Space): string {
    const territory = state.board.territoryAt(space)
    return territory ? theCard(territory.cardId) : 'the territory'
}

export function spaceKey(space: Space): string {
    return `${space.x},${space.y}`
}

// The minion acting in a use: the first, for uses two minions share.
export function minionOf(use: PowerUse): number | undefined {
    switch (use.kind) {
        case UseKind.Move:
            return use.legs[0]?.minionId
        case UseKind.GrowPyramid:
        case UseKind.GrowTerritory:
        case UseKind.AttackPyramid:
        case UseKind.AttackTerritory:
            return use.minionIds[0]
        case UseKind.Copy:
            return undefined
        default:
            return use.minionId
    }
}

// The card a use takes, from the hand or (the Star and the Tower) the discard pile: the one a
// territory is laid as, grows into or shrinks into.
export function takenCardOf(use: PowerUse): { card: number; fromDiscard?: true } | undefined {
    switch (use.kind) {
        case UseKind.CreateTerritory:
            return use.cardId === undefined ? undefined : { card: use.cardId }
        case UseKind.GrowTerritory:
        case UseKind.AttackTerritory:
            if (use.cardId === undefined) return undefined
            return use.fromDiscard ? { card: use.cardId, fromDiscard: true } : { card: use.cardId }
        default:
            return undefined
    }
}

// What the player taps on the board to choose a use, after its minion: a pyramid or a space.
export function targetOf(state: HydratedGnosticaGameState, use: PowerUse): string {
    switch (use.kind) {
        case UseKind.CreatePyramid:
            return use.copyOf === undefined ? spaceTargetKey(use) : pieceTargetKey(use.copyOf)
        case UseKind.Move:
        case UseKind.GrowPyramid:
        case UseKind.AttackPyramid:
        case UseKind.Orient:
        case UseKind.Replace:
        case UseKind.RelocatePyramid:
        case UseKind.Trade:
            return pieceTargetKey(use.pieceId)
        case UseKind.PushTerritory:
        case UseKind.RelocateTerritory:
            return spaceTargetKey(targetSpaceOf(state.board.requirePyramid(use.minionId)))
        case UseKind.Recall:
            return 'discard'
        default:
            return spaceTargetKey(use)
    }
}

// Where a use sends something, when the player chooses it by tapping that space.
export function destinationOf(state: HydratedGnosticaGameState, use: PowerUse): Space | undefined {
    switch (use.kind) {
        case UseKind.Move: {
            const piece = state.board.requirePyramid(use.pieceId)
            let at: Space = piece
            let facing = piece.facing
            for (const leg of use.legs) {
                const mover =
                    leg.minionId === use.pieceId
                        ? { ...piece, facing }
                        : state.board.requirePyramid(leg.minionId)
                if (mover.facing === Facing.Up) return undefined
                at = stepFrom(at, mover.facing, leg.distance)
                if (leg.facing !== undefined) facing = leg.facing
            }
            return at
        }
        case UseKind.PushTerritory: {
            const pusher = state.board.requirePyramid(use.minionId)
            if (pusher.facing === Facing.Up) return undefined
            return stepFrom(targetSpaceOf(pusher), pusher.facing, use.distance)
        }
        case UseKind.RelocatePyramid:
        case UseKind.RelocateTerritory:
            return { x: use.x, y: use.y }
        default:
            return undefined
    }
}

// The use without its new orientation, as the key of the choice it is. A two-leg move keeps the
// turn where its first leg stops: a pyramid moving itself goes on the way it then points, so the
// turn decides where it ends.
export function choiceKey(use: PowerUse): string {
    if (use.kind === UseKind.Move) {
        const last = use.legs.length - 1
        return stableKey({
            ...use,
            legs: use.legs.map(({ facing, ...leg }, index) =>
                index < last && facing !== undefined ? { ...leg, facing } : leg
            )
        })
    }
    if ('facing' in use) {
        const { facing: _facing, ...rest } = use
        return stableKey(rest)
    }
    return stableKey(use)
}

// JSON with every object's keys in order and false flags left out, so two descriptions of
// one use give one key however they were built.
function stableKey(value: unknown): string {
    return JSON.stringify(value, (_key, field: unknown) => {
        if (field === null || typeof field !== 'object' || Array.isArray(field)) return field
        return Object.fromEntries(
            Object.entries(field)
                .filter(([, entry]) => entry !== false && entry !== undefined)
                .sort(([a], [b]) => a.localeCompare(b))
        )
    })
}

function sizeWord(pieceId: number, change: number): string {
    const size = pieceSize(pieceId) + change
    return size >= 1 && size <= 3 ? sizeName(size) : 'nothing'
}

// The colour of the pyramid a cup adds: a copy of the enemy targeted, or the player's own.
export function createdColor(
    state: HydratedGnosticaGameState,
    use: Extract<PowerUse, { kind: UseKind.CreatePyramid }>
): PyramidColor {
    return use.copyOf === undefined
        ? asPyramidColor(state.faction(state.currentTurn().factionId).color)
        : pyramidColor(state, use.copyOf)
}

// The size and colour of the pyramid a cup adds, as "small red".
export function createdWords(
    state: HydratedGnosticaGameState,
    use: Extract<PowerUse, { kind: UseKind.CreatePyramid }>
): string {
    return `${use.grown ? 'medium' : 'small'} ${createdColor(state, use)}`
}

// A short label for a use among others on the same target.
export function choiceLabel(state: HydratedGnosticaGameState, use: PowerUse): string {
    switch (use.kind) {
        case UseKind.CreatePyramid:
            // Named by colour: a cup on an enemy may add a copy of theirs or one of the player's.
            return use.grown
                ? `${CHOOSE.addPyramid('medium', createdColor(state, use))} (cup and disc)`
                : CHOOSE.addPyramid('small', createdColor(state, use))
        case UseKind.CreateTerritory:
            return use.fromDrawPile
                ? CHOOSE.layTopCard
                : CHOOSE.lay(use.cardId === undefined ? undefined : cardName(use.cardId))
        case UseKind.Move:
            return use.legs.length === 2
                ? 'Move with both rods'
                : CHOOSE.move(use.legs[0]?.distance ?? 0)
        case UseKind.PushTerritory: {
            const pusher = state.board.requirePyramid(use.minionId)
            const spaces = use.distance === 1 ? 'space' : 'spaces'
            return `Push ${theTerritory(state, targetSpaceOf(pusher))} ${use.distance} ${spaces}`
        }
        case UseKind.GrowPyramid:
            return CHOOSE.growTo(sizeWord(use.pieceId, use.minionIds.length))
        case UseKind.GrowTerritory:
            return `Grow into ${cardName(use.cardId)}${use.fromDiscard ? ' (discard pile)' : ''}`
        case UseKind.AttackPyramid: {
            // A minion may attack itself; said so, as it is easily tapped meaning to choose it.
            const self = use.minionIds.includes(use.pieceId)
            return use.damage >= pieceSize(use.pieceId)
                ? CHOOSE.destroy(self)
                : CHOOSE.shrinkTo(sizeWord(use.pieceId, -use.damage), self)
        }
        case UseKind.AttackTerritory: {
            const territory = state.board.territoryAt(use)
            const value = territory ? cardValue(territory.cardId) - use.damage : 0
            if (value <= 0 || use.cardId === undefined) {
                return CHOOSE.destroyTerritory(theTerritory(state, use))
            }
            return `Shrink into ${cardName(use.cardId)}${use.fromDiscard ? ' (discard pile)' : ''}`
        }
        case UseKind.Orient:
            return CHOOSE.turnIt
        case UseKind.Replace:
            return CHOOSE.replace()
        case UseKind.RelocatePyramid:
            return CHOOSE.sendPyramid
        case UseKind.RelocateTerritory: {
            const sender = state.board.requirePyramid(use.minionId)
            return CHOOSE.send(theTerritory(state, targetSpaceOf(sender)))
        }
        case UseKind.Trade:
            return CHOOSE.tradeHands()
        case UseKind.Recall:
            return CHOOSE.take(use.cardIds.map(cardName))
        case UseKind.Copy: {
            const territory = state.board.territoryAt(use)
            return CHOOSE.use(territory ? cardName(territory.cardId) : undefined)
        }
    }
}

// A sword use that destroys with more damage than it takes: it does just what the least
// damage that destroys does, so it is not offered as a choice of its own. Each sword must do
// some damage, so two swords destroy a small pyramid with two.
export function overkill(state: HydratedGnosticaGameState, use: PowerUse): boolean {
    switch (use.kind) {
        case UseKind.AttackPyramid:
            return use.damage > Math.max(pieceSize(use.pieceId), use.minionIds.length)
        case UseKind.AttackTerritory: {
            const territory = state.board.territoryAt(use)
            if (!territory || use.cardId !== undefined) return false
            return use.damage > Math.max(cardValue(territory.cardId), use.minionIds.length)
        }
        default:
            return false
    }
}

// The pyramid a use may turn as it acts, which the facing step orients.
export function turnedPiece(use: PowerUse): number | undefined {
    switch (use.kind) {
        case UseKind.Move:
        case UseKind.GrowPyramid:
        case UseKind.AttackPyramid:
        case UseKind.RelocatePyramid:
        case UseKind.Orient:
        case UseKind.Replace:
            return use.pieceId
        default:
            return undefined
    }
}

// The use with a new orientation for the pyramid it turns.
export function withFacing(use: PowerUse, facing: Facing): PowerUse {
    switch (use.kind) {
        case UseKind.Move:
            return {
                ...use,
                legs: use.legs.map((leg, index) =>
                    index === use.legs.length - 1 ? { ...leg, facing } : leg
                )
            }
        case UseKind.CreatePyramid:
        case UseKind.GrowPyramid:
        case UseKind.AttackPyramid:
        case UseKind.RelocatePyramid:
        case UseKind.Orient:
        case UseKind.Replace:
            return { ...use, facing }
        default:
            return use
    }
}

export const SUIT_KINDS = [PowerKind.Cup, PowerKind.Rod, PowerKind.Disc, PowerKind.Sword] as const
export type SuitKind = (typeof SUIT_KINDS)[number]

// The suit a use is recorded under for the Star Wheel, if any.
export function suitOf(use: PowerUse): SuitKind | undefined {
    switch (use.kind) {
        case UseKind.CreatePyramid:
        case UseKind.CreateTerritory:
            return PowerKind.Cup
        case UseKind.Move:
        case UseKind.PushTerritory:
            return PowerKind.Rod
        case UseKind.GrowPyramid:
        case UseKind.GrowTerritory:
            return PowerKind.Disc
        case UseKind.AttackPyramid:
        case UseKind.AttackTerritory:
            return PowerKind.Sword
        default:
            return undefined
    }
}

// Every minion a use names: both rods', discs' or swords' of a combined use.
export function minionsOf(use: PowerUse): number[] {
    if (use.kind === UseKind.Move) return use.legs.map((leg) => leg.minionId)
    if ('minionIds' in use) return [...use.minionIds]
    if ('minionId' in use) return [use.minionId]
    return []
}
