import type { GameAction } from '@tabletop/common'

// The colour an action was taken for, for actions that carry one.
export function actionFaction(action: GameAction): number | undefined {
    return 'factionId' in action && typeof action.factionId === 'number'
        ? action.factionId
        : undefined
}
