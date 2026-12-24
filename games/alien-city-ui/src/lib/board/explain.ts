import type { HydratedAlienCityBoard, Lot, Side, StructureId } from '@tabletop/alien-city'

// What the board shows of a tower's value: its customers, the walk over the streets to each
// nearest rival of its guild, and the green bonuses it pays or earns.
export type Explanation = {
    towerId: StructureId
    lot: Lot
    customers: Lot[]
    rivals: { lot: Lot; walk: Lot[] }[]
    distance: number
    points: number
    bonuses: { from: Lot; to: Lot; walk: Lot[]; points: number; side: Side }[]
}

export function explain(board: HydratedAlienCityBoard, towerId: StructureId): Explanation {
    const score = board.towerScore(towerId)
    const lot = board.lotOf(towerId)
    const bonuses = board
        .greenBonuses()
        .filter((bonus) => bonus.greenId === towerId || bonus.towerIds.includes(towerId))
        .flatMap((bonus) =>
            bonus.towerIds
                .filter((id) => bonus.greenId === towerId || id === towerId)
                .map((id) => ({
                    from: board.lotOf(bonus.greenId),
                    to: board.lotOf(id),
                    walk: board.streetPath(bonus.greenId, id),
                    points: bonus.points,
                    side: bonus.side
                }))
        )
    return {
        towerId,
        lot,
        customers: score.customerIds.map((id) => board.lotOf(id)),
        rivals: score.competitorIds.map((id) => ({
            lot: board.lotOf(id),
            walk: board.streetPath(towerId, id)
        })),
        distance: score.distance,
        points: score.points,
        bonuses
    }
}
