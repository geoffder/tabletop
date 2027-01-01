import { assert, assertExists, type GameConfig } from '@tabletop/common'
import { type Card, commonHand, isCunningCard, type CunningCard } from '../../model/cards.js'
import {
    Faction,
    FACTIONS,
    type FollowerId,
    factionOf,
    followersFor
} from '../../model/factions.js'
import {
    KingIsDeadGameStateValidator,
    type KingIsDeadProjectedState
} from '../../model/gameState.js'
import { type Region, REGIONS } from '../../model/map.js'
import type { Struggle } from '../../model/struggles.js'
import { MachineState } from '../states.js'
import { createGame, playerIdsFor, startGame } from './playthrough.js'

// Followers by their faction's first letter: 'SSW' is two Scots and one Welsh.
export type Crowd = string

const LETTERS: Record<string, Faction> = {
    S: Faction.Scottish,
    W: Faction.Welsh,
    E: Faction.English
}

export type Seat = { court?: Crowd; cunning?: CunningCard[]; played?: Card[]; latestPlay?: number }

// A started game rearranged: who stands where, what each seat has played, and which regions are
// decided. Regions not named stand empty, and followers not placed are in the supply.
export function position({
    seats,
    followers = {},
    struggles = [],
    undecided,
    negotiated = [],
    config = {}
}: {
    seats: Seat[]
    followers?: Partial<Record<Region, Crowd>>
    struggles?: Struggle[]
    undecided?: Region[]
    negotiated?: Region[]
    config?: GameConfig
}) {
    const playerIds = playerIdsFor(seats.length)
    const started = startGame(createGame(playerIds, config), undefined, playerIds)
    const pool: FollowerId[] = followersFor(seats.length)
    const gather = (crowd: Crowd = ''): FollowerId[] =>
        [...crowd].map((letter) => {
            const index = pool.findIndex((id) => factionOf(id) === LETTERS[letter])
            const [follower] = pool.splice(index, 1)
            assert(index >= 0, `Another ${letter} is left`)
            assertExists(follower, 'A follower is left')
            return follower
        })
    const state = structuredClone(started.state)
    for (const region of REGIONS) state.followers[region] = gather(followers[region])
    const decided = struggles.map(({ region }) => region)
    state.undecided = undecided ?? REGIONS.filter((region) => !decided.includes(region))
    state.struggles = struggles
    state.negotiated = negotiated
    let plays = 0
    state.players = state.players.map((player, seat) => {
        const { court, cunning = [], played = [], latestPlay } = seats[seat] ?? {}
        const hand = commonHand(config.cunningActions === true)
        for (const card of played.filter((each) => !isCunningCard(each))) {
            const index = hand.findIndex((held) => held === card)
            assert(index >= 0, `${card} was there to play`)
            hand.splice(index, 1)
        }
        plays += played.length
        return {
            ...player,
            court: gather(court),
            hand,
            cunning,
            played,
            ...(played.length > 0 ? { latestPlay: latestPlay ?? plays } : {})
        }
    })
    state.machineState = MachineState.TakingTurn
    assert(KingIsDeadGameStateValidator.Check(state), 'The position is canonical')
    const arranged: KingIsDeadProjectedState = state
    return { game: started.game, state: arranged }
}

// Who stands in a region, as a crowd in the factions' order.
export function crowdIn(state: KingIsDeadProjectedState, region: Region): Crowd {
    return crowdOf(state.followers[region])
}

export function crowdOf(followerIds: readonly FollowerId[]): Crowd {
    return FACTIONS.flatMap((faction) =>
        followerIds
            .filter((id) => factionOf(id) === faction)
            .map(() => Object.keys(LETTERS).find((letter) => LETTERS[letter] === faction))
    ).join('')
}
