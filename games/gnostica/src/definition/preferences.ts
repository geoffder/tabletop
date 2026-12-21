import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'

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
        // A name banner in the style of the art's own on the pip cards, whose art has none.
        pipNames: Type.Boolean(),
        // The coins on the cards drawn flat, without the edge that makes them thick.
        flatCoins: Type.Boolean(),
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
            pipNames: true,
            flatCoins: false,
            recentTurns: true,
            autoMinions: false
        },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof GnosticaPreferences>
