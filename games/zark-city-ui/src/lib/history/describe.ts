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

// What an action did, in a sentence starting from who did it, read from its input and metadata.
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
                ? ' Tied: they choose again.'
                : ` ${nameOf(meta.firstId)} goes first${meta.random ? ' (drawn at random)' : ''}.`
        return `Shown for first place: ${shown.join(', ')}.${first}`
    }
    if (!('factionId' in action) || typeof action.factionId !== 'number') return undefined
    const who = nameOf(action.factionId)
    if (isBid(action)) return `${who} chose a card for first place.`
    if (isPlaceStarter(action)) {
        const cardId = action.metadata?.cardId
        return `${who} laid ${cardId === undefined ? 'a starting card' : cardName(cardId)}.`
    }
    if (isDrawCard(action)) return `${who} drew a card.`
    if (isDrawMore(action)) return `${who} drew ${action.metadata?.drawnCount ?? 3} more.`
    if (isGrow(action)) {
        const to = action.metadata?.to
        return `${who} grew a pyramid${to === undefined ? '' : ` to ${sizeName(STOCK.sizeOf(to))}`}.`
    }
    if (isSpawn(action)) return `${who} spawned a small pyramid.`
    if (isBuild(action)) return `${who} built ${cardName(action.cardId)}.`
    if (isHatch(action)) return `${who} hatched ${cardName(action.cardId)}.`
    if (isMove(action)) return `${who} moved a pyramid.`
    if (isFly(action)) return `${who} flew a card with an ace.`
    if (isAttack(action)) {
        const verb = action.convertTo === undefined ? 'demolished' : 'converted'
        const change = action.metadata?.drawnCount ?? 0
        return `${who} ${verb} a pyramid with ${action.cardIds.map(cardName).join(', ')}${change > 0 ? `, drawing ${change} in change` : ''}.`
    }
    if (isDiscard(action)) return `${who} discarded ${action.cardIds.length} down to six.`
    return undefined
}
