import type { GameAction } from '@tabletop/common'
import { areNeighbours, sameSpace, type Space } from '@tabletop/card-territory'
import {
    drawPyramid,
    fx,
    PYRAMID_BASE,
    PYRAMID_HEIGHT,
    type PowerScene,
    type PowerShow,
    type RocketFlight,
    TEMPO
} from '@tabletop/card-territory-ui'
import { SUIT_INKS } from '$lib/model/suits.js'
import { built } from './flavours/building.js'
import { lifted } from './flavours/lift.js'
import { marquee } from './flavours/marquee.js'
import { wonIn } from './flavours/won.js'
import { exhaust, hatching, hatchling, shooters, volley, wings } from './flavours.js'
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

// The flavour each turn option plays on the board: a pyramid moves as a rocket, a grow lifts it on a
// new storey, a spawn splashes, a card laid has the city go up behind it, a demolition strikes and
// shatters, a conversion beams, a card hatched on bears an egg, and one flown is carried on wings. The
// move that wins raises the marquee as well.
export function powerShowOf(action: GameAction, scene: Scene): PowerShow | undefined {
    const show = optionShowOf(action, scene)
    const won = scene.from.win ? undefined : wonIn(scene.to, scene.layout, scene.view)
    return won ? { charges: [], ...show, after: marquee(won) } : show
}

function optionShowOf(action: GameAction, scene: Scene): PowerShow | undefined {
    const { before, after, layout, view, round, card, body, height, centreOf } = scene
    const cardAt = (state: HydratedZarkCityGameState, space: Space) =>
        scene.territoryAt(state, space)
    // A card laid, the city going up behind it once its flight is over.
    const laid = (space: Space): PowerShow => {
        const territory = cardAt(scene.to, space)
        if (!territory) return { charges: [] }
        const { cardId } = territory
        const effect = built({ at: centreOf(territory), side: layout.shape.short, cardId })
        return { effect, charges: [], landing: cardId }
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
        const old = before.get(action.pieceId)
        const grown = action.metadata?.to
        const now = grown === undefined ? undefined : after.get(grown)
        if (!old || !now || now.pose.kind !== 'star') return undefined
        const sizeOf = (placed: typeof now) => {
            const size = STOCK.sizeOf(placed.pyramid.id)
            return {
                side: PYRAMID_BASE[size] * layout.pieceScale,
                height: PYRAMID_HEIGHT[size] * layout.pieceScale,
                pips: drawPyramid(view, now.color, size, now.pose).pips
            }
        }
        return {
            ...lifted({
                pieceId: now.pyramid.id,
                from: old.at,
                to: now.at,
                was: sizeOf(old),
                now: sizeOf(now),
                scale: layout.pieceScale,
                reach: fx.outlineReach(round(now)),
                yaw: now.pose.yaw,
                rise: view.rise
            }),
            charges: []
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
                SUIT_INKS.light[suitOf(action.aceId)].main
            ),
            charges: []
        }
    }
    return undefined
}
