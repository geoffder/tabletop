import {
    assertExists,
    BaseGameInitializer,
    Color,
    type Game,
    type GameInitializer,
    HydratedTurnManager,
    Prng,
    shuffle,
    type StartingPositionAssignment,
    type UninitializedGameState
} from '@tabletop/common'
import { commonHand, CUNNING_CARDS, CUNNING_CARDS_PER_PLAYER } from '../model/cards.js'
import { type FollowerId, FACTIONS, factionOf, followersFor } from '../model/factions.js'
import {
    type FollowersByRegion,
    HydratedKingIsDeadGameState,
    type KingIsDeadGameState,
    type KingIsDeadProjectedState
} from '../model/gameState.js'
import { HOME_REGIONS, REGIONS } from '../model/map.js'
import { KingIsDeadColors } from './colors.js'
import { usesCunningActions } from './gameConfig.js'
import { MachineState } from './states.js'

const FOLLOWERS_PER_REGION = 4
const FOLLOWERS_AT_HOME = 2
const FOLLOWERS_AT_COURT = 2

export class KingIsDeadGameInitializer
    extends BaseGameInitializer<KingIsDeadProjectedState, HydratedKingIsDeadGameState>
    implements GameInitializer<KingIsDeadProjectedState, HydratedKingIsDeadGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedKingIsDeadGameState {
        const { random } = new Prng(state.prng)
        const turnManager = HydratedTurnManager.generate(
            game.players.map((player) => ({ playerId: player.id, color: Color.Gray })),
            random,
            assignment
        )
        turnManager.seriesKeeps = 'latest'

        // Courts and cards go by seat, so an assigned order moves only who sits where.
        const { atHome, bag } = this.sendHome(followersFor(game.players.length))
        shuffle(bag, random)
        const cunningActions = usesCunningActions(game.config)
        const cunning = cunningActions ? this.shuffledCunning(state) : []
        const players = turnManager.turnOrder.map((playerId, seat) => {
            const color = KingIsDeadColors[seat]
            assertExists(color, `Seat ${seat} has a colour`)
            return {
                playerId,
                color,
                court: bag.splice(0, FOLLOWERS_AT_COURT),
                hand: commonHand(cunningActions),
                cunning: cunning.splice(0, CUNNING_CARDS_PER_PLAYER),
                played: []
            }
        })

        const undecided = [...REGIONS]
        shuffle(undecided, random)
        const first = turnManager.turnOrder[0]
        assertExists(first, 'Someone sits in the first seat')
        turnManager.startTurn(first, 0)

        const gameState: KingIsDeadGameState = Object.assign(state, {
            players,
            turnManager,
            machineState: MachineState.TakingTurn,
            activePlayerIds: [first],
            followers: this.populate(atHome, bag),
            undecided,
            negotiated: [],
            struggles: [],
            passedPlayerIds: []
        })
        return new HydratedKingIsDeadGameState(gameState)
    }

    // Two of each faction's followers start at home; the rest go into the bag.
    private sendHome(followerIds: readonly FollowerId[]) {
        const atHome = FACTIONS.flatMap((faction) =>
            followerIds.filter((id) => factionOf(id) === faction).slice(0, FOLLOWERS_AT_HOME)
        )
        return { atHome, bag: followerIds.filter((id) => !atHome.includes(id)) }
    }

    private populate(atHome: readonly FollowerId[], bag: FollowerId[]): FollowersByRegion {
        const followers: FollowersByRegion = {
            moray: [],
            strathclyde: [],
            lancaster: [],
            northumbria: [],
            gwynedd: [],
            warwick: [],
            essex: [],
            devon: []
        }
        for (const id of atHome) followers[HOME_REGIONS[factionOf(id)]].push(id)
        for (const region of REGIONS) {
            followers[region].push(
                ...bag.splice(0, FOLLOWERS_PER_REGION - followers[region].length)
            )
        }
        return followers
    }

    private shuffledCunning(state: UninitializedGameState) {
        assertExists(state.protectedPrng, 'Dealing cunning actions needs protected randomness')
        const cards = [...CUNNING_CARDS]
        shuffle(cards, new Prng(state.protectedPrng).random)
        return cards
    }
}
