import * as Type from 'typebox'
import { Coordinate } from '@tabletop/card-territory'
import { FactionId, PieceId } from './board.js'
import { CardId } from './cards.js'
import { Power } from './powers.js'

// A card whose power is being used. Played from the hand or turned over by the Fool, any of the
// player's pyramids may use it; activated on the board, one of theirs on that card.
export type Frame = Type.Static<typeof Frame>
export const Frame = Type.Object({
    cardId: CardId,
    // What the card does: its own power, the wild power of royalty from the hand, or what the
    // World or the Doppelganger took on.
    power: Type.Enum(Power),
    // The space of the territory activated; none for a card from the hand or the Fool.
    x: Type.Optional(Coordinate),
    y: Type.Optional(Coordinate),
    // The card the World or the Doppelganger copies.
    copied: Type.Optional(CardId),
    // How many times the power has been used.
    used: Type.Integer({ minimum: 0, maximum: 2 }),
    // The pyramid using the power: the same one for a second use.
    minionId: Type.Optional(PieceId),
    // A card the Fool turned over must be played if any pyramid can use it.
    forced: Type.Optional(Type.Boolean())
})

export function isFromHand(frame: Frame): boolean {
    return frame.x === undefined || frame.y === undefined
}

// Cards being drawn one at a time, each seen before the next: as the turn's option, up to
// three, or by the High Priestess, up to two before the turn she grants.
export type Drawing = Type.Static<typeof Drawing>
export const Drawing = Type.Object({
    drawn: Type.Integer({ minimum: 0 }),
    most: Type.Integer({ minimum: 1 }),
    priestess: Type.Boolean()
})

export type Turn = Type.Static<typeof Turn>
export const Turn = Type.Object({
    factionId: FactionId,
    frames: Type.Array(Frame),
    // Turns the High Priestess has granted after this one's option.
    extraTurns: Type.Integer({ minimum: 0 }),
    // Cards that gave the High Priestess's extra turn, which cannot be used again this turn.
    barred: Type.Array(CardId),
    // The turn's option is taken; it ends once its powers are used.
    optionTaken: Type.Boolean(),
    // Cards being drawn one at a time.
    drawing: Type.Optional(Drawing)
})

export function newTurn(factionId: number): Turn {
    return { factionId, frames: [], extraTurns: 0, barred: [], optionTaken: false }
}

// After someone calls the end, the colours still to take their last turn, the caller last.
export type FinalRound = Type.Static<typeof FinalRound>
export const FinalRound = Type.Object({
    callerId: FactionId,
    remaining: Type.Array(FactionId)
})

// The Emperor's demand: the colour attacked chooses which cards to hand over.
export type Tribute = Type.Static<typeof Tribute>
export const Tribute = Type.Object({
    fromId: FactionId,
    toId: FactionId,
    count: Type.Integer({ minimum: 1, maximum: 3 })
})
