import { GameVisibility, TitleTag, type GameInfo } from '@tabletop/common'
import { GAME_VERSION } from './version.js'
import { GnosticaConfigurator } from './config.js'
import { GnosticaPreferenceDefinition } from './preferences.js'

export const GnosticaInfo: GameInfo = {
    id: 'gnostica',
    metadata: {
        name: 'Gnostica',
        bggId: 4325,
        designer: 'John Cooper, Kory Heath, Kristin Matherly, Jacob Davenport',
        publisher: { name: 'Looney Labs', url: 'https://www.looneylabs.com/' },
        description:
            'Gnostica is a territory war played on a board of tarot cards with Looney Pyramids. Every card has a power: activate a card your pyramids stand on, or play one from your hand, to create, move, grow and attack pyramids and territory alike. Call a challenge when you think you can hold nine points of territory through your next turn.',
        year: '2001',
        minPlayers: 2,
        maxPlayers: 6,
        defaultPlayerCount: 4,
        version: GAME_VERSION,
        hasScores: false,
        tags: [TitleTag.Abstract],
        beta: true,
        visibility: GameVisibility.Public
    },
    configurator: new GnosticaConfigurator(),
    preferences: GnosticaPreferenceDefinition
}
