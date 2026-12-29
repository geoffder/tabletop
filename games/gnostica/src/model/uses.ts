import * as Type from 'typebox'
import { assertExists } from '@tabletop/common'
import {
    Coordinate,
    isSpace,
    Pyramid,
    sameSpace,
    type Space,
    SpaceKind,
    SPACE_LIMIT,
    stepFrom,
    targetSpaceOf
} from './board.js'
import { CardId, cardValue, isCardId, isMajor, Major, majorOf } from './cards.js'
import type { HydratedGnosticaGameState } from './gameState.js'
import { allowsSuit, PowerKind, type PowerStep, type SuitPower } from './powers.js'
import {
    Facing,
    isPieceId,
    PieceId,
    pieceFaction,
    pieceSize,
    PYRAMID_SIZES,
    PyramidSize
} from './pyramids.js'

export enum UseKind {
    CreatePyramid = 'createPyramid',
    CreateTerritory = 'createTerritory',
    Move = 'move',
    PushTerritory = 'pushTerritory',
    GrowPyramid = 'growPyramid',
    GrowTerritory = 'growTerritory',
    AttackPyramid = 'attackPyramid',
    AttackTerritory = 'attackTerritory',
    Orient = 'orient',
    Replace = 'replace',
    RelocatePyramid = 'relocatePyramid',
    RelocateTerritory = 'relocateTerritory',
    Trade = 'trade',
    Recall = 'recall',
    Copy = 'copy'
}

const MinionIds = Type.Array(PieceId, { minItems: 1, maxItems: 2 })

export const CreatePyramidUse = Type.Object({
    kind: Type.Literal(UseKind.CreatePyramid),
    minionId: PieceId,
    x: Coordinate,
    y: Coordinate,
    // A pyramid of the targeted enemy's colour, lying as theirs does; otherwise one of yours.
    copyOf: Type.Optional(PieceId),
    facing: Type.Optional(Type.Enum(Facing)),
    // The Sun's cup and disc together: the new pyramid is medium.
    grown: Type.Optional(Type.Boolean())
})

export const CreateTerritoryUse = Type.Object({
    kind: Type.Literal(UseKind.CreateTerritory),
    minionId: PieceId,
    x: Coordinate,
    y: Coordinate,
    // A card from the hand: a spot card, or royalty when the Sun's disc grows it at once.
    cardId: Type.Optional(CardId),
    // The Wheel of Fortune: the top card of the draw pile instead.
    fromDrawPile: Type.Optional(Type.Literal(true))
})

export const MoveLeg = Type.Object({
    minionId: PieceId,
    distance: Type.Integer({ minimum: 1, maximum: 3 }),
    facing: Type.Optional(Type.Enum(Facing))
})
export type MoveLeg = Type.Static<typeof MoveLeg>

export const MoveUse = Type.Object({
    kind: Type.Literal(UseKind.Move),
    pieceId: PieceId,
    // One rod, or the Chariot's two moving the same pyramid.
    legs: Type.Array(MoveLeg, { minItems: 1, maxItems: 2 })
})

export const PushTerritoryUse = Type.Object({
    kind: Type.Literal(UseKind.PushTerritory),
    minionId: PieceId,
    distance: Type.Integer({ minimum: 1, maximum: 3 })
})

export const GrowPyramidUse = Type.Object({
    kind: Type.Literal(UseKind.GrowPyramid),
    minionIds: MinionIds,
    pieceId: PieceId,
    facing: Type.Optional(Type.Enum(Facing))
})

export const GrowTerritoryUse = Type.Object({
    kind: Type.Literal(UseKind.GrowTerritory),
    minionIds: MinionIds,
    x: Coordinate,
    y: Coordinate,
    cardId: CardId,
    fromDiscard: Type.Optional(Type.Literal(true))
})

export const AttackPyramidUse = Type.Object({
    kind: Type.Literal(UseKind.AttackPyramid),
    minionIds: MinionIds,
    pieceId: PieceId,
    damage: Type.Integer({ minimum: 1, maximum: 6 }),
    facing: Type.Optional(Type.Enum(Facing))
})

export const AttackTerritoryUse = Type.Object({
    kind: Type.Literal(UseKind.AttackTerritory),
    minionIds: MinionIds,
    x: Coordinate,
    y: Coordinate,
    damage: Type.Integer({ minimum: 1, maximum: 6 }),
    // The smaller card left in its place; none when the territory is destroyed.
    cardId: Type.Optional(CardId),
    fromDiscard: Type.Optional(Type.Literal(true))
})

export const OrientUse = Type.Object({
    kind: Type.Literal(UseKind.Orient),
    // The Devil's minion targeting the pyramid; the Empress, Emperor, Tower and Star orient a
    // minion itself.
    minionId: PieceId,
    pieceId: PieceId,
    facing: Type.Enum(Facing)
})

export const ReplaceUse = Type.Object({
    kind: Type.Literal(UseKind.Replace),
    minionId: PieceId,
    pieceId: PieceId,
    facing: Type.Enum(Facing)
})

export const RelocatePyramidUse = Type.Object({
    kind: Type.Literal(UseKind.RelocatePyramid),
    minionId: PieceId,
    pieceId: PieceId,
    x: Coordinate,
    y: Coordinate,
    facing: Type.Optional(Type.Enum(Facing))
})

