import { shuffle, type ExplorationPopulation, type GameExploration } from '@tabletop/common'
import { ALL_CARDS, isNumberCard } from '../model/cards.js'
import type { ZarkCityProjectedState } from '../model/gameState.js'

// A hypothetical game knows the board, the discard pile, the cards shown for first place and
// the hands it was shown; every other card is dealt at random into the hidden hands and the
// draw pile. Hidden choices for first place are left unmade.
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
        const shownInHand = (shown: number[]) => shown.filter((cardId) => !onBoard.has(cardId))
        const seen = new Set<number>([
            ...onBoard,
            ...result.discard,
            ...result.factions.flatMap((faction) => faction.hand ?? shownInHand(faction.shown))
        ])
        const unseen = ALL_CARDS.filter((cardId) => !seen.has(cardId))
        shuffle(unseen, random)
        for (const faction of result.factions) {
            if (faction.hand !== undefined) continue
            const known = [...new Set(shownInHand(faction.shown))]
            faction.hand = [...known, ...unseen.splice(0, faction.handCount - known.length)]
            if (faction.hasBid && faction.bid === undefined) {
                faction.bid = faction.hand.find(
                    (cardId) => isNumberCard(cardId) && !faction.shown.includes(cardId)
                )
            }
        }
        result.deck = { items: unseen, remaining: unseen.length }
        return result
    }
}
