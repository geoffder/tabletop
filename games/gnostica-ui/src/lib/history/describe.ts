import type { GameAction } from '@tabletop/common'
import { carriesPlay } from '@tabletop/card-territory'
import {
    cardName,
    type EndTurn,
    ChallengeOutcome,
    EndReason,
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
import {
    actionFaction,
    andList,
    bidsShownWords,
    spacesWord,
    DID,
    type Describer,
    facingWords,
    mentionNew,
    mentionPiece,
    mentionSize,
    type Phrase,
    type PieceMention,
    say,
    tiedBidsWords,
    wordsOf
} from '@tabletop/card-territory-ui'

export type { Describer }

const PIECES = { factionOf: pieceFaction, sizeOf: pieceSize }

// A pyramid as the colour acting would speak of it (mentionPiece).
function pieceOf(pieceId: number, actor: number, names: Describer): PieceMention {
    return mentionPiece(pieceId, actor, names, PIECES)
}

function describeUse(
    use: PowerUse,
    result: UseResult | undefined,
    actor: number,
    names: Describer
): Phrase {
    const piece = (pieceId: number) => pieceOf(pieceId, actor, names)
    // The card the use recorded: one moved, or the one under where a pyramid went, which is
    // none on wasteland.
    const card = result?.card === undefined ? undefined : cardName(result.card)
    const territory = result?.card === undefined ? 'a territory' : cardName(result.card)
    switch (use.kind) {
        case UseKind.CreatePyramid: {
            const added =
                result?.added === undefined
                    ? `a ${use.grown ? 'medium' : 'small'} pyramid`
                    : mentionNew(result.added, PIECES)
            return use.copyOf === undefined
                ? DID.added(added, card)
                : say`${DID.added(added, card)}, a twin for ${piece(use.copyOf)}`
        }
        case UseKind.CreateTerritory: {
            const card = use.cardId ?? result?.turnedOver
            const named = card === undefined ? 'a card' : cardName(card)
            return DID.laid(named, use.fromDrawPile)
        }
        case UseKind.Move:
            return DID.moved(
                piece(use.pieceId),
                use.legs.reduce((total, leg) => total + leg.distance, 0),
                card
            )
        case UseKind.PushTerritory:
            return `pushed ${territory} ${spacesWord(use.distance)}`
        case UseKind.GrowPyramid: {
            const grown = result?.swapped?.to
            return DID.grew(
                piece(use.pieceId),
                grown === undefined ? undefined : mentionSize(grown, PIECES),
                card
            )
        }
        case UseKind.GrowTerritory:
            return result?.discarded === undefined
                ? `grew a territory into ${cardName(use.cardId)}`
                : `grew ${cardName(result.discarded)} into ${cardName(use.cardId)}`
        case UseKind.AttackPyramid: {
            if (use.damage >= pieceSize(use.pieceId)) return DID.destroyed(piece(use.pieceId), card)
            const shrunk = result?.swapped?.to
            return DID.shrank(
                piece(use.pieceId),
                shrunk === undefined
                    ? sizeName(pieceSize(use.pieceId) - use.damage)
                    : mentionSize(shrunk, PIECES),
                card
            )
        }
        case UseKind.AttackTerritory: {
            const was = result?.discarded === undefined ? 'a territory' : cardName(result.discarded)
            if (result?.boardEmptied) {
                return `destroyed ${was}, the last territory: everyone was lost to the void`
            }
            return use.cardId === undefined
                ? DID.destroyed(was)
                : `shrank ${was} into ${cardName(use.cardId)}`
        }
        case UseKind.Orient:
            return DID.turned(piece(use.pieceId), facingWords(use.facing, names))
        case UseKind.Replace:
            return DID.replaced(piece(use.pieceId), card)
        case UseKind.RelocatePyramid:
            return DID.sent(piece(use.pieceId), card)
        case UseKind.RelocateTerritory:
            return DID.sent(territory)
        case UseKind.Trade:
            return DID.traded(
                result?.tradedWith === undefined ? undefined : names.factionName(result.tradedWith)
            )
        case UseKind.Recall:
            return DID.took(use.cardIds.map(cardName))
        case UseKind.Copy:
            return DID.copied(result?.copied === undefined ? undefined : cardName(result.copied))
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
): Phrase {
    // The last territory's end has already said everyone was.
    if (result?.boardEmptied) return ''
    const lost = (result?.removed ?? []).filter(
        (pyramid: Pyramid) => pyramid.id !== namedTarget(use)
    )
    if (lost.length === 0) return ''
    return DID.lost(
        lost.map((pyramid) => pieceOf(pyramid.id, actor, names)),
        'lost to the void'
    )
}

// What a power did, without who did it: "grew their small pyramid to medium".
function describePowerUse(action: GameAction, names: Describer): Phrase | undefined {
    if (!isUsePower(action)) return undefined
    const result = action.metadata
    const used = describeUse(action.use, result, action.factionId, names)
    return say`${used}${lostToVoid(action.use, result, action.factionId, names)}`
}

// What an action within a turn did, without who did it; undefined for one history skips. An
// action that carries the card it was played with names the play first.
export function describeStep(action: GameAction, names: Describer): Phrase | undefined {
    const step = describeOwnStep(action, names)
    if (!carriesPlay(action)) return step
    const played = `played ${cardName(action.play)}`
    return step === undefined ? played : say`${played} and ${step}`
}

function describeOwnStep(action: GameAction, names: Describer): Phrase | undefined {
    if (isUsePower(action)) return describePowerUse(action, names)
    if (isMoveZodiac(action)) return `moved to ${signName(action.segment)}`
    if (isActivateCard(action)) {
        const card = action.metadata?.cardId
        return DID.activated(card === undefined ? undefined : cardName(card))
    }
    if (isPlayCard(action)) return DID.played(cardName(action.cardId))
    if (isDrawCards(action)) {
        const drawn = action.metadata?.drawnCount ?? action.drawCount
        if (action.discards.length === 0 && drawn === 0) return DID.passed
        if (action.discards.length === 0) return DID.drew(drawn)
        return DID.discarded(action.discards.map(cardName), drawn)
    }
    if (isOrient(action)) {
        return DID.turned(
            pieceOf(action.pieceId, action.factionId, names),
            facingWords(action.facing, names)
        )
    }
    if (isTurnOverCard(action)) {
        const card = action.metadata?.cardId
        return DID.turnedOver(card === undefined ? undefined : cardName(card))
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
    // Sealed until all are in, and told together then.
    if (isBid(action)) return undefined
    if (isRevealBids(action)) {
        const meta = action.metadata
        if (!meta) return undefined
        return meta.exhausted
            ? `${tiedBidsWords(meta, who)} with a hand empty: nobody wins`
            : bidsShownWords(meta, who)
    }
    if (isTakeBidCards(action)) {
        return `${who(action.factionId)} took ${andList(action.cardIds.map(cardName))}`
    }
    if (isPlacePyramid(action)) return `${who(action.factionId)} placed a small pyramid`
    if (isSkipPower(action) && !carriesPlay(action)) return undefined
    if (isTurnOverCard(action) && !carriesPlay(action)) {
        const card = action.metadata?.cardId
        return card === undefined ? undefined : `The Fool turned over ${cardName(card)}`
    }
    if (isRollZodiac(action)) {
        const roll = action.metadata?.roll
        if (roll === undefined) return undefined
        const drawn = action.metadata?.drawnCount ?? 0
        return drawn > 0
            ? `${who(action.factionId)} rolled ${signName(roll)} and refilled their hand`
            : undefined
    }
    const factionId = actionFaction(action, [])
    const step = describeStep(action, names)
    if (step === undefined || factionId === undefined) return undefined
    return `${who(factionId)} ${wordsOf(step)}`
}

// What a player's action did, for the Undo and Redo lists, which name every kind: those the
// history leaves to a line about something else, or until all have bid, among them.
export function describeMove(action: GameAction, names: Describer): string {
    if (isBid(action)) return `bid ${cardName(action.cardId)}`
    if (isTakeBidCards(action)) return `took ${andList(action.cardIds.map(cardName))}`
    if (isPlacePyramid(action)) return 'placed a small pyramid'
    if (isSkipPower(action)) {
        const played = describeStep(action, names)
        return played === undefined ? 'skipped a power' : `${wordsOf(played)} and skipped its power`
    }
    const step = describeStep(action, names)
    if (step !== undefined) return wordsOf(step)
    return isEndTurn(action) ? 'ended their turn' : 'took an action'
}
