import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'

// The coins on the cards drawn larger, as a share of their settled size: the view menu's slider
// runs from `min` to `max` in steps of `step`. Up to 1.8 while the sizes are tried: past 1.5 three
// large pyramids on a card may crowd one another and reach off it.
export const COIN_SIZE_RANGE = { min: 1, max: 1.8, step: 0.05 } as const

export const GnosticaPreferences = Type.Object(
    {
        // Looked at from straight above instead of from the near side of the table.
        flatBoard: Type.Boolean(),
        // Square tiles in place of tarot-shaped cards, for a more compact board.
        squareCards: Type.Boolean(),
        // The table seen from a quarter round, its long way across the screen turned upright.
        turnedBoard: Type.Boolean(),
        // Plain faces with the powers' icons in place of the tarot art.
        plainFaces: Type.Boolean(),
        // The plain faces dark, their drawing pale and a pale line round their edge.
        darkFaces: Type.Boolean(),
        // A name banner in the style of the art's own on the pip cards, whose art has none.
        pipNames: Type.Boolean(),
        // The minor cards' numbers in their corners on the tarot art, as a playing card's index,
        // so a card's value reads at a glance without knowing the deck.
        cornerIndices: Type.Boolean(),
        // On the plain faces, the card washed in its suit's colour (the majors' plum).
        colourWash: Type.Boolean(),
        // The coins on the cards drawn flat, without the edge that makes them thick.
        flatCoins: Type.Boolean(),
        // The coins on the cards drawn larger than their settled size (COIN_SIZE_RANGE).
        coinSize: Type.Number({ minimum: COIN_SIZE_RANGE.min, maximum: COIN_SIZE_RANGE.max }),
        // The turns since the viewer's own marked on the board in each colour.
        recentTurns: Type.Boolean(),
        // A power's targets offered at once, every pyramid and territory the viewer's minions
        // reach, the minion acting picked for them; otherwise the minion is chosen first.
        autoMinions: Type.Boolean()
    },
    { additionalProperties: false }
)

export const GnosticaPreferenceDefinition = {
    title: {
        schema: GnosticaPreferences,
        defaults: {
            flatBoard: false,
            squareCards: false,
            turnedBoard: false,
            plainFaces: false,
            darkFaces: false,
            pipNames: true,
            cornerIndices: false,
            colourWash: false,
            flatCoins: false,
            coinSize: 1,
            recentTurns: true,
            autoMinions: false
        },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof GnosticaPreferences>
