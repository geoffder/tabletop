import { type GameInfo, GameVisibility, TitleTag } from '@tabletop/common'
import { KingIsDeadConfigurator } from './gameConfig.js'
import { GAME_VERSION } from './version.js'

export const KingIsDeadInfo: GameInfo = {
    id: 'king-is-dead',
    metadata: {
        name: 'The King Is Dead',
        bggId: 319966,
        designer: 'Peer Sylvester',
        description:
            'The throne of Britain is empty, and Scots, Welsh and English struggle for it region by region. You have eight cards for the whole game to shift the balance, and every one you play calls a follower to your court and so weakens the faction you would be crowned by. Be the favourite of the strongest faction when the last region falls, unless the French arrive first. Two partnerships contend when four play.',
        year: '2020',
        minPlayers: 2,
        maxPlayers: 4,
        defaultPlayerCount: 3,
        version: GAME_VERSION,
        hasScores: false,
        tags: [TitleTag.General],
        beta: true,
        visibility: GameVisibility.Alpha
    },
    configurator: new KingIsDeadConfigurator()
}
