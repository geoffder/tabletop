import { type Space, targetSpaceOf } from '@tabletop/card-territory'
import {
    cardName,
    type HydratedZarcanaGameState,
    Power,
    type PowerUse,
    recallable,
    UseKind,
    usedPower
} from '@tabletop/zarcana'
import { cardInSentence, pieceName, sizeWord } from './names.js'

// A use of the power being used, as the player picks it: the pyramid using it, what it acts on
// on the board (a pyramid or a space; none for a draw or a trade), and how it reads in the list
// of what can be done there.
export type UseChoice = {
    key: string
    use: PowerUse
    minionId?: number
    target?: string
    label: string
}

export function pieceKey(pieceId: number): string {
    return `p${pieceId}`
}

export function spaceKey(space: Space): string {
    return `s${space.x},${space.y}`
}

export function useChoice(
    state: HydratedZarcanaGameState,
    use: PowerUse,
    nameOf: (factionId: number) => string
): UseChoice {
    const key = JSON.stringify(use)
    if (use.kind === UseKind.Copy) {
        const cardId = state.board.faceUpCard(use)
        const name = cardId === undefined ? 'a major' : cardName(cardId)
        return { key, use, target: spaceKey(use), label: `Copy ${name}` }
    }
    const minion = state.board.requirePyramid(use.minionId)
    const base = { key, use, minionId: use.minionId }
    const target = targetSpaceOf(minion)
    switch (use.kind) {
        case UseKind.Grow:
            return {
                ...base,
                target: pieceKey(use.pieceId),
                label: `Grow the ${pieceName(use.pieceId)}`
            }
        case UseKind.Clone:
            return {
                ...base,
                target: spaceKey(target),
                label: `Clone a ${sizeWord(use.size)} pyramid`
            }
        case UseKind.Move: {
            const moving = usedPower(state.requireFrame().power, UseKind.Move)
            const verb = moving === Power.Gateway ? 'Teleport here' : 'Move here'
            return { ...base, target: spaceKey(use), label: verb }
        }
        case UseKind.Build: {
            const label =
                use.cardId === undefined
                    ? 'Build from the draw pile'
                    : `Build ${cardInSentence(use.cardId)} from your hand`
            return { ...base, target: spaceKey(target), label }
        }
        case UseKind.Attack: {
            const label = use.combined
                ? `Destroy the ${pieceName(use.pieceId)} with both attacks`
                : use.demand
                  ? `Attack and demand ${use.demand} card${use.demand > 1 ? 's' : ''}`
                  : `Attack the ${pieceName(use.pieceId)}`
            return { ...base, target: pieceKey(use.pieceId), label }
        }
        case UseKind.AttackCard:
            return {
                ...base,
                target: spaceKey(target),
                label: use.regardless
                    ? 'Destroy the card, whoever stands on it'
                    : 'Destroy the card'
            }
        case UseKind.Convert:
            return {
                ...base,
                target: pieceKey(use.pieceId),
                label: `Convert to your ${sizeWord(use.size)} pyramid`
            }
        case UseKind.DestroySpace:
            return { ...base, target: spaceKey(minion), label: 'Destroy this whole space' }
        case UseKind.PlaceInWasteland:
            return {
                ...base,
                target: spaceKey(use),
                label: `Place a ${sizeWord(use.size)} pyramid`
            }
        case UseKind.ReorientAround: {
            const [change] = use.facings
            return {
                ...base,
                target: change ? pieceKey(change.pieceId) : undefined,
                label: change ? `Point it ${change.facing}` : 'Turn pyramids'
            }
        }
        case UseKind.Trade:
            return { ...base, label: `Trade hands with ${nameOf(use.factionId)}` }
        case UseKind.Draw:
            return { ...base, label: `Draw ${use.count} card${use.count === 1 ? '' : 's'}` }
        case UseKind.Recall: {
            const cards = recallable(state).slice(0, use.count).map(cardInSentence).join(', ')
            return { ...base, label: `Take back ${cards}` }
        }
        case UseKind.Transport:
            return { ...base, target: spaceKey(use), label: 'Move the card here' }
    }
}
