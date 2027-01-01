import { type ExplorationPopulation, type GameExploration, shuffle } from '@tabletop/common'
import { CARDS_PER_PLAYER, CUNNING_CARDS, isCunningCard } from '../model/cards.js'
import type { KingIsDeadProjectedState } from '../model/gameState.js'

// Cunning actions already played or in a hand the explorer sees are known; the hidden hands are
// dealt at random from the rest.
export class KingIsDeadExploration implements GameExploration<KingIsDeadProjectedState> {
    createFromCanonicalState(state: KingIsDeadProjectedState): KingIsDeadProjectedState {
        return structuredClone(state)
    }

    createFromProjectedState({
        state,
        random
    }: ExplorationPopulation<KingIsDeadProjectedState>): KingIsDeadProjectedState {
        const result = structuredClone(state)
        const known = result.players.flatMap((player) => [
            ...player.played.filter(isCunningCard),
            ...(player.cunning ?? [])
        ])
        const unseen = CUNNING_CARDS.filter((card) => !known.includes(card))
        shuffle(unseen, random)
        for (const player of result.players) {
            const hidden = CARDS_PER_PLAYER - player.played.length - player.hand.length
            player.cunning ??= unseen.splice(0, hidden)
        }
        return result
    }
}
