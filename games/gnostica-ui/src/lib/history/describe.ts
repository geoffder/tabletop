import type { GameAction } from '@tabletop/common'
import {
    cardName,
    type Facing,
    ChallengeOutcome,
    isActivateCard,
    isBid,
    isDrawCards,
    isEndTurn,
    isMoveZodiac,
    isOrient,
    isPlacePyramid,
    isPlayCard,
    isRevealBids,
    isRollZodiac,
    isSkipPower,
    isTakeBidCards,
    isTurnOverCard,
    isUsePower,
    pieceSize,
    type PowerUse,
    signName,
    sizeName,
    UseKind
} from '@tabletop/gnostica'

export type Describer = {
    factionName: (factionId: number) => string
    pieceName: (pieceId: number) => string
    // Which way a facing points on the table as it is seen, for words like "right".
    tableFacing: (facing: Facing) => Facing
}

const FACING_WORDS: Record<string, string> = {
    up: 'upright',
    north: 'pointing away',
    east: 'pointing right',
    south: 'pointing towards you',
    west: 'pointing left'
}

function where(space: { x: number; y: number }): string {
    return `${space.x},${space.y}`
}

function describeUse(use: PowerUse, names: Describer): string {
    switch (use.kind) {
        case UseKind.CreatePyramid:
            return use.copyOf === undefined
                ? `added a ${use.grown ? 'medium' : 'small'} pyramid at ${where(use)}`
                : `gave ${names.pieceName(use.copyOf)} a ${use.grown ? 'medium' : 'small'} twin`
        case UseKind.CreateTerritory:
            return use.fromDrawPile
                ? `laid the top card of the pile at ${where(use)}`
                : `laid ${use.cardId === undefined ? 'a card' : cardName(use.cardId)} at ${where(use)}`
        case UseKind.Move:
            return `moved ${names.pieceName(use.pieceId)} ${use.legs.reduce((total, leg) => total + leg.distance, 0)}`
        case UseKind.PushTerritory:
            return `pushed a territory ${use.distance}`
        case UseKind.GrowPyramid:
            return `grew ${names.pieceName(use.pieceId)}`
        case UseKind.GrowTerritory:
            return `grew the territory at ${where(use)} into ${cardName(use.cardId)}`
        case UseKind.AttackPyramid:
            return use.damage >= pieceSize(use.pieceId)
                ? `destroyed ${names.pieceName(use.pieceId)}`
                : `shrank ${names.pieceName(use.pieceId)} to ${sizeName(pieceSize(use.pieceId) - use.damage)}`
        case UseKind.AttackTerritory:
            return use.cardId === undefined
                ? `destroyed the territory at ${where(use)}`
                : `shrank the territory at ${where(use)} into ${cardName(use.cardId)}`
        case UseKind.Orient:
            return `turned ${names.pieceName(use.pieceId)} ${FACING_WORDS[names.tableFacing(use.facing)] ?? ''}`
        case UseKind.Replace:
            return `replaced ${names.pieceName(use.pieceId)} with their own`
        case UseKind.RelocatePyramid:
            return `sent ${names.pieceName(use.pieceId)} to ${where(use)}`
        case UseKind.RelocateTerritory:
            return `sent a territory to ${where(use)}`
        case UseKind.Trade:
            return `traded hands`
        case UseKind.Recall:
            return `took ${use.cardIds.map(cardName).join(', ')} from the discards`
        case UseKind.Copy:
            return 'took on another major arcana'
    }
}

// One line for an action, from its input and metadata; undefined for one history skips.
export function describeAction(action: GameAction, names: Describer): string | undefined {
    const who = (factionId: number) => names.factionName(factionId)
    if (isBid(action)) return `${who(action.factionId)} bid a card`
    if (isRevealBids(action)) {
        const bids = action.metadata?.bids ?? []
        const list = bids.map((bid) => `${who(bid.factionId)} ${cardName(bid.cardId)}`).join(', ')
        return action.metadata?.tie ? `Bids tied (${list}): bid again` : `Bids: ${list}`
    }
    if (isTakeBidCards(action)) {
        return `${who(action.factionId)} took ${action.cardIds.map(cardName).join(', ')}`
    }
    if (isMoveZodiac(action)) return `${who(action.factionId)} moved to ${signName(action.segment)}`
    if (isPlacePyramid(action)) return `${who(action.factionId)} placed a small pyramid`
    if (isActivateCard(action)) {
        const card = action.metadata?.cardId
        return `${who(action.factionId)} activated ${card === undefined ? 'a card' : cardName(card)}`
    }
    if (isPlayCard(action)) return `${who(action.factionId)} played ${cardName(action.cardId)}`
    if (isDrawCards(action)) {
        const drawn = action.metadata?.drawnCount ?? action.drawCount
        if (action.discards.length === 0 && drawn === 0) return `${who(action.factionId)} passed`
        return `${who(action.factionId)} discarded ${action.discards.length} and drew ${drawn}`
    }
    if (isOrient(action))
        return `${who(action.factionId)} turned ${names.pieceName(action.pieceId)}`
    if (isUsePower(action)) return `${who(action.factionId)} ${describeUse(action.use, names)}`
    if (isSkipPower(action)) return undefined
    if (isTurnOverCard(action)) {
        const card = action.metadata?.cardId
        return card === undefined
            ? 'The Fool found no card'
            : `The Fool turned over ${cardName(card)}`
    }
    if (isEndTurn(action)) {
        const outcome = action.metadata?.challengeOutcome
        if (outcome === ChallengeOutcome.Won) return `${who(action.factionId)} won the challenge`
        if (outcome === ChallengeOutcome.Failed) {
            return `${who(action.factionId)} failed the challenge and is out`
        }
        return action.challenge ? `${who(action.factionId)} called a challenge` : undefined
    }
    if (isRollZodiac(action)) {
        const roll = action.metadata?.roll
        if (roll === undefined) return undefined
        const drawn = action.metadata?.drawnCount ?? 0
        return drawn > 0
            ? `${who(action.factionId)} rolled ${signName(roll)} and refilled their hand`
            : undefined
    }
    return undefined
}
