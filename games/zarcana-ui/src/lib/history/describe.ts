import type { GameAction } from '@tabletop/common'
import { sizeName } from '@tabletop/card-territory'
import {
    cardName,
    isActivateTerritory,
    isBid,
    isCallEnd,
    isDiscardForWild,
    isDrawCards,
    isPass,
    isPayTribute,
    isPlayCard,
    isReorient,
    isRevealBids,
    isScoreGame,
    isSkipPower,
    isStart,
    isTurnOverCard,
    isUsePower,
    STOCK,
    UseKind
} from '@tabletop/zarcana'

// What an action did, in a line starting from who did it, read from its input and its metadata
// alone: the history lists the bids, the first pyramids, tribute and the final scores by it, and
// the panel the last thing that happened. `nameOf` names a colour's player.
export function describeAction(
    action: GameAction,
    nameOf: (factionId: number) => string
): string | undefined {
    if (isRevealBids(action)) {
        const meta = action.metadata
        if (!meta) return undefined
        const bids = meta.bids.map((bid) => `${nameOf(bid.factionId)} ${cardName(bid.cardId)}`)
        const shown = bids.length > 0 ? `Bids: ${bids.join(', ')}` : 'Everyone held back'
        if (meta.firstId !== undefined) {
            return `${shown}; ${nameOf(meta.firstId)} goes first${meta.random ? ' (drawn at random)' : ''}`
        }
        return `${shown}: bid again`
    }
    if (isScoreGame(action)) {
        const scores = action.metadata?.scores
            .map((entry) => `${nameOf(entry.factionId)} ${entry.score}`)
            .join(', ')
        return scores ? `Final scores: ${scores}` : undefined
    }
    if (!('factionId' in action) || typeof action.factionId !== 'number') return undefined
    const who = nameOf(action.factionId)
    if (isBid(action)) return `${who} bid a card`
    if (isStart(action)) return `${who} stood a small pyramid on a card`
    if (isPayTribute(action)) {
        const count = action.metadata?.count ?? action.cardIds.length
        const to = action.metadata?.toId
        return `${who} handed ${count} card${count === 1 ? '' : 's'} to ${to === undefined ? 'the Emperor' : nameOf(to)}`
    }
    const step = describeStep(action)
    return step === undefined ? undefined : `${who} ${step}`
}

// One line of a turn, after the name of the colour taking it; undefined for one history skips.
export function describeStep(action: GameAction): string | undefined {
    if (isPlayCard(action)) return `played ${cardName(action.cardId)}`
    if (isActivateTerritory(action)) {
        const cardId = action.metadata?.cardId
        return `used ${cardId === undefined ? 'a territory' : cardName(cardId)}`
    }
    if (isDiscardForWild(action)) {
        return `discarded ${action.cardIds.map(cardName).join(' and ')} for a wild power`
    }
    if (isReorient(action)) {
        const count = action.facings.length
        return `turned ${count} pyramid${count === 1 ? '' : 's'}`
    }
    if (isDrawCards(action)) return `drew ${action.metadata?.drawnCount ?? action.count}`
    if (isPass(action)) return 'passed'
    if (isCallEnd(action)) return 'called the end: one last turn each'
    if (isSkipPower(action)) return 'left the power unused'
    if (isTurnOverCard(action)) {
        const cardId = action.metadata?.cardId
        return cardId === undefined
            ? 'turned over nothing: the draw pile was empty'
            : `turned over ${cardName(cardId)} and played it`
    }
    if (isUsePower(action)) return describeUse(action.use.kind, action.metadata)
    return undefined
}

type Meta = {
    removed?: { id: number }[]
    swapped?: { from: number; to: number }
    laid?: number
    laidFaceDown?: true
    discarded?: number[]
    drawnCount?: number
    recalled?: number[]
    copied?: number
    demanded?: number
}

function describeUse(kind: UseKind, meta: Meta | undefined): string {
    const lost = meta?.removed?.length ?? 0
    const lostText = lost > 0 ? `, destroying ${lost} pyramid${lost > 1 ? 's' : ''}` : ''
    switch (kind) {
        case UseKind.Grow:
            return `grew a pyramid to ${meta?.swapped ? sizeName(STOCK.sizeOf(meta.swapped.to)) : 'a larger size'}`
        case UseKind.Clone:
            return 'cloned a pyramid'
        case UseKind.Move:
            return `moved a pyramid${lostText}`
        case UseKind.Build:
            return meta?.laidFaceDown
                ? 'built a hidden territory'
                : `built ${meta?.laid === undefined ? 'a territory' : cardName(meta.laid)}`
        case UseKind.Attack:
            return meta?.swapped
                ? `shrank a pyramid${meta.demanded ? `, demanding ${meta.demanded} cards` : ''}`
                : `destroyed a pyramid${meta?.demanded ? `, demanding ${meta.demanded} cards` : ''}`
        case UseKind.AttackCard:
            return `destroyed ${meta?.discarded?.[0] === undefined ? 'a card' : cardName(meta.discarded[0])}${lostText}`
        case UseKind.Convert:
            return 'converted a pyramid'
        case UseKind.DestroySpace:
            return `destroyed a whole space${lostText}`
        case UseKind.PlaceInWasteland:
            return 'placed a pyramid in the wasteland'
        case UseKind.ReorientAround:
            return 'turned pyramids nearby'
        case UseKind.Trade:
            return 'traded hands'
        case UseKind.Draw:
            return `drew ${meta?.drawnCount ?? 0}`
        case UseKind.Recall:
            return `took back ${(meta?.recalled ?? []).map(cardName).join(', ')}`
        case UseKind.Transport:
            return `moved a territory${lostText}`
        case UseKind.Copy:
            return `copied ${meta?.copied === undefined ? 'a major' : cardName(meta.copied)}`
    }
}
