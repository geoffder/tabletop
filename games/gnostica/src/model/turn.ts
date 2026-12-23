import * as Type from 'typebox'
import { CardId } from './cards.js'
import { FactionId, PieceId } from './pyramids.js'
import { PowerKind } from './powers.js'
import { Space } from './board.js'

export const SuitPowerKind = Type.Union([
    Type.Literal(PowerKind.Cup),
    Type.Literal(PowerKind.Rod),
    Type.Literal(PowerKind.Disc),
    Type.Literal(PowerKind.Sword)
])

// The Star Wheel's extra use of a suit power at the end of a turn, by a minion that used it.
export type Bonus = Type.Static<typeof Bonus>
export const Bonus = Type.Object({
    power: SuitPowerKind,
    minionIds: Type.Array(PieceId, { minItems: 1 })
})

// A card whose powers are being used: played or turned over (every pyramid a minion), or
// activated on the board (the turn's minions). The World and the Fool add frames above theirs.
export type Frame = Type.Static<typeof Frame>
export const Frame = Type.Union([
    Type.Object({
        cardId: CardId,
        // The next of the card's powers to use.
        step: Type.Integer({ minimum: 0, maximum: 2 }),
        allMinions: Type.Boolean()
    }),
    Type.Object({ bonus: Bonus })
])

export type CardFrame = Extract<Frame, { cardId: number }>

export function isCardFrame(frame: Frame): frame is CardFrame {
    return 'cardId' in frame
}

export type SuitUses = Type.Static<typeof SuitUses>
export const SuitUses = Type.Object({
    [PowerKind.Cup]: Type.Array(PieceId),
    [PowerKind.Rod]: Type.Array(PieceId),
    [PowerKind.Disc]: Type.Array(PieceId),
    [PowerKind.Sword]: Type.Array(PieceId)
})

export type Turn = Type.Static<typeof Turn>
export const Turn = Type.Object({
    factionId: FactionId,
    frames: Type.Array(Frame),
    // For a card activated on the board: the colour's pyramids on it, and every one of its
    // pyramids a minion has affected since. Pyramids affected count for played cards too.
    minionIds: Type.Array(PieceId),
    // The minions that used each suit power this turn, for the Star Wheel's bonus.
    used: SuitUses,
    // The space the Moon's rod filled past three, which its sword must thin.
    moonSpace: Type.Optional(Space),
    // Set once the Star Wheel's bonus has been offered this turn.
    bonusOffered: Type.Optional(Type.Boolean()),
    // The Star Wheel's zodiac pyramid moved at the start of this turn.
    zodiacMoved: Type.Optional(Type.Boolean()),
    // The turn's option is taken; what remains is to end the turn.
    optionTaken: Type.Optional(Type.Boolean())
})

export function newTurn(factionId: number): Turn {
    return {
        factionId,
        frames: [],
        minionIds: [],
        used: { cup: [], rod: [], disc: [], sword: [] }
    }
}

export type Challenge = Type.Static<typeof Challenge>
export const Challenge = Type.Object({
    factionId: FactionId,
    // Whether the challenger's last turn has begun.
    lastTurn: Type.Boolean()
})
