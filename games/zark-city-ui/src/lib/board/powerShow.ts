import type { GameAction } from '@tabletop/common'
import type { Space } from '@tabletop/card-territory'
import {
    FLY_TIME as FLY,
    MOVE_TIME as MOVE,
    POWER_TINTS,
    PYRAMID_BASE,
    type PowerScene,
    type PowerShow
} from '@tabletop/card-territory-ui'
import {
    type HydratedZarkCityGameState,
    isAttack,
    isBuild,
    isFly,
    isGrow,
    isHatch,
    isMove,
    isPlaceStarter,
    isSpawn,
    STOCK
} from '@tabletop/zark-city'

type Scene = PowerScene<HydratedZarkCityGameState>

// The flavour each turn option plays on the board, in the colour of the tarot suit it echoes:
// a move trails as a rod's, a grow glints and a spawn splashes as a cup's, a card laid glints
// once it lands as a disc's, a demolition strikes and shatters as a sword's, a conversion beams,
// and a card flown carries its light across.
export function powerShowOf(action: GameAction, scene: Scene): PowerShow | undefined {
    const { before, after, layout, round, card, body, height, centreOf } = scene
    const cardAt = (state: HydratedZarkCityGameState, space: Space) =>
        scene.territoryAt(state, space)
    // A card laid where it lands, glinting once its flight is over.
    const laid = (space: Space): PowerShow => {
        const territory = cardAt(scene.to, space)
        if (!territory) return { charges: [] }
        return {
            effect: {
                kind: 'glint',
                at: centreOf(territory),
                outline: card(territory),
                height: 40,
                when: FLY
            },
            charges: [],
            landing: territory.cardId
        }
    }
    if (isMove(action)) {
        const start = before.get(action.pieceId)
        const end = after.get(action.pieceId)
        if (!start || !end) return undefined
        return {
            effect: {
                kind: 'trail',
                from: start.at,
                to: end.at,
                width: PYRAMID_BASE[STOCK.sizeOf(action.pieceId)] * layout.pieceScale,
                time: MOVE,
                lift: height(end) * 0.55
            },
            charges: scene.chargesOf([action.pieceId], POWER_TINTS.rod)
        }
    }
    if (isGrow(action)) {
        const grown = action.metadata?.to
        const placed = grown === undefined ? undefined : after.get(grown)
        if (!placed) return undefined
        return {
            effect: {
                kind: 'glint',
                at: placed.at,
                outline: round(placed),
                height: height(placed),
                when: 0
            },
            charges: scene.chargesOf([action.pieceId], POWER_TINTS.cup)
        }
    }
    if (isSpawn(action)) {
        const added = action.metadata?.pieceId
        const placed = added === undefined ? undefined : after.get(added)
        if (!placed) return undefined
        return {
            effect: {
                kind: 'splash',
                at: placed.at,
                outline: round(placed),
                height: height(placed),
                when: 0
            },
            charges: []
        }
    }
    if (isBuild(action) || isHatch(action) || isPlaceStarter(action)) return laid(action)
    if (isAttack(action)) {
        const target = before.get(action.pieceId)
        if (!target) return undefined
        if (action.convertTo !== undefined) {
            return {
                effect: {
                    kind: 'beam',
                    at: target.at,
                    outline: round(target),
                    height: height(target)
                },
                charges: []
            }
        }
        return {
            effect: {
                kind: 'strike',
                from: [],
                to: body(target),
                base: target.at,
                outline: round(target),
                piece: {
                    at: target.at,
                    color: target.color,
                    size: STOCK.sizeOf(target.pyramid.id),
                    pose: target.pose,
                    scale: layout.pieceScale,
                    shatter: true
                }
            },
            charges: [],
            shattered: action.pieceId
        }
    }
    if (isFly(action)) {
        const was = cardAt(scene.from, action.from)
        const now = cardAt(scene.to, action.to)
        if (!was || !now) return undefined
        return {
            effect: {
                kind: 'lantern',
                from: centreOf(was),
                to: centreOf(now),
                fromOutline: card(was),
                toOutline: card(now),
                time: MOVE
            },
            charges: []
        }
    }
    return undefined
}
