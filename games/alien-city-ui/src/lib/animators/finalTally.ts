import {
    SIDES,
    type HydratedAlienCityGameState,
    type Side,
    type StructureId
} from '@tabletop/alien-city'

// The city counted as the last build lands: each side's capped towers and then its green bonuses,
// one after another, the loser's first and the winner's last, so the count ends on the winner.
// Times in seconds from the end of the build's own motion.
export const TALLY_SLOT = 0.32
const TALLY_BETWEEN_SIDES = 0.24

export type TallyEntry = {
    side: Side
    // The row it is on the scoresheet.
    key: string
    // The tower whose badge is counted: the tower scored, or the green tower paying a bonus.
    towerId: StructureId
    points: number
    at: number
}

export function towerKey(towerId: StructureId): string {
    return `tower-${towerId}`
}

export function bonusKey(bonus: { greenId: StructureId; towerIds: StructureId[] }): string {
    return `bonus-${bonus.greenId}-${bonus.towerIds.join()}`
}

export function endsGame(
    from: HydratedAlienCityGameState,
    to: HydratedAlienCityGameState
): boolean {
    return from.result === undefined && to.result !== undefined
}

export function finalTally(to: HydratedAlienCityGameState): TallyEntry[] {
    const wins = (side: Side) => to.winningPlayerIds.includes(to.playerOf(side))
    const sides = [...SIDES].sort((a, b) => Number(wins(a)) - Number(wins(b)))
    const entries: TallyEntry[] = []
    let at = 0
    for (const side of sides) {
        const score = to.board.scoreOf(side)
        for (const tower of score.towers) {
            entries.push({
                side,
                key: towerKey(tower.towerId),
                towerId: tower.towerId,
                points: tower.points,
                at
            })
            at += TALLY_SLOT
        }
        for (const bonus of score.bonuses) {
            entries.push({
                side,
                key: bonusKey(bonus),
                towerId: bonus.greenId,
                points: bonus.points,
                at
            })
            at += TALLY_SLOT
        }
        at += TALLY_BETWEEN_SIDES
    }
    return entries
}
