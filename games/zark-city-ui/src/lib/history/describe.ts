import type { GameAction } from '@tabletop/common'
import { sizeName } from '@tabletop/card-territory'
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

// What an action outside any turn did, read from its input and metadata: the cards chosen and
// shown for first place. `nameOf` names a colour's player.
export function describeAction(
    action: GameAction,
    nameOf: (factionId: number) => string
): string | undefined {
    if (isRevealBids(action)) {
        const meta = action.metadata
        if (!meta) return undefined
        const shown = meta.bids.map((bid) => `${nameOf(bid.factionId)} ${cardName(bid.cardId)}`)
        const first =
            meta.firstId === undefined
                ? ': tied, they choose again'
                : `; ${nameOf(meta.firstId)} goes first${meta.random ? ' (drawn at random)' : ''}`
        return `Shown for first place: ${shown.join(', ')}${first}`
    }
    if (isBid(action)) return `${nameOf(action.factionId)} chose a card for first place`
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
