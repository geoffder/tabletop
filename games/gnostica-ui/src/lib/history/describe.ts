import type { GameAction } from '@tabletop/common'
import {
    cardName,
    type EndTurn,
    type Facing,
    ChallengeOutcome,
    EndReason,
    carriesPlay,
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
    pieceFaction,
    pieceSize,
    type PowerUse,
    type Pyramid,
    signName,
    sizeName,
    UseKind,
    type UseResult
} from '@tabletop/gnostica'
import { actionFaction } from '$lib/model/actionFaction.js'

export type Describer = {
    // A colour by its player's name, with the colour where a player has two: "Alice (red)".
    factionName: (factionId: number) => string
    // The same as an owner: "Alice's", or "Alice's red".
    possessive: (factionId: number) => string
    // A player by name, for those an ending names: "Bob".
    playerName: (playerId: string) => string
    // Whether two colours are one player's.
    samePlayer: (a: number, b: number) => boolean
    colorOf: (factionId: number) => string
    // Which way a facing points on the table as it is seen, for words like "right".
    tableFacing: (facing: Facing) => Facing
}

const FACING_WORDS: Record<string, string> = {
    up: 'upright',
    north: 'to point away',
    east: 'to point right',
    south: 'to point towards you',
    west: 'to point left'
}

// A pyramid as the colour acting would speak of it: "their small pyramid", "their red small
// pyramid" (the player's other colour), or "Bob's small pyramid".
function pieceOf(pieceId: number, actor: number, names: Describer): string {
    const owner = pieceFaction(pieceId)
    const size = sizeName(pieceSize(pieceId))
    if (owner === actor) return `their ${size} pyramid`
    if (names.samePlayer(owner, actor)) return `their ${names.colorOf(owner)} ${size} pyramid`
    return `${names.possessive(owner)} ${size} pyramid`
}

function spaces(count: number): string {
    return `${count} ${count === 1 ? 'space' : 'spaces'}`
}

// "A", "A and B", or "A, B, and C".
export function andList(items: readonly string[]): string {
    if (items.length <= 2) return items.join(' and ')
    return `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`
}

function describeUse(
    use: PowerUse,
    result: UseResult | undefined,
    actor: number,
    names: Describer
): string {
    const piece = (pieceId: number) => pieceOf(pieceId, actor, names)
    // The card the use recorded: one moved, or the one under where a pyramid went, which is
    // none on wasteland.
    const onCard = (word: string) =>
        result?.card === undefined ? '' : `${word} ${cardName(result.card)}`
    const territory = result?.card === undefined ? 'a territory' : cardName(result.card)
    switch (use.kind) {
        case UseKind.CreatePyramid:
            return use.copyOf === undefined
                ? `added a ${use.grown ? 'medium' : 'small'} pyramid${onCard(' on')}`
                : `gave ${piece(use.copyOf)} a ${use.grown ? 'medium' : 'small'} twin`
        case UseKind.CreateTerritory: {
            const card = use.cardId ?? result?.turnedOver
            const named = card === undefined ? 'a card' : cardName(card)
            return use.fromDrawPile ? `laid ${named} from the draw pile` : `laid ${named}`
        }
        case UseKind.Move:
            return `moved ${piece(use.pieceId)} ${spaces(use.legs.reduce((total, leg) => total + leg.distance, 0))}${onCard(' onto')}`
        case UseKind.PushTerritory:
            return `pushed ${territory} ${spaces(use.distance)}`
        case UseKind.GrowPyramid: {
            const grown = result?.swapped?.to
            return grown === undefined
                ? `grew ${piece(use.pieceId)}`
                : `grew ${piece(use.pieceId)} to ${sizeName(pieceSize(grown))}`
        }
        case UseKind.GrowTerritory:
            return result?.discarded === undefined
                ? `grew a territory into ${cardName(use.cardId)}`
                : `grew ${cardName(result.discarded)} into ${cardName(use.cardId)}`
        case UseKind.AttackPyramid:
            return use.damage >= pieceSize(use.pieceId)
                ? `destroyed ${piece(use.pieceId)}`
                : `shrank ${piece(use.pieceId)} to ${sizeName(pieceSize(use.pieceId) - use.damage)}`
        case UseKind.AttackTerritory: {
            const was = result?.discarded === undefined ? 'a territory' : cardName(result.discarded)
            return use.cardId === undefined
                ? `destroyed ${was}`
                : `shrank ${was} into ${cardName(use.cardId)}`
        }
        case UseKind.Orient:
            return `turned ${piece(use.pieceId)} ${FACING_WORDS[names.tableFacing(use.facing)] ?? ''}`.trim()
        case UseKind.Replace:
            return `replaced ${piece(use.pieceId)} with one of their own`
        case UseKind.RelocatePyramid:
            return result?.card === undefined
                ? `sent ${piece(use.pieceId)} across the board`
                : `sent ${piece(use.pieceId)} to ${cardName(result.card)}`
        case UseKind.RelocateTerritory:
            return `sent ${territory} across the board`
        case UseKind.Trade:
            return result?.tradedWith === undefined
                ? 'traded hands'
                : `traded hands with ${names.factionName(result.tradedWith)}`
        case UseKind.Recall:
            return `took ${andList(use.cardIds.map(cardName))} from the discards`
        case UseKind.Copy:
            return result?.copied === undefined
                ? "copied another major arcana's powers"
                : `copied ${cardName(result.copied)}`
    }
}