export const RelocateTerritoryUse = Type.Object({
    kind: Type.Literal(UseKind.RelocateTerritory),
    minionId: PieceId,
    x: Coordinate,
    y: Coordinate
})

export const TradeUse = Type.Object({
    kind: Type.Literal(UseKind.Trade),
    minionId: PieceId,
    pieceId: PieceId
})

export const RecallUse = Type.Object({
    kind: Type.Literal(UseKind.Recall),
    minionId: PieceId,
    cardIds: Type.Array(CardId, { minItems: 1, maxItems: 3 })
})

export const CopyUse = Type.Object({
    kind: Type.Literal(UseKind.Copy),
    x: Coordinate,
    y: Coordinate
})

export type PowerUse = Type.Static<typeof PowerUse>
export const PowerUse = Type.Union([
    CreatePyramidUse,
    CreateTerritoryUse,
    MoveUse,
    PushTerritoryUse,
    GrowPyramidUse,
    GrowTerritoryUse,
    AttackPyramidUse,
    AttackTerritoryUse,
    OrientUse,
    ReplaceUse,
    RelocatePyramidUse,
    RelocateTerritoryUse,
    TradeUse,
    RecallUse,
    CopyUse
])

type UseOf<K extends UseKind> = Extract<PowerUse, { kind: K }>

// What a use did, for history and the board's motion.
// A power as a card gives it, as recorded with a use.
export const UsedPower = Type.Object({
    kind: Type.Enum(PowerKind),
    unlimited: Type.Optional(Type.Boolean()),
    fortune: Type.Optional(Type.Boolean()),
    fromDiscard: Type.Optional(Type.Boolean()),
    moon: Type.Optional(Type.Boolean())
})

export type UseResult = Type.Static<typeof UseResult>
export const UseResult = Type.Object({
    // Pyramids sent back to their stashes: destroyed, replaced, or left in the void.
    removed: Type.Array(Pyramid),
    // A pyramid that came onto the board.
    added: Type.Optional(PieceId),
    // A pyramid exchanged for another (grown, shrunk or replaced), and what it became.
    swapped: Type.Optional(Type.Object({ from: PieceId, to: PieceId })),
    // The space a moved pyramid or territory left.
    from: Type.Optional(Type.Object({ x: Coordinate, y: Coordinate })),
    // Where a territory card went.
    to: Type.Optional(Type.Object({ x: Coordinate, y: Coordinate })),
    // A territory card discarded from the board.
    discarded: Type.Optional(CardId),
    // The card a Wheel of Fortune turned over from the draw pile.
    turnedOver: Type.Optional(CardId),
    // The colour whose hand was taken in a trade.
    tradedWith: Type.Optional(Type.Integer({ minimum: 0 })),
    // The major arcana whose powers the World took on.
    copied: Type.Optional(CardId),
    // For the history: the territory card a push or a send moved, or the one under the space where
    // a pyramid was added, moved to, resized or replaced (none on wasteland or in the void).
    card: Type.Optional(CardId),
    // For the history: the power or powers of the card that made the use, as the card gives
    // them (the Devil's turn of a target, though its minion turned itself).
    powers: Type.Optional(Type.Array(UsedPower, { minItems: 1, maxItems: 2 })),
    // The powers the use took: two for a shortcut.
    steps: Type.Union([Type.Literal(1), Type.Literal(2)])
})

// ---------------------------------------------------------------------------------------------
// Checking

type Check = string | undefined

export function checkUse(state: HydratedGnosticaGameState, use: PowerUse): Check {
    const current = state.currentStep()
    if (current === undefined) return 'No power is being used'
    if (state.currentTurn().moonSpace && !moonUse(state, use)) {
        return "The Moon's sword must thin the space its rod filled"
    }
    switch (use.kind) {
        case UseKind.CreatePyramid:
            return checkCreatePyramid(state, use)
        case UseKind.CreateTerritory:
            return checkCreateTerritory(state, use)
        case UseKind.Move:
            return checkMove(state, use)
        case UseKind.PushTerritory:
            return checkPushTerritory(state, use)
        case UseKind.GrowPyramid:
            return checkGrowPyramid(state, use)
        case UseKind.GrowTerritory:
            return checkGrowTerritory(state, use)
        case UseKind.AttackPyramid:
            return checkAttackPyramid(state, use)
        case UseKind.AttackTerritory:
            return checkAttackTerritory(state, use)
        case UseKind.Orient:
            return checkOrient(state, use)
        case UseKind.Replace:
            return checkReplace(state, use)
        case UseKind.RelocatePyramid:
            return checkRelocatePyramid(state, use)
        case UseKind.RelocateTerritory:
            return checkRelocateTerritory(state, use)
        case UseKind.Trade:
            return checkTrade(state, use)
        case UseKind.Recall:
            return checkRecall(state, use)
        case UseKind.Copy:
            return checkCopy(state, use)
    }
}

// A use that shows its player cards nobody knew: a hand traded for, or the Wheel of Fortune's
// card from the draw pile. Its action must say it reveals information, so Undo cannot hide it.
export function revealsCards(use: PowerUse): boolean {
    return (
        use.kind === UseKind.Trade ||
        (use.kind === UseKind.CreateTerritory && use.fromDrawPile === true)
    )
}

