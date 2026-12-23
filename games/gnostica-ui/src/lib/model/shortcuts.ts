import {
    cardName,
    cardValue,
    type HydratedGnosticaGameState,
    pieceSize,
    type PowerUse,
    sizeName,
    type Space,
    UseKind
} from '@tabletop/gnostica'
import { choiceKey, choiceLabel, destinationOf, targetOf, theCard } from './useChoices.js'
import { spaceTargetKey, pieceTargetKey } from '@tabletop/card-territory-ui'

// A use the Chariot, Strength, Death or Sun makes of two powers at once.
export function isCombined(use: PowerUse): boolean {
    switch (use.kind) {
        case UseKind.Move:
            return use.legs.length === 2
        case UseKind.GrowPyramid:
        case UseKind.GrowTerritory:
        case UseKind.AttackPyramid:
        case UseKind.AttackTerritory:
            return use.minionIds.length === 2
        case UseKind.CreatePyramid:
            return use.grown === true
        case UseKind.CreateTerritory:
            return use.cardId !== undefined && cardValue(use.cardId) === 2
        default:
            return false
    }
}

// The first power of a combined use, chosen on its own as the player would use it: one rod's
// move, one sword's damage, one disc's growth, the cup's new pyramid or card. Where it would be
// legal alone the player simply uses it; where it would not, it waits for the second power.
export type Half = {
    key: string
    label: string
    minion: number
    target: string
    // Where a first rod leaves the pyramid, perhaps in the void or on a full space.
    destination?: Space
    // The card the cup lays from the hand.
    card?: number
    // The combined uses that finish it, each with the minion using the second power.
    completions: { use: PowerUse; partner: number }[]
}

type Split = Omit<Half, 'completions'> & { single: string; partner: number }

function sizeWord(pieceId: number, change: number): string {
    const size = pieceSize(pieceId) + change
    return size >= 1 && size <= 3 ? sizeName(size) : 'nothing'
}

// Every way a combined use divides into a first power and a second, with the key the first
// power would have as a use of its own.
function splits(state: HydratedGnosticaGameState, use: PowerUse): Split[] {
    switch (use.kind) {
        case UseKind.Move: {
            const [first, second] = use.legs
            if (!first || !second) return []
            const half: PowerUse = {
                ...use,
                legs: [{ minionId: first.minionId, distance: first.distance }]
            }
            const destination = destinationOf(state, half)
            return [
                {
                    key: `half:${choiceKey(half)}`,
                    single: choiceKey(half),
                    label: `Move ${first.distance} with the first rod`,
                    minion: first.minionId,
                    partner: second.minionId,
                    target: pieceTargetKey(use.pieceId),
                    ...(destination ? { destination } : {})
                }
            ]
        }
        case UseKind.GrowPyramid: {
            const [first, second] = use.minionIds
            if (first === undefined || second === undefined) return []
            const half: PowerUse = {
                kind: UseKind.GrowPyramid,
                minionIds: [first],
                pieceId: use.pieceId
            }
            return [
                {
                    key: `half:${choiceKey(half)}`,
                    single: choiceKey(half),
                    label: `Grow to ${sizeWord(use.pieceId, 1)}`,
                    minion: first,
                    partner: second,
                    target: pieceTargetKey(use.pieceId)
                }
            ]
        }
        case UseKind.AttackPyramid: {
            const [first, second] = use.minionIds
            if (first === undefined || second === undefined) return []
            const reach = state.minionPips(first)
            const result: Split[] = []
            for (let damage = 1; damage < use.damage && damage <= reach; damage++) {
                const half: PowerUse = {
                    kind: UseKind.AttackPyramid,
                    minionIds: [first],
                    pieceId: use.pieceId,
                    damage
                }
                if (use.damage - damage > state.minionPips(second)) continue
                result.push({
                    key: `half:${choiceKey(half)}`,
                    single: choiceKey(half),
                    label: `Shrink to ${sizeWord(use.pieceId, -damage)}`,
                    minion: first,
                    partner: second,
                    target: pieceTargetKey(use.pieceId)
                })
            }
            return result
        }
        case UseKind.GrowTerritory: {
            const [first, second] = use.minionIds
            if (first === undefined || second === undefined) return []
            const territory = state.board.territoryAt(use)
            if (!territory) return []
            return [
                {
                    key: `half:grow-territory:${first}:${use.x},${use.y}`,
                    single: '',
                    label: `Grow by one (worth ${cardValue(territory.cardId) + 1})`,
                    minion: first,
                    partner: second,
                    target: spaceTargetKey(use)
                }
            ]
        }
        case UseKind.AttackTerritory: {
            const [first, second] = use.minionIds
            if (first === undefined || second === undefined) return []
            const territory = state.board.territoryAt(use)
            if (!territory) return []
            const result: Split[] = []
            for (
                let damage = 1;
                damage < use.damage && damage <= state.minionPips(first);
                damage++
            ) {
                if (use.damage - damage > state.minionPips(second)) continue
                const left = cardValue(territory.cardId) - damage
                // A first sword that destroys the territory is a use of its own, and one that
                // does more damage than that takes does no more.
                if (left < 0) continue
                const destroy: PowerUse = {
                    kind: UseKind.AttackTerritory,
                    minionIds: [first],
                    x: use.x,
                    y: use.y,
                    damage
                }
                result.push({
                    key: `half:attack-territory:${first}:${use.x},${use.y}:${damage}`,
                    single: left === 0 ? choiceKey(destroy) : '',
                    label:
                        left > 0
                            ? `Shrink by ${damage} (worth ${left})`
                            : `Destroy ${theCard(territory.cardId)}`,
                    minion: first,
                    partner: second,
                    target: spaceTargetKey(use)
                })
            }
            return result
        }
        case UseKind.CreatePyramid: {
            const half: PowerUse = {
                kind: UseKind.CreatePyramid,
                minionId: use.minionId,
                x: use.x,
                y: use.y,
                ...(use.copyOf === undefined ? {} : { copyOf: use.copyOf })
            }
            return [
                {
                    key: `half:${choiceKey(half)}`,
                    single: choiceKey(half),
                    label: choiceLabel(state, half),
                    minion: use.minionId,
                    partner: use.minionId,
                    target: targetOf(state, use)
                }
            ]
        }
        case UseKind.CreateTerritory: {
            if (use.cardId === undefined) return []
            return [
                {
                    key: `half:${choiceKey(use)}`,
                    single: '',
                    label: `Lay ${cardName(use.cardId)}`,
                    card: use.cardId,
                    minion: use.minionId,
                    partner: use.minionId,
                    target: targetOf(state, use)
                }
            ]
        }
        default:
            return []
    }
}

// The first powers of combined uses that are not legal on their own, each with the combined
// uses that finish it. A first power legal on its own is left out: the player uses it as it
// is, then the second power as any other.
export function shortcutHalves(
    state: HydratedGnosticaGameState,
    uses: readonly PowerUse[],
    singles: ReadonlySet<string>
): Half[] {
    const halves = new Map<string, Half>()
    for (const use of uses) {
        if (!isCombined(use)) continue
        for (const split of splits(state, use)) {
            if (split.single !== '' && singles.has(split.single)) continue
            const { single: _single, partner, ...half } = split
            const known = halves.get(half.key) ?? { ...half, completions: [] }
            known.completions.push({ use, partner })
            halves.set(half.key, known)
        }
    }
    return [...halves.values()]
}
