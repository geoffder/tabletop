import { type GameInfo, GameVisibility, TitleTag } from '@tabletop/common'
import { AlexandrosPreferenceDefinition } from './preferences.js'
import { GAME_VERSION } from './version.js'

export const AlexandrosInfo: GameInfo = {
    id: 'alexandros',
    metadata: {
        name: 'Satrapies',
        designer: 'Leo Colovini',
        description:
            'Wherever Alexander marches, he leaves a wall behind him, and the walls cut his empire into provinces. Choose the card that sends him on, close off land with much open country and few emblems, post a guard to govern it and levy taxes before a rival cuts it in two or takes it from you. Played by the rules of Alexandros, by Leo Colovini, on a map of its own.',
        year: '2003',
        minPlayers: 2,
        maxPlayers: 4,
        defaultPlayerCount: 3,
        version: GAME_VERSION,
        hasScores: true,
        tags: [TitleTag.General],
        beta: true,
        visibility: GameVisibility.Alpha
    },
    preferences: AlexandrosPreferenceDefinition
}