export function isLegalUse(state: HydratedGnosticaGameState, use: PowerUse): boolean {
    return checkUse(state, use) === undefined
}

function step(state: HydratedGnosticaGameState): PowerStep {
    const current = state.currentStep()
    assertExists(current, 'A power is being used')
    return current.step
}

// The suit power the use needs, alone or as a shortcut taking the next power too.
function checkSuit(state: HydratedGnosticaGameState, power: SuitPower, twice: boolean): Check {
    if (!allowsSuit(step(state), power)) return `This power is not a ${power}`
    if (!twice) return undefined
    const next = state.combinedStep()
    if (next === undefined || !allowsSuit(next, power)) return 'This card cannot use two at once'
    return undefined
}

function checkMinion(state: HydratedGnosticaGameState, minionId: number): Check {
    if (!isPieceId(minionId) || !state.isMinion(minionId)) return 'That pyramid is not a minion'
    return undefined
}

function minion(state: HydratedGnosticaGameState, minionId: number): Pyramid {
    return state.board.requirePyramid(minionId)
}

// A minion targets itself, or any pyramid in the space it targets.
export function targetsPiece(
    state: HydratedGnosticaGameState,
    minionId: number,
    pieceId: number
): boolean {
    if (minionId === pieceId) return true
    const piece = state.board.pyramid(pieceId)
    if (piece === undefined) return false
    return sameSpace(piece, targetSpaceOf(minion(state, minionId)))
}

function checkSpace(space: Space): Check {
    return isSpace(space) ? undefined : 'That is not a space'
}

function sizeAfter(pieceId: number, change: number): PyramidSize | undefined {
    return PYRAMID_SIZES.find((size) => size === pieceSize(pieceId) + change)
}

function enemyOn(state: HydratedGnosticaGameState, space: Space): boolean {
    const factionId = state.currentTurn().factionId
    return state.board.hasEnemyOf(factionId, space, (a, b) => state.areEnemies(a, b))
}

function ownPiece(state: HydratedGnosticaGameState, pieceId: number): boolean {
    return pieceFaction(pieceId) === state.currentTurn().factionId
}

function checkFacing(state: HydratedGnosticaGameState, pieceId: number, facing?: Facing): Check {
    if (facing !== undefined && !ownPiece(state, pieceId)) {
        return "Another colour's pyramid keeps its orientation"
    }
    return undefined
}

function checkMinions(state: HydratedGnosticaGameState, minionIds: readonly number[]): Check {
    for (const minionId of minionIds) {
        const problem = checkMinion(state, minionId)
        if (problem) return problem
    }
    return undefined
}

function hasRoom(state: HydratedGnosticaGameState, space: Space, unlimited: boolean): boolean {
    return unlimited || state.board.countAt(space) < SPACE_LIMIT
}

function checkCreatePyramid(state: HydratedGnosticaGameState, use: UseOf<UseKind.CreatePyramid>) {
    const grown = use.grown === true
    if (grown) {
        if (!allowsSuit(step(state), PowerKind.Cup)) return 'This power is not a cup'
        const next = state.combinedStep()
        if (next === undefined || !allowsSuit(next, PowerKind.Disc)) {
            return 'Only the Sun creates and grows at once'
        }
    } else {
        const problem = checkSuit(state, PowerKind.Cup, false)
        if (problem) return problem
    }
    const space = { x: use.x, y: use.y }
    const problem = checkSpace(space) ?? checkMinion(state, use.minionId)
    if (problem) return problem
    if (!sameSpace(space, targetSpaceOf(minion(state, use.minionId)))) {
        return 'A cup creates in the space its minion targets'
    }
    if (state.board.kindOf(space) === SpaceKind.Void) return 'Nothing can be created in the void'
    if (!hasRoom(state, space, step(state).unlimited === true)) return 'That space is full'
    const size = grown ? PyramidSize.Medium : PyramidSize.Small
    if (use.copyOf !== undefined) {
        if (use.facing !== undefined) return "An enemy's new pyramid lies as the one targeted"
        const copied = state.board.pyramid(use.copyOf)
        if (copied === undefined || !sameSpace(copied, space)) return 'Target a pyramid there'
        const owner = pieceFaction(use.copyOf)
        if (!state.areEnemies(state.currentTurn().factionId, owner)) {
            return 'Copy only an enemy pyramid'
        }
        if (state.freePiece(owner, size) === undefined) return 'They have none of that size left'
        return undefined
    }
    if (use.facing === undefined) return 'Choose which way the new pyramid points'
    if (state.freePiece(state.currentTurn().factionId, size) === undefined) {
        return 'You have none of that size left'
    }
    return undefined
}

