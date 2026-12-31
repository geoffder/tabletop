import {
    assertExists,
    DrawBag,
    GameResult,
    GameState,
    HydratableGameState,
    HydratedDrawBag,
    HydratedTurnManager,
    type PrngState,
    Visibility
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { MachineState } from '../definition/states.js'
import { type CardId, CardId as CardIdSchema, type Emblem, EMBLEMS, emblemOf } from './cards.js'
import {
    distanceBetween,
    distancesFrom,
    emblemAt,
    EMBLEM_SPACES,
    type LineId,
    LineId as LineIdSchema,
    type MapSpace,
    type PointId,
    PointId as PointIdSchema,
    type SpaceId
} from './geometry.js'
import { fewestNewWalls, linesAlong, type MarchTarget } from './march.js'
import { compensationDue, countsByEmblem, emblemsDue } from './occupation.js'
import { AlexandrosPlayerState, type Guard, HydratedAlexandrosPlayerState } from './playerState.js'
import { type Province, type ProvinceMap, provincesWithin } from './provinces.js'

export const DARK_WALLS = 65
export const RED_WALLS = 10
export const WALL_COUNT = DARK_WALLS + RED_WALLS
export const MARKET_SIZE = 2
export const ACTIONS_PER_TURN = 2
export const WINNING_SCORE = 100

// The cards face up beside the map, each in its place; a place is empty from the moment its card
// is taken until the turn ends.
export type Market = Type.Static<typeof Market>
export const Market = Type.Array(Type.Union([CardIdSchema, Type.Null()]), {
    minItems: MARKET_SIZE,
    maxItems: MARKET_SIZE
})

export type AlexandrosGameState = Type.Static<typeof AlexandrosGameState>
export const AlexandrosGameState = Type.Object({
    ...Type.Omit(GameState, ['players', 'machineState']).properties,
    players: Type.Array(AlexandrosPlayerState, { minItems: 2, maxItems: 4 }),
    machineState: Type.Enum(MachineState),
    alexander: PointIdSchema,
    // In the order they were built, so those past the dark ones are red.
    walls: Type.Array(LineIdSchema, { maxItems: WALL_COUNT }),
    market: Market,
    deck: DrawBag(CardIdSchema),
    discard: Type.Array(CardIdSchema),
    actionsLeft: Type.Integer({ minimum: 0, maximum: ACTIONS_PER_TURN }),
    hasLevied: Type.Boolean()
})

export const AlexandrosGameStateValidator = Compile(AlexandrosGameState)
export const AlexandrosProjectedState = Visibility.createProjectionSchema(AlexandrosGameState)
export type AlexandrosProjectedState = Type.Static<typeof AlexandrosProjectedState>
const AlexandrosProjectedStateValidator = Compile(AlexandrosProjectedState)

const Deck = DrawBag(CardIdSchema)
const DeckValidator = Compile(Deck)

export class HydratedDeck extends HydratedDrawBag<CardId, typeof Deck> {
    constructor(data: Type.Static<typeof Deck>) {
        super(data, DeckValidator)
    }

    // The deck exhausted, the discards become the new one.
    refill(cardIds: readonly CardId[]) {
        this.items = [...cardIds]
        this.remaining = cardIds.length
    }
}

// The guards standing in a province, all of one player.
export type Garrison = { playerId: string; guards: readonly Guard[] }

export type ProvinceTax = { provinceId: SpaceId; guardSpaceId: SpaceId; value: number }

export enum EndReason {
    RedWalls = 'redWalls',
    Score = 'score',
    NoMarch = 'noMarch'
}

export class HydratedAlexandrosGameState
    extends HydratableGameState<typeof AlexandrosProjectedState, HydratedAlexandrosPlayerState>
    implements AlexandrosProjectedState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedAlexandrosPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare alexander: PointId
    declare walls: LineId[]
    declare market: Market
    declare deck: HydratedDeck
    declare discard: CardId[]
    declare actionsLeft: number
    declare hasLevied: boolean

    constructor(data: AlexandrosProjectedState) {
        super(data, AlexandrosProjectedStateValidator)
        this.players = data.players.map((player) => new HydratedAlexandrosPlayerState(player))
        this.deck = new HydratedDeck(data.deck)
    }

    wallsLeft(): number {
        return WALL_COUNT - this.walls.length
    }

    darkWallsLeft(): number {
        return Math.max(0, DARK_WALLS - this.walls.length)
    }

    usedRedWalls(): boolean {
        return this.walls.length > DARK_WALLS
    }

    provinceMap(): ProvinceMap {
        return provincesWithin(new Set(this.walls))
    }

    guardAt(spaceId: SpaceId): { playerId: string; guard: Guard } | undefined {
        for (const { playerId, guards } of this.players) {
            const guard = guards.find((candidate) => candidate.spaceId === spaceId)
            if (guard) return { playerId, guard }
        }
        return undefined
    }

    garrisonOf(province: Province): Garrison | undefined {
        for (const { playerId, guards } of this.players) {
            const inside = guards.filter((guard) => province.spaces.includes(guard.spaceId))
            if (inside.length > 0) return { playerId, guards: inside }
        }
        return undefined
    }

    // Marching

    // Free: no wall on any side and nobody standing on it. Alexander stands on a corner, so every
    // space around that corner has him on it.
    isFree(space: MapSpace, walls: ReadonlySet<LineId>, guarded: ReadonlySet<SpaceId>): boolean {
        return (
            !space.points.includes(this.alexander) &&
            !guarded.has(space.id) &&
            !space.lines.some((line) => walls.has(line))
        )
    }

    private freeSpaces(): MapSpace[] {
        const walls = new Set(this.walls)
        const guarded = new Set(
            this.players.flatMap((player) => player.guards.map((guard) => guard.spaceId))
        )
        return EMBLEM_SPACES.filter((space) => this.isFree(space, walls, guarded))
    }

    // The nearest free spaces with an emblem that the walls left can reach.
    marchTargets(emblem: Emblem, free: readonly MapSpace[] = this.freeSpaces()): MarchTarget[] {
        const walls = new Set(this.walls)
        const distances = distancesFrom(this.alexander)
        const away = (point: PointId) => distances.get(point) ?? Infinity
        const spaces = free
            .filter((space) => space.emblem === emblem)
            .map((space) => ({ space, distance: Math.min(...space.points.map(away)) }))
            .sort((a, b) => a.distance - b.distance)
        const reachable = (point: PointId) =>
            away(point) <= this.wallsLeft() ||
            fewestNewWalls(this.alexander, point, walls) <= this.wallsLeft()
        const targets: MarchTarget[] = []
        let nearest: number | undefined
        for (const { space, distance } of spaces) {
            if (nearest !== undefined && distance > nearest) break
            const points = space.points.filter(reachable)
            if (points.length === 0) continue
            nearest = distance
            targets.push({ spaceId: space.id, points })
        }
        return targets
    }

    // The emblems a face-up card can lead Alexander to: its own, or any at all once no free space
    // has its own.
    emblemsLedToBy(cardId: CardId): Emblem[] {
        const free = this.freeSpaces()
        const own = emblemOf(cardId)
        if (this.marchTargets(own, free).length > 0) return [own]
        return EMBLEMS.filter((emblem) => this.marchTargets(emblem, free).length > 0)
    }

    isFaceUp(cardId: CardId): boolean {
        return this.market.includes(cardId)
    }

    // Where a card may send Alexander. Only a face-up card can stand for another emblem.
    targetsFor(cardId: CardId): MarchTarget[] {
        const emblems = this.isFaceUp(cardId) ? this.emblemsLedToBy(cardId) : [emblemOf(cardId)]
        const free = this.freeSpaces()
        return emblems.flatMap((emblem) => this.marchTargets(emblem, free))
    }

    // The walls a march would add, or nothing if the route is not one of the shortest or needs
    // more walls than are left.
    newWallsOf(route: readonly PointId[]): LineId[] | undefined {
        const from = route[0]
        const to = route[route.length - 1]
        if (from !== this.alexander || to === undefined || to === from) return undefined
        const lines = linesAlong(route)
        if (lines === undefined || lines.length !== distanceBetween(from, to)) return undefined
        const walls = new Set(this.walls)
        const added = lines.filter((line) => !walls.has(line))
        return added.length <= this.wallsLeft() ? added : undefined
    }

    // Whether Alexander can go anywhere at all with the cards a player may use.
    canMarch(playerId: string): boolean {
        const player = this.getPlayerState(playerId)
        if (this.market.some((cardId) => cardId !== null && this.targetsFor(cardId).length > 0)) {
            return true
        }
        return (
            player.handCount > 0 && EMBLEMS.some((emblem) => this.marchTargets(emblem).length > 0)
        )
    }

    // Cards

    drawableCount(): number {
        return this.deck.count() + this.discard.length
    }

    // The discards are shuffled into a new deck once it has run out.
    drawCard(): CardId {
        if (this.deck.isEmpty()) {
            this.deck.refill(this.discard)
            this.discard = []
            this.deck.shuffle(this.getProtectedPrng().random)
        }
        return this.deck.draw()
    }

    hasMarketGap(): boolean {
        return this.market.includes(null) && this.drawableCount() > 0
    }

    fillMarket(): CardId[] {
        const turnedUp: CardId[] = []
        this.market = this.market.map((cardId) => {
            if (cardId !== null || this.drawableCount() === 0) return cardId
            const next = this.drawCard()
            turnedUp.push(next)
            return next
        })
        return turnedUp
    }

    takeFromMarket(cardId: CardId) {
        this.market = this.market.map((candidate) => (candidate === cardId ? null : candidate))
    }

    // Provinces

    // Whether a player may take a province with guards on these spaces and these cards.
    canOccupy(
        playerId: string,
        guardSpaceIds: readonly SpaceId[],
        cardIds: readonly CardId[],
        compensation: readonly CardId[]
    ): boolean {
        const [first] = guardSpaceIds
        if (first === undefined || guardSpaceIds.some((id) => emblemAt(id) === undefined)) {
            return false
        }
        if (new Set(guardSpaceIds).size !== guardSpaceIds.length) return false
        const player = this.getPlayerState(playerId)
        if (guardSpaceIds.length > player.guardsInSupply().length) return false
        const province = this.provinceMap().provinceOf(first)
        if (!guardSpaceIds.every((id) => province.emblemSpaces.includes(id))) return false
        const garrison = this.garrisonOf(province)
        if (garrison?.playerId === playerId) return false

        const ousted = garrison?.guards.map((guard) => guard.spaceId) ?? []
        const due = countsByEmblem(emblemsDue(province.emblemSpaces, ousted, guardSpaceIds))
        const paid = countsByEmblem(cardIds.map(emblemOf))
        if (due.size !== paid.size || ![...due].every(([key, n]) => paid.get(key) === n)) {
            return false
        }
        if (!player.holds(cardIds)) return false
        const owed = garrison ? compensationDue(cardIds.length, this.numPlayers) : 0
        return (
            compensation.length === owed &&
            new Set(compensation).size === owed &&
            compensation.every((cardId) => cardIds.includes(cardId))
        )
    }

    // What a player's provinces with a single guard are worth.
    taxesOf(playerId: string, map: ProvinceMap = this.provinceMap()): ProvinceTax[] {
        const { guards } = this.getPlayerState(playerId)
        const provinces = guards.map((guard) => ({
            guard,
            province: map.provinceOf(guard.spaceId)
        }))
        return provinces.flatMap(({ guard, province }) => {
            const alone = provinces.filter((other) => other.province === province).length === 1
            if (!alone) return []
            return [{ provinceId: province.id, guardSpaceId: guard.spaceId, value: province.value }]
        })
    }

    incomeOf(playerId: string, map: ProvinceMap = this.provinceMap()): number {
        return this.taxesOf(playerId, map).reduce((total, tax) => total + tax.value, 0)
    }

    // The emblems that levy taxes for a player: those their guards stand on.
    levyEmblems(playerId: string): Emblem[] {
        const guarded = this.getPlayerState(playerId).guards.flatMap(
            (guard) => emblemAt(guard.spaceId) ?? []
        )
        return EMBLEMS.filter((emblem) => guarded.includes(emblem))
    }

    canLevyWith(playerId: string, cardId: CardId): boolean {
        return !this.hasLevied && this.levyEmblems(playerId).includes(emblemOf(cardId))
    }

    canLevy(playerId: string): boolean {
        const { hand } = this.getPlayerState(playerId)
        assertExists(hand, 'Only a player who sees their hand is asked')
        return hand.some((cardId) => this.canLevyWith(playerId, cardId))
    }

    // Ending

    endReason(): EndReason {
        if (this.players.some((player) => player.score >= WINNING_SCORE)) return EndReason.Score
        return this.usedRedWalls() ? EndReason.RedWalls : EndReason.NoMarch
    }

    // The most points win; the rules break no tie, so players level at the top share the win.
    finish() {
        const best = Math.max(...this.players.map((player) => player.score))
        this.winningPlayerIds = this.players
            .filter((player) => player.score === best)
            .map((player) => player.playerId)
        this.result = this.winningPlayerIds.length > 1 ? GameResult.Draw : GameResult.Win
    }
}
