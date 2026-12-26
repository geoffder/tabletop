import {
    capSide,
    type GreenBonus,
    type HydratedAlienCityBoard,
    type Lot,
    type Side,
    type StructureId,
    type TowerScore
} from '@tabletop/alien-city'

// What a tower is worth as the city stands: its customers times its distance to the competition,
// whoever has capped it.
export type TowerValue = TowerScore & { lot: Lot; cap?: Side }

export function towerValues(board: HydratedAlienCityBoard): Map<StructureId, TowerValue> {
    const values = new Map<StructureId, TowerValue>()
    for (const towerId of board.towers()) {
        const cap = board.capOn(towerId)
        values.set(towerId, {
            ...board.towerScore(towerId),
            lot: board.lotOf(towerId),
            ...(cap ? { cap: capSide(cap.id) } : {})
        })
    }
    return values
}

// A tower's value as it would stand after a build, beside its value now: none for the tower
// being built.
export type ValueChange = { towerId: StructureId; lot: Lot; before?: number; after: number }

export function valueChanges(
    before: ReadonlyMap<StructureId, TowerValue>,
    after: ReadonlyMap<StructureId, TowerValue>
): ValueChange[] {
    const changes: ValueChange[] = []
    for (const [towerId, value] of after) {
        const old = before.get(towerId)
        if (old?.points === value.points) continue
        changes.push({ towerId, lot: value.lot, before: old?.points, after: value.points })
    }
    return changes
}

// The green bonuses a tower takes part in: paid by it, if green, or earned by it.
export function bonusesOf(board: HydratedAlienCityBoard, towerId: StructureId): GreenBonus[] {
    return board
        .greenBonuses()
        .filter((bonus) => bonus.greenId === towerId || bonus.towerIds.includes(towerId))
}