function checkCreateTerritory(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.CreateTerritory>
): Check {
    const space = { x: use.x, y: use.y }
    const problem = checkSpace(space) ?? checkMinion(state, use.minionId)
    if (problem) return problem
    if (!allowsSuit(step(state), PowerKind.Cup)) return 'This power is not a cup'
    if (!sameSpace(space, targetSpaceOf(minion(state, use.minionId)))) {
        return 'A cup creates in the space its minion targets'
    }
    if (state.board.kindOf(space) !== SpaceKind.Wasteland) return 'Create territory in a wasteland'
    if (enemyOn(state, space)) return 'Enemy pyramids stand there'
    if (use.fromDrawPile) {
        if (use.cardId !== undefined) return 'Take the card from the pile or the hand, not both'
        if (step(state).fortune !== true) return 'Only the Wheel of Fortune draws a territory'
        if (state.drawableCount() === 0) return 'There is no card to turn over'
        return undefined
    }
    if (use.cardId === undefined || !isCardId(use.cardId)) return 'Choose a card'
    if (!state.turnFaction().holds(use.cardId)) return 'That card is not in your hand'
    const value = cardValue(use.cardId)
    if (value === 1) return undefined
    const next = state.combinedStep()
    if (value === 2 && next !== undefined && allowsSuit(next, PowerKind.Disc)) return undefined
    return 'A new territory is a spot card'
}

// Where each leg of a move ends, and whether the pyramid may stop at each.
function moveEnds(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.Move>
): { ends: Space[]; problem?: string } {
    const piece = state.board.pyramid(use.pieceId)
    if (piece === undefined) return { ends: [], problem: 'That pyramid is not on the board' }
    const ends: Space[] = []
    let at: Space = piece
    let facing = piece.facing
    for (const [index, leg] of use.legs.entries()) {
        const problem = checkMinion(state, leg.minionId)
        if (problem) return { ends, problem }
        const mover =
            leg.minionId === use.pieceId ? { ...piece, ...at, facing } : minion(state, leg.minionId)
        if (mover.facing === Facing.Up)
            return { ends, problem: 'An upright minion cannot use a rod' }
        if (index === 0 && !targetsPiece(state, leg.minionId, use.pieceId)) {
            return { ends, problem: 'That pyramid is not a target of the minion' }
        }
        if (index === 1) {
            const target = leg.minionId === use.pieceId || sameSpace(at, targetSpaceOf(mover))
            if (!target) return { ends, problem: 'The second rod must target the moved pyramid' }
        }
        if (leg.distance > state.minionPips(leg.minionId)) {
            return { ends, problem: 'That is further than the minion can move it' }
        }
        const problem2 = checkFacing(state, use.pieceId, leg.facing)
        if (problem2) return { ends, problem: problem2 }
        at = stepFrom(at, mover.facing, leg.distance)
        if (!isSpace(at)) return { ends, problem: 'That is off the table' }
        ends.push(at)
        if (leg.facing !== undefined) facing = leg.facing
    }
    return { ends }
}

function checkMove(state: HydratedGnosticaGameState, use: UseOf<UseKind.Move>): Check {
    const problem = checkSuit(state, PowerKind.Rod, use.legs.length === 2)
    if (problem) return problem
    const { ends, problem: endProblem } = moveEnds(state, use)
    if (endProblem) return endProblem
    const end = ends.at(-1)
    assertExists(end, 'A move ends somewhere')
    if (state.board.kindOf(end) === SpaceKind.Void) return 'A pyramid cannot end in the void'
    const current = step(state)
    if (hasRoom(state, end, current.unlimited === true)) return undefined
    if (current.moon && use.legs.length === 1 && moonCanThin(state, use, end)) return undefined
    return 'That space is full'
}

// The Moon's rod may fill a space past three when its sword can then destroy a pyramid there.
function moonCanThin(state: HydratedGnosticaGameState, use: UseOf<UseKind.Move>, end: Space) {
    const trial = state.trialCopy(state.currentTurn().factionId)
    applyMove(trial, use)
    trial.advance(1)
    return trial.minionIds().some((minionId) =>
        trial.board.pyramidsAt(end).some((victim) =>
            isLegalUse(trial, {
                kind: UseKind.AttackPyramid,
                minionIds: [minionId],
                pieceId: victim.id,
                damage: pieceSize(victim.id)
            })
        )
    )
}

function moonUse(state: HydratedGnosticaGameState, use: PowerUse): boolean {
    const moonSpace = state.currentTurn().moonSpace
    assertExists(moonSpace, 'The Moon filled a space')
    if (use.kind !== UseKind.AttackPyramid) return false
    const victim = state.board.pyramid(use.pieceId)
    return (
        victim !== undefined && sameSpace(victim, moonSpace) && use.damage >= pieceSize(use.pieceId)
    )
}

function checkPushTerritory(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.PushTerritory>
): Check {
    const problem = checkSuit(state, PowerKind.Rod, false) ?? checkMinion(state, use.minionId)
    if (problem) return problem
    const pusher = minion(state, use.minionId)
    if (pusher.facing === Facing.Up) return 'An upright minion cannot use a rod'
    const from = targetSpaceOf(pusher)
    if (!state.board.territoryAt(from)) return 'The minion targets no territory'
    if (enemyOn(state, from)) return 'Enemy pyramids hold that territory'
    if (use.distance > state.minionPips(use.minionId)) return 'That is further than it can push'
    const to = stepFrom(from, pusher.facing, use.distance)
    return checkTerritoryLanding(state, from, to)
}

