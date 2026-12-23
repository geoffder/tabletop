import type { GameAction } from '@tabletop/common'
import { type Space, targetSpaceOf } from '@tabletop/card-territory'
import {
    clockwise,
    FLY_TIME as FLY,
    MAJOR_TINTS,
    MOVE_TIME as MOVE,
    PYRAMID_BASE,
    POWER_TINTS,
    type PowerScene,
    type PowerShow,
    TURN_TIME as TURN
} from '@tabletop/card-territory-ui'
import { type HydratedZarcanaGameState, isUsePower, Power, STOCK, UseKind } from '@tabletop/zarcana'

type Scene = PowerScene<HydratedZarcanaGameState>

// The colour a minion's ring flashes as it uses a power: its suit's, or a major's own where the
// shared flavours have one.
function tintOf(power: Power): string {
    switch (power) {
        case Power.Cup:
        case Power.Empress:
        case Power.Strength:
        case Power.Lovers:
            return POWER_TINTS.cup
        case Power.Rod:
        case Power.Chariot:
        case Power.Gateway:
            return POWER_TINTS.rod
        case Power.Disc:
        case Power.WheelOfFortune:
        case Power.Temperance:
        case Power.Sun:
            return POWER_TINTS.disc
        case Power.Sword:
        case Power.Death:
        case Power.Emperor:
        case Power.Tower:
        case Power.HangedMan:
            return POWER_TINTS.sword
        case Power.Devil:
            return MAJOR_TINTS.devil
        case Power.Hierophant:
            return MAJOR_TINTS.hierophant
        case Power.Hermit:
        case Power.Moon:
            return MAJOR_TINTS.hermit
        case Power.Justice:
            return MAJOR_TINTS.trade
        case Power.Judgement:
            return MAJOR_TINTS.judgement
        case Power.World:
        case Power.Doppelganger:
            return MAJOR_TINTS.world
        default:
            return '#fff'
    }
}

// The flavour a power's use plays on the board: where it strikes, trails, splashes or glints,
// and the ring the minion using it flashes. A card it lands is named, so the flavour waits for
// its flight.
export function powerShowOf(action: GameAction, scene: Scene): PowerShow | undefined {
    if (!isUsePower(action)) return undefined
    const { before, after, layout, round, card, body, height, tip, centreOf } = scene
    const use = action.use
    const result = action.metadata
    const charges =
        use.kind === UseKind.Copy
            ? []
            : scene.chargesOf([use.minionId], tintOf(result?.power ?? Power.Wild))
    // Where the minion using the power points, as it stood.
    const aimed = (): Space | undefined => {
        if (use.kind === UseKind.Copy) return use
        const minion = scene.from.board.pyramid(use.minionId)
        return minion ? targetSpaceOf(minion) : undefined
    }
    const cardAt = (state: HydratedZarcanaGameState, space: Space | undefined) =>
        space ? scene.territoryAt(state, space) : undefined
    // A card struck from the board, as it lay.
    const struck = () => {
        const territory = cardAt(scene.from, aimed())
        if (!territory) return { charges }
        const centre = centreOf(territory)
        const minion = use.kind === UseKind.Copy ? undefined : before.get(use.minionId)
        return {
            effect: {
                kind: 'strike' as const,
                from: minion ? [body(minion)] : [],
                to: centre,
                base: centre,
                outline: card(territory)
            },
            charges
        }
    }
    switch (use.kind) {
        case UseKind.Grow: {
            const grown = result?.swapped?.to
            const placed = grown === undefined ? undefined : after.get(grown)
            if (!placed) return { charges }
            return {
                effect: {
                    kind: 'glint',
                    at: placed.at,
                    outline: round(placed),
                    height: height(placed),
                    when: 0
                },
                charges
            }
        }
        case UseKind.Clone:
        case UseKind.PlaceInWasteland: {
            const placed = result?.added === undefined ? undefined : after.get(result.added)
            if (!placed) return { charges }
            return {
                effect: {
                    kind: 'splash',
                    at: placed.at,
                    outline: round(placed),
                    height: height(placed),
                    when: 0
                },
                charges
            }
        }
        case UseKind.Move: {
            const start = before.get(use.minionId)
            const end = after.get(use.minionId)
            if (!start || !end) return { charges }
            return {
                effect: {
                    kind: 'trail',
                    from: start.at,
                    to: end.at,
                    width: PYRAMID_BASE[STOCK.sizeOf(use.minionId)] * layout.pieceScale,
                    time: MOVE,
                    lift: height(end) * 0.55
                },
                charges
            }
        }
        case UseKind.Build: {
            const territory = cardAt(scene.to, aimed())
            if (!territory) return { charges }
            return {
                effect: {
                    kind: 'glint',
                    at: centreOf(territory),
                    outline: card(territory),
                    height: 40,
                    when: FLY
                },
                charges,
                landing: territory.cardId
            }
        }
        case UseKind.Attack: {
            const target = before.get(use.pieceId)
            const minion = before.get(use.minionId)
            if (!target) return { charges }
            const shatter =
                result?.swapped === undefined &&
                (result?.removed ?? []).some((pyramid) => pyramid.id === use.pieceId)
            return {
                effect: {
                    kind: 'strike',
                    from: minion && use.minionId !== use.pieceId ? [body(minion)] : [],
                    to: body(target),
                    base: target.at,
                    outline: round(target),
                    piece: {
                        at: target.at,
                        color: target.color,
                        size: STOCK.sizeOf(target.pyramid.id),
                        pose: target.pose,
                        scale: layout.pieceScale,
                        shatter
                    }
                },
                charges,
                ...(shatter ? { shattered: use.pieceId } : {})
            }
        }
        case UseKind.AttackCard:
        case UseKind.DestroySpace:
            return struck()
        case UseKind.Convert: {
            const target = before.get(use.pieceId)
            if (!target) return { charges }
            return {
                effect: {
                    kind: 'beam',
                    at: target.at,
                    outline: round(target),
                    height: height(target)
                },
                charges
            }
        }
        case UseKind.ReorientAround: {
            const [first] = use.facings
            const target = first && before.get(first.pieceId)
            const was = first && scene.from.board.pyramid(first.pieceId)
            const minion = before.get(use.minionId)
            if (!first || !target || !was) return { charges }
            return {
                effect: {
                    kind: 'compel',
                    at: target.at,
                    outline: round(target),
                    cord: minion ? { from: body(minion), to: body(target) } : undefined,
                    clockwise: clockwise(was.facing, first.facing),
                    time: TURN
                },
                charges
            }
        }
        case UseKind.Transport: {
            const was = before.get(use.minionId)
            const now = after.get(use.minionId)
            if (!was || !now) return { charges }
            return {
                effect: {
                    kind: 'lantern',
                    from: was.at,
                    to: now.at,
                    fromOutline: round(was),
                    toOutline: round(now),
                    time: MOVE
                },
                charges
            }
        }
        case UseKind.Recall: {
            const minion = before.get(use.minionId)
            if (!minion) return { charges }
            return {
                effect: { kind: 'call', at: tip(minion), outline: round(minion), base: minion.at },
                charges
            }
        }
        case UseKind.Copy: {
            const territory = cardAt(scene.from, use)
            if (!territory) return undefined
            return {
                effect: { kind: 'echo', at: centreOf(territory), outline: card(territory) },
                charges: []
            }
        }
        case UseKind.Trade:
        case UseKind.Draw:
            return { charges }
    }
}
