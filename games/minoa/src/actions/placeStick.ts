import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { HydratedMinoaGameState } from '../model/gameState.js'
import { ActionType } from '../definition/actions.js'
import { LINES } from '../model/geometry.js'
import { LineIndex, StickColor, StickId } from '../model/sticks.js'

export type Gain = Type.Static<typeof Gain>
// Triangles a colour's regions grew by.
export const Gain = Type.Object({
    color: Type.Enum(StickColor),
    triangles: Type.Integer({ minimum: 1 })
})

export type PlaceStickMetadata = Type.Static<typeof PlaceStickMetadata>
export const PlaceStickMetadata = Type.Object({
    stickId: StickId,
    color: Type.Enum(StickColor),
    // The last player still holding coloured sticks, whose sticks then filled the vacant edges.
    filledPlayerId: Type.Optional(Type.String()),
    filledStickIds: Type.Optional(Type.Array(StickId, { minItems: 1 })),
    gains: Type.Array(Gain)
})

// A stick placed on a vacant line: one of the player's own on an edge line, or a black one on an
// inner line. The line decides which.
export type PlaceStick = Type.Static<typeof PlaceStick>
export const PlaceStick = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PlaceStick),
            playerId: Type.String(),
            line: LineIndex,
            metadata: Type.Optional(PlaceStickMetadata)
        })
    ])
)

export const PlaceStickValidator = Compile(PlaceStick)

export function isPlaceStick(action?: GameAction): action is PlaceStick {
    return action?.type === ActionType.PlaceStick
}

export class HydratedPlaceStick extends HydratableAction<typeof PlaceStick> implements PlaceStick {
    declare type: ActionType.PlaceStick
    declare playerId: string
    declare line: number
    declare metadata?: PlaceStickMetadata

    constructor(data: PlaceStick) {
        super(data, PlaceStickValidator)
    }

    apply(state: HydratedMinoaGameState, _context?: MachineContext) {
        if (!this.isValid(state)) {
            throw Error('Invalid PlaceStick action')
        }
        const before = scores(state)
        const color = LINES[this.line].edge ? state.sticksOf(this.playerId) : StickColor.Black
        const stick = state.board.place(color, this.line)
        const metadata: PlaceStickMetadata = { stickId: stick.id, color, gains: [] }
        const filler = color === StickColor.Black ? undefined : lastHolder(state, this.playerId)
        if (filler !== undefined) {
            const fillColor = state.sticksOf(filler)
            const vacant = state.board.vacantEdgeLines()
            if (vacant.length !== state.supplyOf(filler)) {
                throw Error('The last coloured sticks fill the vacant edge lines')
            }
            metadata.filledPlayerId = filler
            metadata.filledStickIds = vacant.map((line) => state.board.place(fillColor, line).id)
        }
        const after = scores(state)
        metadata.gains = [...after]
            .map(([gainer, total]) => ({
                color: gainer,
                triangles: total - (before.get(gainer) ?? 0)
            }))
            .filter((gain) => gain.triangles > 0)
        this.metadata = metadata
    }

    isValid(state: HydratedMinoaGameState): boolean {
        return state.canPlace(this.playerId, this.line)
    }
}

// Once the mover has placed their last coloured stick, the one other player still holding some,
// if there is exactly one, has them placed on every vacant edge line at once.
function lastHolder(state: HydratedMinoaGameState, mover: string): string | undefined {
    if (state.supplyOf(mover) > 0) return undefined
    const holders = state.players.filter((player) => state.supplyOf(player.playerId) > 0)
    return holders.length === 1 ? holders[0].playerId : undefined
}

function scores(state: HydratedMinoaGameState): Map<StickColor, number> {
    return new Map(
        state.players.map((player) => [player.sticks, state.board.scoreOf(player.sticks)])
    )
}