function checkTerritoryLanding(state: HydratedGnosticaGameState, from: Space, to: Space): Check {
    if (!isSpace(to)) return 'That is off the table'
    if (state.board.kindOf(to, from) !== SpaceKind.Wasteland) {
        return 'A territory must land in a wasteland'
    }
    if (enemyOn(state, to)) return 'Enemy pyramids stand there'
    return undefined
}

function checkGrowPyramid(state: HydratedGnosticaGameState, use: UseOf<UseKind.GrowPyramid>) {
    const problem =
        checkSuit(state, PowerKind.Disc, use.minionIds.length === 2) ??
        checkMinions(state, use.minionIds)
    if (problem) return problem
    if (!use.minionIds.every((minionId) => targetsPiece(state, minionId, use.pieceId))) {
        return 'That pyramid is not a target'
    }
    const size = sizeAfter(use.pieceId, use.minionIds.length)
    if (size === undefined) return 'It cannot grow that large'
    if (state.freePiece(pieceFaction(use.pieceId), size) === undefined) {
        return 'No pyramid of that size is left in the stash'
    }
    return checkFacing(state, use.pieceId, use.facing)
}

// The space every minion of a use targets, with a territory on it.
function targetedTerritory(
    state: HydratedGnosticaGameState,
    minionIds: readonly number[],
    space: Space
): Check {
    for (const minionId of minionIds) {
        if (!sameSpace(targetSpaceOf(minion(state, minionId)), space)) {
            return 'The minion does not target that territory'
        }
    }
    if (!state.board.territoryAt(space)) return 'There is no territory there'
    if (enemyOn(state, space)) return 'Enemy pyramids hold that territory'
    return undefined
}

function checkReplacementCard(
    state: HydratedGnosticaGameState,
    cardId: number,
    value: number,
    fromDiscard: boolean
): Check {
    if (!isCardId(cardId)) return 'Choose a card'
    if (cardValue(cardId) !== value) return 'The new card must be worth exactly that much'
    if (fromDiscard) {
        return state.discard.includes(cardId) ? undefined : 'That card is not in the discard pile'
    }
    return state.turnFaction().holds(cardId) ? undefined : 'That card is not in your hand'
}

function checkGrowTerritory(state: HydratedGnosticaGameState, use: UseOf<UseKind.GrowTerritory>) {
    const space = { x: use.x, y: use.y }
    const problem =
        checkSpace(space) ??
        checkSuit(state, PowerKind.Disc, use.minionIds.length === 2) ??
        checkMinions(state, use.minionIds) ??
        targetedTerritory(state, use.minionIds, space)
    if (problem) return problem
    if (use.fromDiscard && step(state).fromDiscard !== true) {
        return 'Only the Star grows from the discard pile'
    }
    const territory = state.board.territoryAt(space)
    assertExists(territory, 'A targeted territory')
    if (isMajor(territory.cardId)) return 'A major arcana cannot grow'
    const value = cardValue(territory.cardId) + use.minionIds.length
    if (value > 3) return 'It cannot grow that large'
    return checkReplacementCard(state, use.cardId, value, use.fromDiscard === true)
}

function checkDamage(
    state: HydratedGnosticaGameState,
    minionIds: readonly number[],
    damage: number
) {
    const reach = minionIds.reduce((total, minionId) => total + state.minionPips(minionId), 0)
    if (damage < minionIds.length) return 'Each sword must do some damage'
    if (damage > reach) return 'That is more damage than the minions can do'
    return undefined
}

function checkAttackPyramid(state: HydratedGnosticaGameState, use: UseOf<UseKind.AttackPyramid>) {
    const problem =
        checkSuit(state, PowerKind.Sword, use.minionIds.length === 2) ??
        checkMinions(state, use.minionIds) ??
        checkDamage(state, use.minionIds, use.damage)
    if (problem) return problem
    if (!use.minionIds.every((minionId) => targetsPiece(state, minionId, use.pieceId))) {
        return 'That pyramid is not a target'
    }
    const left = pieceSize(use.pieceId) - use.damage
    if (left <= 0) {
        return use.facing === undefined ? undefined : 'A destroyed pyramid has no orientation'
    }
    const size = sizeAfter(use.pieceId, -use.damage)
    assertExists(size, 'A shrunk size')
    if (state.freePiece(pieceFaction(use.pieceId), size) === undefined) {
        return 'No smaller pyramid is left to replace it'
    }
    return checkFacing(state, use.pieceId, use.facing)
}

function checkAttackTerritory(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.AttackTerritory>
): Check {
    const space = { x: use.x, y: use.y }
    const problem =
        checkSpace(space) ??
        checkSuit(state, PowerKind.Sword, use.minionIds.length === 2) ??
        checkMinions(state, use.minionIds) ??
        targetedTerritory(state, use.minionIds, space) ??
        checkDamage(state, use.minionIds, use.damage)
    if (problem) return problem
    if (use.fromDiscard && step(state).fromDiscard !== true) {
        return 'Only the Tower shrinks from the discard pile'
    }
    const territory = state.board.territoryAt(space)
    assertExists(territory, 'A targeted territory')
    const value = cardValue(territory.cardId) - use.damage
    if (value <= 0) {
        return use.cardId === undefined ? undefined : 'A destroyed territory leaves no card'
    }
    if (use.cardId === undefined) return 'Choose the smaller card'
    return checkReplacementCard(state, use.cardId, value, use.fromDiscard === true)
}

