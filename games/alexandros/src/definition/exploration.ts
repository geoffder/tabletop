import { type ExplorationPopulation, type GameExploration, shuffle } from '@tabletop/common'
import { ALL_CARDS } from '../model/cards.js'
import type { AlexandrosProjectedState } from '../model/gameState.js'

// Cards face up, discarded or in a hand the explorer sees are known; the rest are dealt at random
// into the hidden hands and the deck.
export class AlexandrosExploration implements GameExploration<AlexandrosProjectedState> {
    createFromCanonicalState(state: AlexandrosProjectedState): AlexandrosProjectedState {
        return structuredClone(state)
    }

    createFromProjectedState({
        state,
        random
    }: ExplorationPopulation<AlexandrosProjectedState>): AlexandrosProjectedState {
        const result = structuredClone(state)
        const known = new Set<number | null>([
            ...result.market,
            ...result.discard,
            ...result.players.flatMap((player) => player.hand ?? [])
        ])
        const unseen = ALL_CARDS.filter((cardId) => !known.has(cardId))
        shuffle(unseen, random)
        for (const player of result.players) {
            player.hand ??= unseen.splice(0, player.handCount)
        }
        result.deck = { items: unseen, remaining: unseen.length }
        return result
    }
}