// The pyramid a use acted on, which its own words already name when it goes.
function namedTarget(use: PowerUse): number | undefined {
    return use.kind === UseKind.AttackPyramid || use.kind === UseKind.Replace
        ? use.pieceId
        : undefined
}

// Pyramids a use sent back to their stashes besides the one it named: those it left in the void.
function lostToVoid(
    use: PowerUse,
    result: UseResult | undefined,
    actor: number,
    names: Describer
): string {
    const lost = (result?.removed ?? []).filter(
        (pyramid: Pyramid) => pyramid.id !== namedTarget(use)
    )
    if (lost.length === 0) return ''
    const list = andList(lost.map((pyramid) => pieceOf(pyramid.id, actor, names)))
    return `; ${list} ${lost.length === 1 ? 'was' : 'were'} lost to the void`
}

// What a power did, without who did it: "grew their small pyramid to medium".
export function describePowerUse(action: GameAction, names: Describer): string | undefined {
    if (!isUsePower(action)) return undefined
    const result = action.metadata
    return (
        describeUse(action.use, result, action.factionId, names) +
        lostToVoid(action.use, result, action.factionId, names)
    )
}

// What an action within a turn did, without who did it; undefined for one history skips. An
// action that carries the card it was played with names the play first.
export function describeStep(action: GameAction, names: Describer): string | undefined {
    const step = describeOwnStep(action, names)
    if (!carriesPlay(action)) return step
    const played = `played ${cardName(action.play)}`
    return step === undefined ? played : `${played} and ${step}`
}

function describeOwnStep(action: GameAction, names: Describer): string | undefined {
    if (isUsePower(action)) return describePowerUse(action, names)
    if (isMoveZodiac(action)) return `moved to ${signName(action.segment)}`
    if (isActivateCard(action)) {
        const card = action.metadata?.cardId
        return `activated ${card === undefined ? 'a card' : cardName(card)}`
    }
    if (isPlayCard(action)) return `played ${cardName(action.cardId)}`
    if (isDrawCards(action)) {
        const drawn = action.metadata?.drawnCount ?? action.drawCount
        if (action.discards.length === 0 && drawn === 0) return 'passed'
        if (action.discards.length === 0) return `drew ${drawn}`
        return `discarded ${action.discards.length} and drew ${drawn}`
    }
    if (isOrient(action)) {
        const word = FACING_WORDS[names.tableFacing(action.facing)] ?? ''
        return `turned ${pieceOf(action.pieceId, action.factionId, names)} ${word}`.trim()
    }
    if (isTurnOverCard(action)) {
        const card = action.metadata?.cardId
        return card === undefined
            ? 'turned over nothing: the draw pile was empty'
            : `turned over ${cardName(card)} and played it`
    }
    if (isEndTurn(action)) return describeEndTurn(action, names)
    return undefined
}

// The end of a turn: the challenge it settled or called, and the game, if it ended it.
function describeEndTurn(action: EndTurn, names: Describer): string | undefined {
    const metadata = action.metadata
    const winners = (metadata?.winningPlayerIds ?? []).map(names.playerName)
    switch (metadata?.endReason) {
        case EndReason.Challenge:
            return winners.length > 1
                ? 'won the challenge and the game for their team'
                : 'won the challenge and the game'
        case EndReason.LastStanding:
            return `failed the challenge and is out, leaving ${andList(winners)} the last standing`
        case EndReason.Repetition:
            return `${action.challenge ? 'called a challenge, but ' : ''}ended the turn in a position seen twice before: the game is drawn`
    }
    if (metadata?.challengeOutcome === ChallengeOutcome.Failed) {
        return 'failed the challenge and is out'
    }
    return action.challenge ? 'called a challenge' : undefined
}

// One line for an action, from its input and metadata; undefined for one history skips.
export function describeAction(action: GameAction, names: Describer): string | undefined {
    const who = (factionId: number) => names.factionName(factionId)
    if (isBid(action)) return `${who(action.factionId)} bid a card`
    if (isRevealBids(action)) {
        const bids = action.metadata?.bids ?? []
        const list = bids.map((bid) => `${who(bid.factionId)} ${cardName(bid.cardId)}`).join(', ')
        if (action.metadata?.exhausted) return `Bids tied (${list}) with a hand empty: nobody wins`
        return action.metadata?.tie ? `Bids tied (${list}): bid again` : `Bids: ${list}`
    }
    if (isTakeBidCards(action)) {
        return `${who(action.factionId)} took ${andList(action.cardIds.map(cardName))}`
    }
    if (isPlacePyramid(action)) return `${who(action.factionId)} placed a small pyramid`
    if (isSkipPower(action) && !carriesPlay(action)) return undefined
    if (isTurnOverCard(action) && !carriesPlay(action)) {
        const card = action.metadata?.cardId
        return card === undefined
            ? 'The Fool found no card'
            : `The Fool turned over ${cardName(card)}`
    }
    if (isRollZodiac(action)) {
        const roll = action.metadata?.roll
        if (roll === undefined) return undefined
        const drawn = action.metadata?.drawnCount ?? 0
        return drawn > 0
            ? `${who(action.factionId)} rolled ${signName(roll)} and refilled their hand`
            : undefined
    }
    const factionId = actionFaction(action)
    const step = describeStep(action, names)
    if (step === undefined || factionId === undefined) return undefined
    return `${who(factionId)} ${step}`
}