function checkOrient(state: HydratedGnosticaGameState, use: UseOf<UseKind.Orient>): Check {
    const current = step(state)
    const problem = checkMinion(state, use.minionId)
    if (problem) return problem
    const piece = state.board.pyramid(use.pieceId)
    if (piece === undefined) return 'That pyramid is not on the board'
    if (piece.facing === use.facing) return 'It already points that way'
    if (current.kind === PowerKind.OrientMinion) {
        return use.pieceId === use.minionId ? undefined : 'Orient a minion itself'
    }
    if (current.kind !== PowerKind.OrientTarget) return 'This power does not orient'
    return targetsPiece(state, use.minionId, use.pieceId) ? undefined : 'That is not a target'
}

function checkReplace(state: HydratedGnosticaGameState, use: UseOf<UseKind.Replace>): Check {
    if (step(state).kind !== PowerKind.Replace) return 'This power does not replace'
    const problem = checkMinion(state, use.minionId)
    if (problem) return problem
    if (!targetsPiece(state, use.minionId, use.pieceId)) return 'That is not a target'
    if (ownPiece(state, use.pieceId)) return 'Replace another colour’s pyramid'
    const free = state.freePiece(state.currentTurn().factionId, pieceSize(use.pieceId))
    return free === undefined ? 'You have no pyramid of that size left' : undefined
}

function checkRelocatePyramid(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.RelocatePyramid>
): Check {
    if (step(state).kind !== PowerKind.Relocate) return 'This power does not move things anywhere'
    const space = { x: use.x, y: use.y }
    const problem = checkSpace(space) ?? checkMinion(state, use.minionId)
    if (problem) return problem
    if (!targetsPiece(state, use.minionId, use.pieceId)) return 'That is not a target'
    if (state.board.kindOf(space) === SpaceKind.Void) return 'A pyramid cannot go to the void'
    if (state.board.countAt(space) > 0) return 'The Hermit sends a pyramid to an empty space'
    return checkFacing(state, use.pieceId, use.facing)
}

function checkRelocateTerritory(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.RelocateTerritory>
): Check {
    if (step(state).kind !== PowerKind.Relocate) return 'This power does not move things anywhere'
    const problem = checkMinion(state, use.minionId)
    if (problem) return problem
    const from = targetSpaceOf(minion(state, use.minionId))
    if (!state.board.territoryAt(from)) return 'The minion targets no territory'
    if (enemyOn(state, from)) return 'Enemy pyramids hold that territory'
    return checkTerritoryLanding(state, from, { x: use.x, y: use.y })
}

function checkTrade(state: HydratedGnosticaGameState, use: UseOf<UseKind.Trade>): Check {
    if (step(state).kind !== PowerKind.Trade) return 'This power does not trade hands'
    const problem = checkMinion(state, use.minionId)
    if (problem) return problem
    if (!targetsPiece(state, use.minionId, use.pieceId)) return 'That is not a target'
    if (pieceFaction(use.pieceId) === state.currentTurn().factionId) {
        return 'Trade with another colour'
    }
    return undefined
}

function checkRecall(state: HydratedGnosticaGameState, use: UseOf<UseKind.Recall>): Check {
    if (step(state).kind !== PowerKind.Recall) return 'This power does not draw from the discards'
    const problem = checkMinion(state, use.minionId)
    if (problem) return problem
    if (new Set(use.cardIds).size !== use.cardIds.length) return 'Each card once'
    if (use.cardIds.length > state.minionPips(use.minionId)) return 'Too many cards for the minion'
    if (use.cardIds.length > state.turnFaction().room()) return 'Your hand would be over six'
    if (!use.cardIds.every((cardId) => state.discard.includes(cardId))) {
        return 'Those cards are not all in the discard pile'
    }
    return undefined
}

function checkCopy(state: HydratedGnosticaGameState, use: UseOf<UseKind.Copy>): Check {
    if (step(state).kind !== PowerKind.Copy) return 'This power does not copy'
    const territory = state.board.territoryAt({ x: use.x, y: use.y })
    if (territory === undefined) return 'There is no territory there'
    const major = majorOf(territory.cardId)
    if (major === undefined || major === Major.World) return 'Choose another major arcana'
    return undefined
}

// ---------------------------------------------------------------------------------------------
// Applying

export function applyUse(state: HydratedGnosticaGameState, use: PowerUse): UseResult {
    const problem = checkUse(state, use)
    if (problem) throw Error(problem)
    const frame = state.currentFrame()
    assertExists(frame, 'A power is being used')
    const result = applyChecked(state, use)
    const removed = [...result.removed, ...state.clearVoid()]
    state.advance(result.steps)
    if (result.copied !== undefined) {
        state.pushCard(result.copied, 'cardId' in frame ? frame.allMinions : false)
    }
    return { ...result, removed }
}

