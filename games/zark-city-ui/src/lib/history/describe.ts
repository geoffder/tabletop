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

// What an action did, in words with the cards and pyramids it names among them, for the history to
// draw them. `whose` is a pyramid named after its player.
export type Part = string | { cardId: number } | { pieceId: number; whose?: string }
export type Description = readonly Part[]
type NameOf = (factionId: number) => string

export function wordsOf(description: Description): string {
    return description
        .map((part) => {
            if (typeof part === 'string') return part
            if ('cardId' in part) return cardName(part.cardId)
            const size = sizeName(STOCK.sizeOf(part.pieceId))
            return part.whose === undefined ? `a ${size}` : `${part.whose}’s ${size}`
        })
        .join('')
}

const counted = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

function listed(cardIds: readonly number[]): Part[] {
    return cardIds.flatMap((cardId, index) => {
        const before = index === 0 ? '' : index === cardIds.length - 1 ? ' and ' : ', '
        return [before, { cardId }]
    })
}

// One line of a turn, after the name of the colour taking it; undefined for one history skips, as the
// card every turn starts by drawing.
export function describeStep(action: GameAction, nameOf: NameOf): Description | undefined {
    if (isPlaceStarter(action)) {
        return action.metadata && ['started on ', { cardId: action.metadata.cardId }]
    }
    if (isDrawMore(action)) return [`drew ${counted(action.metadata?.drawnCount ?? 3, 'card')}`]
    if (isGrow(action)) {
        if (!action.metadata) return undefined
        const { to, cardId } = action.metadata
        return ['grew to ', { pieceId: to }, ' on ', { cardId }]
    }
    if (isSpawn(action)) {
        if (!action.metadata) return undefined
        const { pieceId, cardId } = action.metadata
        return ['spawned ', { pieceId }, ' on ', { cardId }]
    }
    if (isBuild(action)) return ['built ', { cardId: action.cardId }]
    if (isHatch(action)) {
        if (!action.metadata) return undefined
        const { pieceId } = action.metadata
        return ['hatched ', { pieceId }, ' on ', { cardId: action.cardId }]
    }
    if (isMove(action)) {
        if (!action.metadata) return undefined
        const { fromCardId, toCardId } = action.metadata
        return [
            'moved ',
            { pieceId: action.pieceId },
            ' from ',
            { cardId: fromCardId },
            ' to ',
            { cardId: toCardId }
        ]
    }
    if (isFly(action)) {
        if (!action.metadata) return undefined
        return ['flew ', { cardId: action.metadata.cardId }, ' with ', { cardId: action.aceId }]
    }
    if (isAttack(action)) {
        if (!action.metadata) return undefined
        const { added, cardId, drawnCount } = action.metadata
        const { pieceId } = action
        return [
            added === undefined ? 'demolished ' : 'converted ',
            { pieceId, whose: nameOf(STOCK.factionOf(pieceId)) },
            ' on ',
            { cardId },
            ...(added === undefined ? [] : [' to ', { pieceId: added }]),
            ' with ',
            ...listed(action.cardIds),
            ...(drawnCount > 0 ? [`, drawing ${counted(drawnCount, 'card')}`] : [])
        ]
    }
    if (isDiscard(action)) return [`discarded ${counted(action.cardIds.length, 'card')}`]
    return undefined
}

// What an action outside any turn did, read from its input and metadata: the bids.
export function describeAction(action: GameAction, nameOf: NameOf): string | undefined {
    if (isRevealBids(action)) {
        return action.metadata && bidsShownWords(action.metadata, nameOf)
    }
    // Sealed until all are in, and told together then.
    if (isBid(action)) return undefined
    if (!('factionId' in action) || typeof action.factionId !== 'number') return undefined
    if (isDrawCard(action)) return `${nameOf(action.factionId)} drew a card`
    const step = describeStep(action, nameOf)
    return step && `${nameOf(action.factionId)} ${wordsOf(step)}`
}

// What a player's action did, for the Undo and Redo lists, which name every kind, a bid still sealed
// and the turn's first draw among them.
export function describeMove(action: GameAction, nameOf: NameOf): string {
    if (isBid(action)) return `bid ${cardName(action.cardId)}`
    if (isDrawCard(action)) return 'drew a card'
    const step = describeStep(action, nameOf)
    return step ? wordsOf(step) : 'took an action'
}
