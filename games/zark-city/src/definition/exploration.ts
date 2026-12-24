import { shuffle, type ExplorationPopulation, type GameExploration } from '@tabletop/common'
import { ALL_CARDS, isNumberCard } from '../model/cards.js'
import type { ZarkCityProjectedState } from '../model/gameState.js'

// A hypothetical game knows the board, the discard pile, the starting cards still to be
// laid and the hands it was shown; every other card is dealt at random into the hidden hands and the
// draw pile. Hidden bids are made at random.
export class ZarkCityGameExploration implements GameExploration<ZarkCityProjectedState> {
    createFromCanonicalState(state: ZarkCityProjectedState): ZarkCityProjectedState {
        return structuredClone(state)
    }

    createFromProjectedState({
        state,
        random
    }: ExplorationPopulation<ZarkCityProjectedState>): ZarkCityProjectedState {
        const result = structuredClone(state)
        const onBoard = new Set(result.board.territories.map((territory) => territory.cardId))
        const seen = new Set<number>([
            ...onBoard,
            ...result.discard,
            ...result.factions.flatMap((faction) => faction.hand ?? faction.starter ?? [])
        ])
        const unseen = ALL_CARDS.filter((cardId) => !seen.has(cardId))
        shuffle(unseen, random)
        for (const faction of result.factions) {
            if (faction.hand !== undefined) continue
            const known = faction.starter === undefined ? [] : [faction.starter]
            faction.hand = [...known, ...unseen.splice(0, faction.handCount - known.length)]
            if (faction.hasBid && faction.bid === undefined) {
                faction.bid = faction.hand.find(isNumberCard)
            }
        }
        result.deck = { items: unseen, remaining: unseen.length }
        return result
    }
}