function applyChecked(state: HydratedGnosticaGameState, use: PowerUse): UseResult {
    switch (use.kind) {
        case UseKind.CreatePyramid:
            return applyCreatePyramid(state, use)
        case UseKind.CreateTerritory:
            return applyCreateTerritory(state, use)
        case UseKind.Move:
            return applyMove(state, use)
        case UseKind.PushTerritory:
            return applyPushTerritory(state, use)
        case UseKind.GrowPyramid:
            return applyResize(state, use.minionIds, use.pieceId, use.minionIds.length, use.facing)
        case UseKind.GrowTerritory:
            return applyGrowTerritory(state, use)
        case UseKind.AttackPyramid:
            return applyResize(state, use.minionIds, use.pieceId, -use.damage, use.facing)
        case UseKind.AttackTerritory:
            return applyAttackTerritory(state, use)
        case UseKind.Orient:
            return applyOrient(state, use)
        case UseKind.Replace:
            return applyReplace(state, use)
        case UseKind.RelocatePyramid:
            return applyRelocatePyramid(state, use)
        case UseKind.RelocateTerritory:
            return applyRelocateTerritory(state, use)
        case UseKind.Trade:
            return applyTrade(state, use)
        case UseKind.Recall:
            return applyRecall(state, use)
        case UseKind.Copy:
            return applyCopy(state, use)
    }
}

// The territory card at a space, for the history, as a result's field.
function cardUnder(state: HydratedGnosticaGameState, space: Space): { card?: number } {
    const card = state.board.territoryAt(space)?.cardId
    return card === undefined ? {} : { card }
}

function applyCreatePyramid(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.CreatePyramid>
): UseResult {
    const size = use.grown ? PyramidSize.Medium : PyramidSize.Small
    const copied = use.copyOf === undefined ? undefined : state.board.requirePyramid(use.copyOf)
    const owner = copied ? pieceFaction(copied.id) : state.currentTurn().factionId
    const facing = copied?.facing ?? use.facing
    assertExists(facing, 'A new pyramid points somewhere')
    const pieceId = state.freePiece(owner, size)
    assertExists(pieceId, 'A pyramid in the stash')
    state.board.pyramids.push({ id: pieceId, x: use.x, y: use.y, facing })
    state.affect(pieceId)
    state.recordUse(PowerKind.Cup, use.minionId)
    if (use.grown) state.recordUse(PowerKind.Disc, use.minionId)
    return {
        removed: [],
        added: pieceId,
        steps: use.grown ? 2 : 1,
        ...cardUnder(state, use)
    }
}

function applyCreateTerritory(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.CreateTerritory>
): UseResult {
    let cardId = use.cardId
    let turnedOver: number | undefined
    if (use.fromDrawPile) {
        ;[turnedOver] = state.drawCards(1)
        cardId = turnedOver
    } else {
        assertExists(cardId, 'A card from the hand')
        state.turnFaction().takeFromHand([cardId])
    }
    assertExists(cardId, 'A card for the new territory')
    state.board.territories.push({ x: use.x, y: use.y, cardId })
    state.recordUse(PowerKind.Cup, use.minionId)
    const grown = cardValue(cardId) === 2 && !use.fromDrawPile
    if (grown) state.recordUse(PowerKind.Disc, use.minionId)
    return {
        removed: [],
        to: { x: use.x, y: use.y },
        ...(turnedOver === undefined ? {} : { turnedOver }),
        steps: grown ? 2 : 1
    }
}

export function applyMove(state: HydratedGnosticaGameState, use: UseOf<UseKind.Move>): UseResult {
    const piece = state.board.requirePyramid(use.pieceId)
    const from = { x: piece.x, y: piece.y }
    for (const leg of use.legs) {
        const mover = state.board.requirePyramid(leg.minionId)
        const direction = mover.facing
        if (direction === Facing.Up) throw Error('An upright minion cannot use a rod')
        const end = stepFrom(piece, direction, leg.distance)
        piece.x = end.x
        piece.y = end.y
        if (leg.facing !== undefined) piece.facing = leg.facing
        state.affect(use.pieceId)
        state.recordUse(PowerKind.Rod, leg.minionId)
    }
    const current = state.currentStep()
    if (current?.step.moon && state.board.countAt(piece) > SPACE_LIMIT) {
        state.currentTurn().moonSpace = { x: piece.x, y: piece.y }
    }
    return { removed: [], from, steps: use.legs.length === 2 ? 2 : 1, ...cardUnder(state, piece) }
}

function applyPushTerritory(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.PushTerritory>
): UseResult {
    const pusher = state.board.requirePyramid(use.minionId)
    if (pusher.facing === Facing.Up) throw Error('An upright minion cannot use a rod')
    const from = targetSpaceOf(pusher)
    const to = stepFrom(from, pusher.facing, use.distance)
    const territory = state.board.territoryAt(from)
    assertExists(territory, 'A pushed territory')
    territory.x = to.x
    territory.y = to.y
    state.recordUse(PowerKind.Rod, use.minionId)
    return { removed: [], from, to, steps: 1, card: territory.cardId }
}

