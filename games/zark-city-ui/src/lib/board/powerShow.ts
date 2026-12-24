import type { GameAction } from '@tabletop/common'
import { areNeighbours, sameSpace, type Space } from '@tabletop/card-territory'
import {
    FLY_TIME as FLY,
    MOVE_TIME as MOVE,
    POWER_TINTS,
    type PowerScene,
    type PowerShow,
    ROCKET_TIME,
    type RocketFlight,
    TEMPO
} from '@tabletop/card-territory-ui'
import { SUIT_COLOURS } from '$lib/model/suits.js'
import { exhaust, hatching, hatchling, powerBlock, shooters, volley, wings } from './flavours.js'
import {
    attackTotal,
    type HydratedZarkCityGameState,
    isAttack,
    isBuild,
    isFly,
    isGrow,
    isHatch,
    isMove,
    isPlaceStarter,
    isSpawn,
    suitOf,
    STOCK
} from '@tabletop/zark-city'

// How long after one blade the next flies.
const BLADE_GAP = 0.075 * TEMPO

type Scene = PowerScene<HydratedZarkCityGameState>

// The flavour each turn option plays on the board, in the colour of the tarot suit it echoes:
// a pyramid moves as a rocket, a grow glints and a spawn splashes as a cup's, a card laid glints
// once it lands as a disc's, a demolition strikes and shatters as a sword's, a conversion beams,
// a card hatched on bears an egg, and one flown is carried on wings. The move that wins lights its
// power block as well.
export function powerShowOf(action: GameAction, scene: Scene): PowerShow | undefined {
    const show = optionShowOf(action, scene)
    const won = scene.to.win?.block
    if (!won || scene.from.win) return show
    const cards = won.flatMap((space) => {
        const territory = scene.territoryAt(scene.to, space)
        return territory ? [{ at: scene.centreOf(space), outline: scene.card(territory) }] : []
    })
    return { charges: [], ...show, extra: powerBlock(cards, show?.rocket ? ROCKET_TIME : MOVE) }
}

function optionShowOf(action: GameAction, scene: Scene): PowerShow | undefined {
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
        if (start.pose.kind === 'turning' || end.pose.kind === 'turning') return undefined
        const rocket: RocketFlight = {
            pieceId: action.pieceId,
            size: STOCK.sizeOf(action.pieceId),
            from: start.at,
            to: end.at,
            start: start.pose,
            end: end.pose,
            scale: layout.pieceScale
        }
        return { effect: exhaust(rocket, round(start)), charges: [], rocket }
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
    if (isHatch(action)) {
        const pieceId = action.metadata?.pieceId
        const placed = pieceId === undefined ? undefined : after.get(pieceId)
        const territory = cardAt(scene.to, action)
        if (pieceId === undefined || !placed || !territory) return undefined
        return {
            effect: hatching(placed.at, height(placed), round(placed)),
            charges: [],
            landing: territory.cardId,
            appears: hatchling(pieceId, height(placed), round(placed))
        }
    }
    if (isBuild(action) || isPlaceStarter(action)) return laid(action)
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
        // As many blades as the cards spent are worth, from the player's pyramids round the target.
        const standing = [...before.values()].filter(({ pyramid }) => pyramid.id !== action.pieceId)
        const own = standing
            .filter(({ pyramid }) => STOCK.factionOf(pyramid.id) === action.factionId)
            .filter(
                ({ pyramid }) =>
                    sameSpace(pyramid, target.pyramid) || areNeighbours(pyramid, target.pyramid)
            )
            .map((placed) => ({
                at: placed.at,
                near: sameSpace(placed.pyramid, target.pyramid),
                size: STOCK.sizeOf(placed.pyramid.id),
                body: body(placed)
            }))
        const ranked = shooters(
            own,
            standing.map(({ at }) => at),
            target.at
        )
        const blades = volley(
            ranked.map((shooter) => shooter.body),
            body(target),
            attackTotal(action.cardIds)
        )
        return {
            effect: {
                kind: 'strike',
                from: blades,
                stagger: BLADE_GAP,
                breadth: 1.9,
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
            effect: wings(
                centreOf(was),
                centreOf(now),
                card(now),
                SUIT_COLOURS[suitOf(action.aceId)]
            ),
            charges: []
        }
    }
    return undefined
}
