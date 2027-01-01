import {
    assertExists,
    GameResult,
    GameState,
    HydratableGameState,
    HydratedTurnManager,
    type PrngState,
    Visibility
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { MachineState } from '../definition/states.js'
import { ActionCard, type Card, CunningCard } from './cards.js'
import { type Board, type Effect, effectsOf } from './effects.js'
import { countFactions, type FactionCounts, FollowerId, followersFor } from './factions.js'
import { Region, REGIONS } from './map.js'
import {
    asFactionTransfer,
    type Move,
    type Place,
    SUPPLY,
    Transfer,
    transfersKey,
    undoes
} from './places.js'
import { HydratedKingIsDeadPlayerState, KingIsDeadPlayerState } from './playerState.js'
import { EndReason, RevealedPlot, type Standing, standingOf } from './standing.js'
import { INSTABILITY_LIMIT, type Outcome, outcomeFor, Struggle, UNSTABLE } from './struggles.js'

// The cards that may not simply be undone by the same card.
export type SwapCard = Type.Static<typeof SwapCard>
export const SwapCard = Type.Union([
    Type.Literal(ActionCard.Manoeuvre),
    Type.Literal(ActionCard.Outmanoeuvre)
])

export type LatestSwap = Type.Static<typeof LatestSwap>
export const LatestSwap = Type.Object({
    card: SwapCard,
    playerId: Type.String(),
    transfers: Type.Array(Transfer, { minItems: 1 })
})

const FollowerIds = Type.Array(FollowerId)
const RegionList = Type.Array(Type.Enum(Region), { maxItems: REGIONS.length })

export type FollowersByRegion = Type.Static<typeof FollowersByRegion>
export const FollowersByRegion = Type.Object({
    [Region.Moray]: FollowerIds,
    [Region.Strathclyde]: FollowerIds,
    [Region.Lancaster]: FollowerIds,
    [Region.Northumbria]: FollowerIds,
    [Region.Gwynedd]: FollowerIds,
    [Region.Warwick]: FollowerIds,
    [Region.Essex]: FollowerIds,
    [Region.Devon]: FollowerIds
})

export type KingIsDeadGameState = Type.Static<typeof KingIsDeadGameState>
export const KingIsDeadGameState = Type.Object({
    ...Type.Omit(GameState, ['players', 'machineState']).properties,
    // In the order they sit, so with four the partners are two places apart.
    players: Type.Array(KingIsDeadPlayerState, { minItems: 2, maxItems: 4 }),
    machineState: Type.Enum(MachineState),
    followers: FollowersByRegion,
    // The regions still to be decided, the contested one first.
    undecided: RegionList,
    // Those of them whose place in that order is fixed by a negotiation disc.
    negotiated: RegionList,
    struggles: Type.Array(Struggle, { maxItems: REGIONS.length }),
    // Who has passed since the last card was played or struggle resolved, those with no cards
    // left among them.
    passedPlayerIds: Type.Array(Type.String()),
    // Kept while the last card played was a swap that another player may not undo.
    latestSwap: Type.Optional(LatestSwap),
    plot: Type.Optional(RevealedPlot)
})

export const KingIsDeadGameStateValidator = Compile(KingIsDeadGameState)
export const KingIsDeadProjectedState = Visibility.createProjectionSchema(KingIsDeadGameState)
export type KingIsDeadProjectedState = Type.Static<typeof KingIsDeadProjectedState>
const KingIsDeadProjectedStateValidator = Compile(KingIsDeadProjectedState)

// Two regions trading places in the order, and the one whose place is then fixed.
type Trade = { one: Region; other: Region; fixed: Region }

export class HydratedKingIsDeadGameState
    extends HydratableGameState<typeof KingIsDeadProjectedState, HydratedKingIsDeadPlayerState>
    implements KingIsDeadProjectedState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedKingIsDeadPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare followers: FollowersByRegion
    declare undecided: Region[]
    declare negotiated: Region[]
    declare struggles: Struggle[]
    declare passedPlayerIds: string[]
    declare latestSwap?: LatestSwap
    declare plot?: RevealedPlot

    constructor(data: KingIsDeadProjectedState) {
        super(data, KingIsDeadProjectedStateValidator)
        this.players = data.players.map((player) => new HydratedKingIsDeadPlayerState(player))
    }

    // Followers

    supply(): FollowerId[] {
        const placed = new Set([
            ...REGIONS.flatMap((region) => this.followers[region]),
            ...this.players.flatMap((player) => player.court)
        ])
        return followersFor(this.numPlayers).filter((id) => !placed.has(id))
    }

    regionOf(followerId: FollowerId): Region | undefined {
        return REGIONS.find((region) => this.followers[region].includes(followerId))
    }

    private placeOf(followerId: FollowerId): Place | undefined {
        return (
            this.regionOf(followerId) ?? (this.supply().includes(followerId) ? SUPPLY : undefined)
        )
    }

    private take(followerId: FollowerId, from: Place) {
        if (from === SUPPLY) return
        this.followers[from] = this.followers[from].filter((id) => id !== followerId)
    }

    summon(playerId: string, followerId: FollowerId): Region {
        const region = this.regionOf(followerId)
        assertExists(region, 'Only a follower on the map can be summoned')
        this.take(followerId, region)
        this.getPlayerState(playerId).court.push(followerId)
        return region
    }

    hasFollowersOnMap(): boolean {
        return REGIONS.some((region) => this.followers[region].length > 0)
    }

    carryOut(transfers: readonly Transfer[]) {
        for (const { followerId, from, to } of transfers) {
            this.take(followerId, from)
            if (to !== SUPPLY) this.followers[to].push(followerId)
        }
    }

    // Each move with the place its follower leaves, one after another, or nothing if a follower is
    // in nobody's reach.
    private traced(moves: readonly Move[]): Transfer[] | undefined {
        const places = new Map<FollowerId, Place>()
        const transfers: Transfer[] = []
        for (const { followerId, to } of moves) {
            const from = places.get(followerId) ?? this.placeOf(followerId)
            if (from === undefined || from === to) return undefined
            places.set(followerId, to)
            transfers.push({ followerId, from, to })
        }
        return transfers
    }

    // Regions

    outcomeOf(region: Region): Outcome | undefined {
        return this.struggles.find((struggle) => struggle.region === region)?.outcome
    }

    isUndecided(region: Region): boolean {
        return this.undecided.includes(region)
    }

    // Which faction a struggle would leave in control there now.
    leaderIn(region: Region): Outcome {
        return outcomeFor(countFactions(this.followers[region]))
    }

    unstableCount(): number {
        return this.struggles.filter(({ outcome }) => outcome === UNSTABLE).length
    }

    resolveStruggle(): { region: Region; outcome: Outcome; counts: FactionCounts } {
        const [region] = this.undecided
        assertExists(region, 'A region is still to be decided')
        const outcome = this.leaderIn(region)
        const counts = countFactions(this.followers[region])
        this.struggles.push({ region, outcome })
        this.undecided = this.undecided.slice(1)
        this.negotiated = this.negotiated.filter((fixed) => fixed !== region)
        this.followers[region] = []
        this.passedPlayerIds = []
        return { region, outcome, counts }
    }

    // Whether the struggle about to be resolved decides the game.
    isLastStruggle(): boolean {
        const [region] = this.undecided
        return (
            region !== undefined &&
            (this.undecided.length === 1 ||
                (this.leaderIn(region) === UNSTABLE &&
                    this.unstableCount() + 1 >= INSTABILITY_LIMIT))
        )
    }

    // Cards

    cardsPlayed(): number {
        return this.players.reduce((total, player) => total + player.played.length, 0)
    }

    playableCards(playerId: string): Card[] {
        const player = this.getPlayerState(playerId)
        return [
            ...player.hand,
            ...player.knownCunning().filter((card) => card !== CunningCard.Plot)
        ]
    }

    // Lays a card on its player's pile, and keeps a swap that the next player may not undo.
    notePlay(playerId: string, card: Card, effect: Card, transfers: readonly Transfer[]) {
        this.getPlayerState(playerId).play(card, this.cardsPlayed() + 1)
        this.passedPlayerIds = []
        const swaps = effect === ActionCard.Manoeuvre || effect === ActionCard.Outmanoeuvre
        if (swaps && transfers.length > 0) {
            this.latestSwap = { card: effect, playerId, transfers: [...transfers] }
        } else {
            delete this.latestSwap
        }
    }

    // The players whose latest card a spy could copy.
    spiedPlayerIds(spyId: string): string[] {
        return this.players
            .filter((player) => player.playerId !== spyId && player.topCard() !== undefined)
            .map((player) => player.playerId)
    }

    private board(): Board {
        const { followers } = this
        return {
            open: this.undecided,
            followers: {
                [Region.Moray]: countFactions(followers.moray),
                [Region.Strathclyde]: countFactions(followers.strathclyde),
                [Region.Lancaster]: countFactions(followers.lancaster),
                [Region.Northumbria]: countFactions(followers.northumbria),
                [Region.Gwynedd]: countFactions(followers.gwynedd),
                [Region.Warwick]: countFactions(followers.warwick),
                [Region.Essex]: countFactions(followers.essex),
                [Region.Devon]: countFactions(followers.devon)
            },
            supply: countFactions(this.supply()),
            controls: (region, faction) => this.outcomeOf(region) === faction
        }
    }

    // Every way a player may carry out a card that moves followers; none when it can do nothing.
    effectsFor(playerId: string, card: Card): Effect[] {
        return effectsOf(card, this.board(), (effect) =>
            this.undoesLatestSwap(playerId, card, effect)
        )
    }

    private undoesLatestSwap(playerId: string, card: Card, effect: Effect): boolean {
        const latest = this.latestSwap
        return (
            latest !== undefined &&
            latest.card === card &&
            latest.playerId !== playerId &&
            undoes(latest.transfers.map(asFactionTransfer), effect)
        )
    }

    // Moves as transfers, if together they carry out the card as far as it can be.
    transfersOf(playerId: string, card: Card, moves: readonly Move[]): Transfer[] | undefined {
        const transfers = this.traced(moves)
        if (transfers === undefined) return undefined
        const effects = this.effectsFor(playerId, card)
        if (effects.length === 0) return transfers.length === 0 ? transfers : undefined
        const key = transfersKey(transfers.map(asFactionTransfer))
        return effects.some((effect) => transfersKey(effect) === key) ? transfers : undefined
    }

    // The regions whose places in the order can still be swapped.
    negotiableRegions(): Region[] {
        const open = this.undecided.filter((region) => !this.negotiated.includes(region))
        return open.length < 2 ? [] : open
    }

    canNegotiate({ one, other, fixed }: Trade): boolean {
        const open = this.negotiableRegions()
        return (
            one !== other &&
            open.includes(one) &&
            open.includes(other) &&
            (fixed === one || fixed === other)
        )
    }

    negotiate({ one, other, fixed }: Trade) {
        this.undecided = this.undecided.map((region) =>
            region === one ? other : region === other ? one : region
        )
        this.negotiated.push(fixed)
    }

    // Turns

    hasCards(playerId: string): boolean {
        return this.getPlayerState(playerId).cardsLeft() > 0
    }

    // Partners sit opposite each other when four play; otherwise everyone plays alone.
    teamOf(playerId: string): [string, ...string[]] {
        const order = this.turnManager.turnOrder
        const seat = order.indexOf(playerId)
        const partner = order.length === 4 ? order[(seat + 2) % 4] : undefined
        return partner === undefined ? [playerId] : [playerId, partner]
    }

    // Ending

    endReason(): EndReason | undefined {
        if (this.unstableCount() >= INSTABILITY_LIMIT) return EndReason.Invasion
        return this.undecided.length === 0 ? EndReason.Coronation : undefined
    }

    // Who wins, by what, once the game has ended.
    standing(plotterId = this.plot?.playerId): Standing {
        const reason = this.endReason()
        assertExists(reason, 'The game has not ended')
        const partnerships = this.turnManager.turnOrder
            .map((playerId) => this.teamOf(playerId))
            .filter((team, seat, all) => all.findIndex(([first]) => team.includes(first)) === seat)
        const teams = partnerships.map((team) =>
            team.map((playerId) => {
                const player = this.getPlayerState(playerId)
                return {
                    playerId,
                    court: player.courtCounts(),
                    cardsLeft: player.cardsLeft(),
                    latestPlay: player.latestPlay
                }
            })
        )
        return standingOf(reason, { struggles: this.struggles, teams, plotterId })
    }

    finish() {
        const plotter = this.players.find((player) =>
            player.knownCunning().includes(CunningCard.Plot)
        )
        const { plot, winners } = this.standing(plotter?.playerId)
        if (plot) this.plot = plot
        this.winningPlayerIds = winners.flatMap((team) => team.map(({ playerId }) => playerId))
        this.result = winners.length > 1 ? GameResult.Draw : GameResult.Win
    }
}
