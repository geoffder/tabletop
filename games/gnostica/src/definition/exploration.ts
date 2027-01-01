import { shuffle, type ExplorationPopulation, type GameExploration } from '@tabletop/common'
import { ALL_CARDS } from '../model/cards.js'
import type { GnosticaProjectedState } from '../model/gameState.js'

// A hypothetical game knows the board, the discard pile, the bid cards on show and the hands it
// was shown; every other card is dealt at random into the hidden hands and the draw pile.
export class GnosticaGameExploration implements GameExploration<GnosticaProjectedState> {
    createFromCanonicalState(state: GnosticaProjectedState): GnosticaProjectedState {
        return structuredClone(state)
    }

    createFromProjectedState({
        state,
        random
    }: ExplorationPopulation<GnosticaProjectedState>): GnosticaProjectedState {
        const result = structuredClone(state)
        const seen = new Set<number>([
            ...result.board.territories.map((territory) => territory.cardId),
            ...result.discard,
            ...result.bidPool,
            ...result.factions.flatMap((faction) => [
                ...(faction.hand ?? []),
                ...(faction.bid === undefined ? [] : [faction.bid])
            ])
        ])
        const unseen = ALL_CARDS.filter((cardId) => !seen.has(cardId))
        shuffle(unseen, random)
        for (const faction of result.factions) {
            if (faction.hand === undefined) faction.hand = unseen.splice(0, faction.handCount)
            if (faction.hasBid && faction.bid === undefined) faction.bid = unseen.splice(0, 1)[0]
        }
        result.deck = { items: unseen, remaining: unseen.length }
        return result
    }
}
