import type { GameAction } from '@tabletop/common'
import {
    type HydratedGnosticaGameState,
    isEndTurn,
    isUsePower,
    PowerKind,
    pieceSize,
    UseKind
} from '@tabletop/gnostica'
import {
    cardBox,
    clockwise,
    MAJOR_TINTS,
    MOVE_TIME as MOVE,
    PYRAMID_BASE,
    plasticColor,
    POWER_TINTS,
    type PlacedPiece,
    type PowerScene,
    type PowerShow,
    type TwoLegStop,
    TURN_TIME as TURN,
    FLY_TIME as FLY,
    victory
} from '@tabletop/card-territory-ui'
import { pyramidColor } from '$lib/board/placement.js'
import { PIERCED } from '$lib/board/victory.js'
import { winnersOf } from '$lib/board/winners.js'
import { powerTint } from '$lib/board/cardFaces.js'
import { destinationOf } from '$lib/model/useChoices.js'

type Scene = PowerScene<HydratedGnosticaGameState>

// Whether a flavour is a major arcana's own tint rather than a suit power's.
function isMajorTint(kind: string): kind is keyof typeof MAJOR_TINTS {
    return Object.hasOwn(MAJOR_TINTS, kind)
}

// The flavour a power's use plays on the board: where it strikes, trails, splashes or glints,
// and the ring each minion that acts flashes. A card it lands is named, so the flavour waits for
// its flight.
export function powerShowOf(action: GameAction, scene: Scene): PowerShow | undefined {
    if (isEndTurn(action) && scene.to.result !== undefined) {
        const { territories } = scene.to.board
        const winners = winnersOf(scene.to, action.factionId)
        return { charges: [], after: victory(scene, territories, winners, PIERCED) }
    }
    if (!isUsePower(action)) return undefined
    const { before, after, via, layout, round, card, body, height, tip, centreOf } = scene
    const territoryAt = scene.territoryAt
    const scale = layout.pieceScale
    const use = action.use
    const result = action.metadata
    const minions = 'minionIds' in use ? use.minionIds : 'minionId' in use ? [use.minionId] : []
    const chargesIn = (kind: PowerKind | keyof typeof MAJOR_TINTS) =>
        scene.chargesOf(
            minions,
            isMajorTint(kind) ? MAJOR_TINTS[kind] : (powerTint(kind) ?? '#fff')
        )
    switch (use.kind) {
        case UseKind.AttackPyramid: {
            const target = before.get(use.pieceId)
            if (!target) return { charges: chargesIn(PowerKind.Sword) }
            const shatter =
                result?.swapped === undefined &&
                (result?.removed ?? []).some((pyramid) => pyramid.id === use.pieceId)
            const attackers = use.minionIds.flatMap((id) => {
                const placed = before.get(id)
                return placed && id !== use.pieceId ? [body(placed)] : []
            })
            return {
                effect: {
                    kind: 'strike',
                    from: attackers,
                    to: body(target),
                    base: target.at,
                    outline: round(target),
                    piece: {
                        at: target.at,
                        color: target.color,
                        size: pieceSize(target.pyramid.id),
                        pose: target.pose,
                        scale,
                        shatter
                    }
                },
                charges: chargesIn(PowerKind.Sword),
                ...(shatter ? { shattered: use.pieceId } : {})
            }
        }
        case UseKind.AttackTerritory: {
            const territory = territoryAt(scene.from, use)
            if (!territory) return { charges: chargesIn(PowerKind.Sword) }
            const centre = centreOf(territory)
            return {
                effect: {
                    kind: 'strike',
                    from: use.minionIds.flatMap((id) => {
                        const placed = before.get(id)
                        return placed ? [body(placed)] : []
                    }),
                    to: centre,
                    base: centre,
                    outline: card(territory)
                },
                charges: chargesIn(PowerKind.Sword)
            }
        }
        case UseKind.Move: {
            const start = before.get(use.pieceId)
            const end = after.get(use.pieceId)
            if (!start || !end) return { charges: chargesIn(PowerKind.Rod) }
            return {
                effect: {
                    kind: 'trail',
                    from: start.at,
                    to: end.at,
                    ...(via ? { via } : {}),
                    width: PYRAMID_BASE[pieceSize(use.pieceId)] * scale,
                    time: MOVE,
                    lift: height(end) * 0.55
                },
                charges: [
                    ...use.legs.flatMap(({ minionId }) => {
                        const placed = before.get(minionId)
                        return placed && minionId !== use.pieceId
                            ? [
                                  {
                                      at: placed.at,
                                      outline: round(placed),
                                      color: POWER_TINTS.rod ?? '#fff'
                                  }
                              ]
                            : []
                    }),
                    {
                        at: start.at,
                        outline: round(start),
                        color: POWER_TINTS.rod ?? '#fff'
                    }
                ]
            }
        }
        case UseKind.PushTerritory: {
            const left = result?.from
            const went = result?.to
            const territory = went ? territoryAt(scene.to, went) : undefined
            if (!left || !went || !territory) return { charges: chargesIn(PowerKind.Rod) }
            const box = cardBox(layout, territory)
            return {
                effect: {
                    kind: 'trail',
                    from: centreOf(left),
                    to: centreOf(went),
                    width: Math.min(box.width, box.height) * 0.8,
                    time: MOVE,
                    lift: 14
                },
                charges: chargesIn(PowerKind.Rod)
            }
        }
        case UseKind.CreatePyramid: {
            const placed = result?.added === undefined ? undefined : after.get(result.added)
            if (!placed) return { charges: chargesIn(PowerKind.Cup) }
            return {
                effect: {
                    kind: 'splash',
                    at: placed.at,
                    outline: round(placed),
                    height: height(placed),
                    when: 0
                },
                charges: chargesIn(PowerKind.Cup)
            }
        }
        case UseKind.CreateTerritory: {
            const territory = territoryAt(scene.to, use)
            if (!territory) return { charges: chargesIn(PowerKind.Cup) }
            return {
                effect: {
                    kind: 'splash',
                    at: centreOf(territory),
                    outline: card(territory),
                    height: 20,
                    when: FLY
                },
                charges: chargesIn(PowerKind.Cup),
                landing: territory.cardId
            }
        }
        case UseKind.GrowPyramid: {
            const grown = result?.swapped?.to
            const placed = grown === undefined ? undefined : after.get(grown)
            if (!placed) return { charges: chargesIn(PowerKind.Disc) }
            return {
                effect: {
                    kind: 'seal',
                    at: placed.at,
                    outline: round(placed),
                    height: height(placed),
                    when: 0
                },
                charges: chargesIn(PowerKind.Disc)
            }
        }
        case UseKind.GrowTerritory: {
            const territory = territoryAt(scene.to, use)
            const minion = use.minionIds.flatMap((id) => before.get(id) ?? [])[0]
            if (!territory || !minion) return { charges: chargesIn(PowerKind.Disc) }
            return {
                effect: {
                    kind: 'pentacle',
                    at: centreOf(territory),
                    outline: card(territory),
                    height: 40,
                    from: tip(minion),
                    replaces: true,
                    stood: scene.from.board.countAt(territory) > 0,
                    when: FLY
                },
                charges: chargesIn(PowerKind.Disc),
                landing: territory.cardId
            }
        }
        case UseKind.Orient: {
            const target = before.get(use.pieceId)
            const minion = before.get(use.minionId)
            const was = scene.from.board.pyramid(use.pieceId)
            if (!target || !was) return undefined
            const devil = use.minionId !== use.pieceId
            return {
                effect: {
                    kind: 'compel',
                    at: target.at,
                    outline: round(target),
                    cord: devil && minion ? { from: body(minion), to: body(target) } : undefined,
                    clockwise: clockwise(was.facing, use.facing),
                    time: TURN
                },
                charges: devil ? chargesIn('devil') : []
            }
        }
        case UseKind.Replace: {
            const target = before.get(use.pieceId)
            if (!target) return { charges: chargesIn('hierophant') }
            return {
                effect: {
                    kind: 'beam',
                    at: target.at,
                    outline: round(target),
                    height: height(target)
                },
                charges: chargesIn('hierophant')
            }
        }
        case UseKind.RelocatePyramid: {
            const was = before.get(use.pieceId)
            const now = after.get(use.pieceId)
            if (!was || !now) return { charges: chargesIn('hermit') }
            return {
                effect: {
                    kind: 'lantern',
                    from: was.at,
                    to: now.at,
                    fromOutline: round(was),
                    toOutline: round(now),
                    time: MOVE
                },
                charges: chargesIn('hermit')
            }
        }
        case UseKind.RelocateTerritory: {
            const now = territoryAt(scene.to, use)
            const was = now && scene.from.board.territories.find((t) => t.cardId === now.cardId)
            if (!now || !was) return { charges: chargesIn('hermit') }
            return {
                effect: {
                    kind: 'lantern',
                    from: centreOf(was),
                    to: centreOf(now),
                    fromOutline: card(was),
                    toOutline: card(now),
                    time: MOVE
                },
                charges: chargesIn('hermit')
            }
        }
        case UseKind.Trade: {
            const minion = before.get(use.minionId)
            const target = before.get(use.pieceId)
            if (!minion || !target) return { charges: chargesIn('trade') }
            const lit = (placed: PlacedPiece) =>
                plasticColor(pyramidColor(scene.from, placed.pyramid.id), 'lit')
            return {
                effect: {
                    kind: 'swap',
                    a: body(minion),
                    b: body(target),
                    aOutline: round(minion),
                    aBase: minion.at,
                    bOutline: round(target),
                    bBase: target.at,
                    colors: [lit(minion), lit(target)]
                },
                charges: chargesIn('trade')
            }
        }
        case UseKind.Recall: {
            const minion = before.get(use.minionId)
            if (!minion) return undefined
            return {
                effect: {
                    kind: 'call',
                    at: tip(minion),
                    outline: round(minion),
                    base: minion.at
                },
                charges: chargesIn('judgement')
            }
        }
        case UseKind.Copy: {
            const territory = territoryAt(scene.from, use)
            if (!territory) return undefined
            return {
                effect: { kind: 'echo', at: centreOf(territory), outline: card(territory) },
                charges: []
            }
        }
    }
}

// Where the Chariot's first rod leaves the pyramid it moves with both: on the board as it would
// stand there, turned as the first leg turns it.
export function chariotStopOf(
    action: GameAction,
    from: HydratedGnosticaGameState
): TwoLegStop | undefined {
    if (!isUsePower(action)) return undefined
    const use = action.use
    if (use.kind !== UseKind.Move || use.legs.length !== 2) return undefined
    const [first] = use.legs
    const piece = from.board.pyramid(use.pieceId)
    const space = first && destinationOf(from, { ...use, legs: [first] })
    if (!piece || !first || !space) return undefined
    return {
        pieceId: use.pieceId,
        board: {
            territories: from.board.territories,
            pyramids: from.board.pyramids.map((pyramid) =>
                pyramid.id === use.pieceId
                    ? { ...pyramid, ...space, facing: first.facing ?? pyramid.facing }
                    : pyramid
            )
        }
    }
}
