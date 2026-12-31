// Writes the positions the dev harness offers under Scenarios, one file each in ../src/scenarios.
// Games are played by a simple greedy player from a fixed seed, so every position is one play
// reaches and keeps the actions behind it. Three are then rearranged to show one decision.
// Build the logic package first: node scripts/build-scenarios.mjs
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ActionSource, GameEngine, PlayerStatus } from '@tabletop/common'
import { startingPositionFile } from '@tabletop/common/testing'
import {
    ActionType,
    AlexandrosRuntime,
    ALL_CARDS,
    cardsOf,
    cheapestShortestRoute,
    compensationDue,
    DARK_WALLS,
    Definition,
    Emblem,
    EMBLEM_SPACES,
    emblemAt,
    emblemOf,
    emblemsDue,
    HydratedAlexandrosGameState,
    LINES,
    MachineState,
    payFrom,
    provincesWithin,
    spaceOf
} from '@tabletop/alexandros'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'scenarios')
const NAMES = ['Alice', 'Bartholomew', 'Chen', 'Dimitra']
const engine = new GameEngine(AlexandrosRuntime)
const CREATED = new Date('2027-01-01T00:00:00Z')

function newGame(slug, players, seed) {
    const ids = NAMES.slice(0, players).map((_, index) => `player-${index + 1}`)
    const game = AlexandrosRuntime.initializer.initializeGame(
        {
            id: `scenario-${slug}`,
            typeId: 'alexandros',
            name: slug,
            ownerId: 'owner',
            config: {},
            players: ids.map((id, index) => ({
                id,
                name: NAMES[index],
                userId: index === 0 ? 'owner' : `other-${index}`,
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
    game.createdAt = CREATED
    const { startedGame, initialState } = engine.startGame(game, {
        masterSeed: String(seed).padStart(32, '0'),
        startingPositions: { playerIds: ids }
    })
    startedGame.startedAt = CREATED
    return { game: startedGame, state: initialState, actions: [] }
}

function play(table, fields) {
    const [playerId] = table.state.activePlayerIds
    const action = {
        id: `s${table.actions.length}`,
        gameId: table.game.id,
        source: ActionSource.User,
        playerId,
        createdAt: CREATED,
        ...fields
    }
    const { updatedState, processedActions } = engine.executeCanonicalAction({
        game: table.game,
        state: table.state,
        action
    })
    return {
        game: table.game,
        state: updatedState,
        actions: [...table.actions, ...processedActions]
    }
}

function occupations(state, playerId, map) {
    const player = state.getPlayerState(playerId)
    const supply = player.guardsInSupply().length
    return map.provinces.flatMap((province) => {
        const garrison = state.garrisonOf(province)
        if (garrison?.playerId === playerId || supply === 0) return []
        const ousted = garrison?.guards.map((guard) => guard.spaceId) ?? []
        return province.emblemSpaces.flatMap((space) => {
            const cardIds = payFrom(player.hand, emblemsDue(province.emblemSpaces, ousted, [space]))
            if (cardIds === undefined) return []
            const owed = garrison ? compensationDue(cardIds.length, state.numPlayers) : 0
            return [
                {
                    worth: province.value + (garrison ? province.value * 0.6 : 0) - cardIds.length,
                    value: province.value,
                    fields: {
                        type: ActionType.Occupy,
                        guardSpaceIds: [space],
                        cardIds,
                        compensation: cardIds.slice(0, owed)
                    }
                }
            ]
        })
    })
}

// How good land is to the player to act: their own taxes over their rivals', and the best province
// they could take or are a few cards short of.
function outlook(state, playerId, map) {
    const income = (id) => state.incomeOf(id, map)
    const rivals = state.players.filter((player) => player.playerId !== playerId)
    const ready = Math.max(0, ...occupations(state, playerId, map).map(({ worth }) => worth))
    const promising = Math.max(
        0,
        ...map.provinces
            .filter((province) => province.spaces.length < 26 && !state.garrisonOf(province))
            .map((province) => province.value - province.emblemSpaces.length * 1.5)
    )
    return (
        income(playerId) * 1.5 -
        rivals.reduce((sum, rival) => sum + income(rival.playerId), 0) / rivals.length +
        ready * 1.6 +
        promising * 0.7
    )
}

function march(table, fromHand = false) {
    const state = new HydratedAlexandrosGameState(table.state)
    const [playerId] = state.activePlayerIds
    const walls = new Set(state.walls)
    let best
    const cards = fromHand
        ? state.getPlayerState(playerId).hand
        : state.market.filter((card) => card !== null)
    for (const cardId of cards) {
        for (const { spaceId, points } of state.targetsFor(cardId)) {
            for (const point of points) {
                for (const price of [
                    (line) => (walls.has(line) ? 0 : 1),
                    (line) => (walls.has(line) ? 1 : 0),
                    (line) => line % 7
                ]) {
                    const { route } = cheapestShortestRoute(state.alexander, point, price)
                    const built = state.newWallsOf(route)
                    if (built === undefined) continue
                    const map = provincesWithin(new Set([...walls, ...built]))
                    const worth = outlook(state, playerId, map) - built.length * 0.05
                    if (best === undefined || worth > best.worth) {
                        best = { worth, cardId, spaceId, route }
                    }
                }
            }
        }
    }
    if (best === undefined) return march(table, true)
    const { cardId, spaceId, route } = best
    return play(table, {
        type: ActionType.March,
        cardId,
        spaceId,
        route,
        ...(!fromHand && state.drawableCount() > 0 ? { revealsInfo: true } : {})
    })
}

function act(table) {
    const state = new HydratedAlexandrosGameState(table.state)
    const [playerId] = state.activePlayerIds
    const player = state.getPlayerState(playerId)
    const map = state.provinceMap()
    const income = state.incomeOf(playerId, map)
    const best = Math.max(
        ...state.players.filter((p) => p !== player).map((p) => state.incomeOf(p.playerId, map))
    )
    const levy = player.hand.find((cardId) => state.canLevyWith(playerId, cardId))
    if (levy !== undefined && income >= 6 && income > best) {
        return play(table, { type: ActionType.LevyTaxes, cardId: levy })
    }
    const [offer] = occupations(state, playerId, map).toSorted((a, b) => b.worth - a.worth)
    if (offer && offer.value >= 4 && offer.worth > 1) return play(table, offer.fields)
    const poor = player.guards.find((guard) => map.provinceOf(guard.spaceId).value <= 1)
    if (poor && player.guardsInSupply().length === 0) {
        return play(table, { type: ActionType.RecallGuard, guardId: poor.id })
    }
    const wanted = state.market
        .filter((cardId) => cardId !== null)
        .find((cardId) => cardsOf(player.hand, emblemOf(cardId)).length < 2)
    if (wanted !== undefined && table.actions.length % 3 !== 0) {
        return play(table, { type: ActionType.TakeCard, cardId: wanted })
    }
    return play(table, { type: ActionType.DrawCard, revealsInfo: true })
}

function playUntil(table, reached) {
    let current = table
    for (let step = 0; step < 900; step++) {
        const state = new HydratedAlexandrosGameState(current.state)
        if (reached(state)) return current
        if (state.machineState === MachineState.EndOfGame) return undefined
        current = state.machineState === MachineState.Marching ? march(current) : act(current)
    }
    return undefined
}

function find(slug, players, reached) {
    for (let seed = 1; seed < 60; seed++) {
        const table = playUntil(newGame(slug, players, seed), reached)
        if (table) return table
    }
    throw Error(`No game reached ${slug}`)
}

const title = (slug) => slug.charAt(0).toUpperCase() + slug.slice(1).replaceAll('-', ' ')

function save(slug, { game, state, actions }) {
    const contents = {
        game: {
            ...game,
            name: title(slug),
            activePlayerIds: state.activePlayerIds,
            state: undefined
        },
        state,
        actions
    }
    writeFileSync(join(OUT, `${slug}.json`), `${JSON.stringify(contents)}\n`)
}

// Deals the hands and face-up cards named, and leaves the rest in the deck.
function rearranged(slug, { game, state }, { hands, market, ...changes }) {
    const pool = [...ALL_CARDS]
    const deal = (emblem) => {
        const [card] = cardsOf(pool, emblem)
        pool.splice(pool.indexOf(card), 1)
        return card
    }
    const position = {
        ...structuredClone(state),
        ...changes,
        players: state.players.map((player, seat) => {
            const hand = (hands[seat] ?? []).map(deal)
            return { ...player, ...(changes.players?.[seat] ?? {}), hand, handCount: hand.length }
        }),
        market: market.map(deal),
        discard: []
    }
    position.deck = { items: pool, remaining: pool.length }
    const file = startingPositionFile({ slug, name: title(slug), game, state: position })
    writeFileSync(join(OUT, file.fileName), file.contents)
}

mkdirSync(OUT, { recursive: true })
for (const name of readdirSync(OUT)) if (name.endsWith('.json')) rmSync(join(OUT, name))

const alices = (state) => state.activePlayerIds[0] === 'player-1'
const marching = (state) => state.machineState === MachineState.Marching
const acting = (state) => state.machineState === MachineState.Acting && state.actionsLeft === 2
const guards = (state) => state.players.reduce((sum, player) => sum + player.guards.length, 0)
const { Temple, Amphora, Horse, Lyre, Helmet } = Emblem

save(
    'midgame',
    find('midgame', 3, (s) => marching(s) && alices(s) && s.walls.length > 30 && guards(s) >= 5)
)
save(
    'four-governors',
    find('four-governors', 4, (s) => {
        if (!acting(s) || !alices(s)) return false
        const [id] = s.activePlayerIds
        const mine = s.incomeOf(id) >= 8 && s.canLevy(id)
        return acting(s) && s.walls.length > 38 && guards(s) >= 7 && mine
    })
)
save(
    'last-walls',
    find(
        'last-walls',
        3,
        (s) => marching(s) && alices(s) && s.darkWallsLeft() <= 2 && !s.usedRedWalls()
    )
)
save(
    'finished-game',
    find('finished-game', 3, (s) => s.machineState === MachineState.EndOfGame && s.usedRedWalls())
)

// Alice can turn Bartholomew out of the province he has most to lose, and must choose the cards he
// keeps.
const contested = find('take-over', 3, (s) => {
    if (!acting(s) || s.activePlayerIds[0] !== 'player-1' || s.walls.length < 24) return false
    const map = s.provinceMap()
    return (
        s.getPlayerState('player-1').guards.length < 4 &&
        s.getPlayerState('player-2').guards.length === 1 &&
        s.taxesOf('player-2').some(({ value, guardSpaceId }) => {
            const kinds = new Set(map.provinceOf(guardSpaceId).emblemSpaces.map(emblemAt))
            return value >= 6 && kinds.size >= 3
        })
    )
})
{
    const state = new HydratedAlexandrosGameState(contested.state)
    const map = state.provinceMap()
    const kinds = ({ guardSpaceId }) =>
        new Set(map.provinceOf(guardSpaceId).emblemSpaces.map(emblemAt)).size
    const [tax] = state.taxesOf('player-2').toSorted((a, b) => kinds(b) - kinds(a))
    const province = map.provinceOf(tax.guardSpaceId)
    const due = emblemsDue(province.emblemSpaces, [tax.guardSpaceId], [])
    rearranged('take-over', contested, {
        hands: [due, [Temple, Horse], [Lyre]],
        market: [Helmet, Amphora]
    })
}

// Everyone stands on the brink of a hundred.
const rich = find('near-a-hundred', 3, (s) => {
    if (!acting(s)) return false
    const [id] = s.activePlayerIds
    return acting(s) && id === 'player-1' && s.incomeOf(id) >= 6 && s.canLevy(id)
})
{
    const state = new HydratedAlexandrosGameState(rich.state)
    const [emblem] = state.levyEmblems('player-1')
    rearranged('near-a-hundred', rich, {
        hands: [[emblem, Horse], [Temple, Lyre], [Helmet]],
        market: [Lyre, Amphora],
        players: [{ score: 95 }, { score: 91 }, { score: 88 }]
    })
}

// No lyre is free, so the lyre card may stand for any other emblem.
{
    const { game, state } = newGame('any-emblem', 2, 3)
    const walls = EMBLEM_SPACES.filter((space) => space.emblem === Lyre).map((space) => {
        const inland = space.lines.find((id) => LINES.find((l) => l.id === id).spaces.length === 2)
        return inland ?? space.lines[0]
    })
    rearranged(
        'any-emblem',
        { game, state },
        {
            hands: [[Lyre, Temple], [Horse]],
            market: [Lyre, Amphora],
            walls,
            alexander: spaceOf(EMBLEM_SPACES[36].id).points[0]
        }
    )
}