// Grows (positive change) or shrinks a pyramid, or destroys it when nothing would be left.
function applyResize(
    state: HydratedGnosticaGameState,
    minionIds: readonly number[],
    pieceId: number,
    change: number,
    facing?: Facing
): UseResult {
    const power = change > 0 ? PowerKind.Disc : PowerKind.Sword
    for (const minionId of minionIds) state.recordUse(power, minionId)
    const piece = state.board.requirePyramid(pieceId)
    const size = sizeAfter(pieceId, change)
    const steps = minionIds.length === 2 ? 2 : 1
    if (size === undefined) {
        const removed = state.board.removePyramid(pieceId)
        return { removed: [removed], steps, ...cardUnder(state, piece) }
    }
    const replacement = state.freePiece(pieceFaction(pieceId), size)
    assertExists(replacement, 'A pyramid of the new size')
    state.board.swapPyramid(pieceId, {
        id: replacement,
        x: piece.x,
        y: piece.y,
        facing: facing ?? piece.facing
    })
    state.renamePiece(pieceId, replacement)
    state.affect(replacement)
    return {
        removed: [],
        swapped: { from: pieceId, to: replacement },
        steps,
        ...cardUnder(state, piece)
    }
}

function replaceTerritoryCard(
    state: HydratedGnosticaGameState,
    space: Space,
    cardId: number | undefined,
    fromDiscard: boolean
): number {
    const territory = state.board.territoryAt(space)
    assertExists(territory, 'A territory to replace')
    const old = territory.cardId
    if (cardId === undefined) {
        state.board.removeTerritory(space)
    } else {
        if (fromDiscard) state.takeFromDiscard([cardId])
        else state.turnFaction().takeFromHand([cardId])
        territory.cardId = cardId
    }
    state.discard.push(old)
    return old
}

function applyGrowTerritory(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.GrowTerritory>
): UseResult {
    for (const minionId of use.minionIds) state.recordUse(PowerKind.Disc, minionId)
    const space = { x: use.x, y: use.y }
    const discarded = replaceTerritoryCard(state, space, use.cardId, use.fromDiscard === true)
    return { removed: [], discarded, steps: use.minionIds.length === 2 ? 2 : 1 }
}

function applyAttackTerritory(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.AttackTerritory>
): UseResult {
    for (const minionId of use.minionIds) state.recordUse(PowerKind.Sword, minionId)
    const space = { x: use.x, y: use.y }
    const discarded = replaceTerritoryCard(state, space, use.cardId, use.fromDiscard === true)
    return { removed: [], discarded, steps: use.minionIds.length === 2 ? 2 : 1 }
}

function applyOrient(state: HydratedGnosticaGameState, use: UseOf<UseKind.Orient>): UseResult {
    const piece = state.board.requirePyramid(use.pieceId)
    piece.facing = use.facing
    state.affect(use.pieceId)
    return { removed: [], steps: 1 }
}

function applyReplace(state: HydratedGnosticaGameState, use: UseOf<UseKind.Replace>): UseResult {
    const target = state.board.requirePyramid(use.pieceId)
    const replacement = state.freePiece(state.currentTurn().factionId, pieceSize(use.pieceId))
    assertExists(replacement, 'A pyramid of the same size')
    state.board.swapPyramid(use.pieceId, {
        id: replacement,
        x: target.x,
        y: target.y,
        facing: use.facing
    })
    state.affect(replacement)
    return {
        removed: [{ ...target }],
        swapped: { from: use.pieceId, to: replacement },
        steps: 1,
        ...cardUnder(state, target)
    }
}

function applyRelocatePyramid(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.RelocatePyramid>
): UseResult {
    const piece = state.board.requirePyramid(use.pieceId)
    const from = { x: piece.x, y: piece.y }
    piece.x = use.x
    piece.y = use.y
    if (use.facing !== undefined) piece.facing = use.facing
    state.affect(use.pieceId)
    return { removed: [], from, steps: 1, ...cardUnder(state, use) }
}

function applyRelocateTerritory(
    state: HydratedGnosticaGameState,
    use: UseOf<UseKind.RelocateTerritory>
): UseResult {
    const from = targetSpaceOf(state.board.requirePyramid(use.minionId))
    const territory = state.board.territoryAt(from)
    assertExists(territory, 'A territory to move')
    territory.x = use.x
    territory.y = use.y
    return { removed: [], from, to: { x: use.x, y: use.y }, steps: 1, card: territory.cardId }
}

function applyTrade(state: HydratedGnosticaGameState, use: UseOf<UseKind.Trade>): UseResult {
    const mine = state.turnFaction()
    const theirs = state.faction(pieceFaction(use.pieceId))
    const myHand = mine.knownHand()
    const theirHand = theirs.knownHand()
    mine.hand = theirHand
    mine.handCount = theirHand.length
    theirs.hand = myHand
    theirs.handCount = myHand.length
    return { removed: [], tradedWith: theirs.id, steps: 1 }
}

function applyRecall(state: HydratedGnosticaGameState, use: UseOf<UseKind.Recall>): UseResult {
    state.takeFromDiscard(use.cardIds)
    state.turnFaction().addToHand(use.cardIds)
    return { removed: [], steps: 1 }
}

// The World takes on another major arcana's powers: its own step is spent, and the copied
// card's powers follow with the World's minions.
function applyCopy(state: HydratedGnosticaGameState, use: UseOf<UseKind.Copy>): UseResult {
    const territory = state.board.territoryAt({ x: use.x, y: use.y })
    assertExists(territory, 'A copied territory')
    return { removed: [], copied: territory.cardId, steps: 1 }
}
