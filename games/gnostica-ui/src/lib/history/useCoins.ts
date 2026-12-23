import type { GameAction } from '@tabletop/common'
import { isUsePower } from '@tabletop/gnostica'
import type { CoinFace } from '@tabletop/card-territory-ui'
import { coinFace } from '$lib/board/cardFaces.js'

// The coins of the card's powers that made a use, as the action panel showed them: the
// source's, whoever the use was on (the Devil's turn of a target, though its minion turned
// itself), two for a shortcut that took two.
export function actionCoins(action: GameAction): CoinFace[] {
    if (!isUsePower(action)) return []
    return action.metadata?.powers?.map(coinFace) ?? []
}
