import type { GameAction } from '@tabletop/common'
import { sizeName } from '@tabletop/card-territory'
import { bidsShownWords } from '@tabletop/card-territory-ui'
import {
    cardName,
    isAttack,
    isBid,
    isBuild,
    isDiscard,
    isDrawCard,
    isDrawMore,
    isFly,
    isGrow,
    isHatch,
    isMove,
    isPlaceStarter,
    isRevealBids,
    isSpawn,
    STOCK
} from '@tabletop/zark-city'

// What an action outside any turn did, read from its input and metadata: the bids. `nameOf`
// names a colour's player.
export function describeAction(
    action: GameAction,
    nameOf: (factionId: number) => string
): string | undefined {
    if (isRevealBids(action)) {
        return action.metadata && bidsShownWords(action.metadata, nameOf)
    }
    // Sealed until all are in, and told together then.
    if (isBid(action)) return undefined
    if (!('factionId' in action) || typeof action.factionId !== 'number') return undefined
    const step = describeStep(action)
    return step === undefined ? undefined : `${nameOf(action.factionId)} ${step}`
}

// One line of a turn, after the name of the colour taking it; undefined for one history skips.
export function describeStep(action: GameAction): string | undefined {
    if (isPlaceStarter(action)) {
        const cardId = action.metadata?.cardId
        return `laid ${cardId === undefined ? 'a starting card' : cardName(cardId)}`
    }
    if (isDrawCard(action)) return 'drew a card'
    if (isDrawMore(action)) return `drew ${action.metadata?.drawnCount ?? 3} more`
    if (isGrow(action)) {
        const to = action.metadata?.to
        return `grew a pyramid${to === undefined ? '' : ` to ${sizeName(STOCK.sizeOf(to))}`}`
    }
    if (isSpawn(action)) return 'spawned a small pyramid'
    if (isBuild(action)) return `built ${cardName(action.cardId)}`
    if (isHatch(action)) return `hatched ${cardName(action.cardId)}`
    if (isMove(action)) return 'moved a pyramid'
    if (isFly(action)) return `flew a card with ${cardName(action.aceId)}`
    if (isAttack(action)) {
        const verb = action.convertTo === undefined ? 'demolished' : 'converted'
        const size = sizeName(STOCK.sizeOf(action.pieceId))
        const change = action.metadata?.drawnCount ?? 0
        return `${verb} a ${size} with ${action.cardIds.map(cardName).join(', ')}${change > 0 ? `, drawing ${change} in change` : ''}`
    }
    if (isDiscard(action)) {
        const count = action.cardIds.length
        return `discarded ${count} card${count === 1 ? '' : 's'} down to six`
    }
    return undefined
}

// What a player's action did, for the Undo and Redo lists, which name every kind, a bid still
// sealed among them.
export function describeMove(action: GameAction): string {
    if (isBid(action)) return `bid ${cardName(action.cardId)}`
    return describeStep(action) ?? 'took an action'
}
