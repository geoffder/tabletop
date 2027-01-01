// Writes the positions the dev harness offers under Scenarios, one file each in ../src/scenarios.
// Games are played by a simple player who looks one turn ahead, from a fixed seed, so every
// position is one play reaches and keeps the actions behind it. The others are set up by hand, each
// to show one decision. Build the logic package first: node scripts/build-scenarios.mjs
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ActionSource, GameEngine, PlayerStatus } from '@tabletop/common'
import { startingPositionFile } from '@tabletop/common/testing'
import {
    ActionCard,
    ActionType,
    commonHand,
    CUNNING_CARDS,
    CunningCard,
    Definition,
    EndReason,
    Faction,
    factionOf,
    followersFor,
    HydratedKingIsDeadGameState,
    isCunningCard,
    KingIsDeadRuntime,
    MachineState,
    powerRanking,
    Region,
    REGIONS,
    SUPPLY,
    UNSTABLE
} from '@tabletop/king-is-dead'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'scenarios')
const NAMES = ['Alice', 'Bartholomew', 'Chen', 'Dimitra']
const engine = new GameEngine(KingIsDeadRuntime)
const CREATED = new Date('2027-01-01T00:00:00Z')

function newGame(slug, players, seed, config = {}) {
    const ids = NAMES.slice(0, players).map((_, index) => `player-${index + 1}`)
    const game = KingIsDeadRuntime.initializer.initializeGame(
        {
            id: `scenario-${slug}`,
            typeId: 'king-is-dead',
            name: slug,
            ownerId: 'owner',
            config,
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

function chooser(seed) {
    let value = seed + 1
    return (size) => {
        value = (value * 1103515245 + 12345) % 2147483648
        return Math.floor((value / 2147483648) * size)
    }
}

function movesFor(state, effect) {
    const where = new Map([
        ...state.supply().map((id) => [id, SUPPLY]),
        ...REGIONS.flatMap((region) => state.followers[region].map((id) => [id, region]))
    ])
    return effect.map(({ faction, from, to }) => {
        const [id] = [...where].find(
            ([each, place]) => place === from && factionOf(each) === faction
        )
        where.set(id, to)
        return { followerId: id, to }
    })
}

// How a player would fare if every region went to whoever leads in it now.
function outlook(state, playerId) {
    const ranking = powerRanking([
        ...state.struggles,
        ...state.undecided.map((region) => ({ region, outcome: state.leaderIn(region) }))
    ])
    const team = state.teamOf(playerId)
    return ranking.reduce((total, { faction }, index) => {
        const support = (id) => state.getPlayerState(id).courtCounts()[faction]
        const own = Math.max(...team.map(support))
        const rival = Math.max(
            ...state.players
                .filter((each) => !team.includes(each.playerId))
                .map((each) => support(each.playerId))
        )
        return total + (own - rival) * [10, 3, 0][index]
    }, 0)
}

function bestTurn(table, random) {
    const state = new HydratedKingIsDeadGameState(table.state)
    const [playerId] = state.activePlayerIds
    const pass = { type: ActionType.Pass }
    const options = [...new Set(state.playableCards(playerId))]
        .filter((card) => card !== ActionCard.Negotiate && card !== CunningCard.Spy)
        .flatMap((card) => {
            const effects = state.effectsFor(playerId, card)
            return Array.from({ length: Math.min(effects.length, 7) }, () => ({
                type: ActionType.PlayCard,
                card,
                moves: movesFor(state, effects[random(effects.length)])
            }))
        })
    let best = { worth: outlook(state, playerId) + 9, turn: [pass] }
    for (const fields of options) {
        const next = play(table, fields)
        const map = new HydratedKingIsDeadGameState(next.state)
        for (const region of REGIONS) {
            const seen = new Set()
            for (const followerId of map.followers[region]) {
                if (seen.has(factionOf(followerId))) continue
                seen.add(factionOf(followerId))
                const after = new HydratedKingIsDeadGameState(next.state)
                after.summon(playerId, followerId)
                const worth = outlook(after, playerId)
                if (worth > best.worth) {
                    const summon = { type: ActionType.SummonFollower, followerId }
                    best = { worth, turn: [fields, summon] }
                }
            }
        }
    }
    return best.turn
}

// The first position of its kind that a played game reaches, trying one seed after another.
function find(slug, players, wanted, config) {
    for (let seed = 1; seed < 60; seed++) {
        let table = newGame(slug, players, seed, config)
        const random = chooser(seed)
        while (table.state.machineState !== MachineState.EndOfGame) {
            for (const fields of bestTurn(table, random)) table = play(table, fields)
            if (wanted(new HydratedKingIsDeadGameState(table.state))) return table
        }
    }
    throw Error(`No game reaches ${slug}`)
}

const title = (slug) => slug.replaceAll('-', ' ').replace(/^./, (letter) => letter.toUpperCase())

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

const LETTERS = { S: Faction.Scottish, W: Faction.Welsh, E: Faction.English }

// A position set up by hand: who stands where and sits at which court, by the factions' first
// letters, and what each seat has played and holds in secret.
function arranged(slug, { seats, followers, struggles = [], undecided, config = {}, ...changes }) {
    const { game, state } = newGame(slug, seats.length, 1, config)
    const pool = followersFor(seats.length)
    const gather = (crowd = '') =>
        [...crowd].map((letter) => {
            const index = pool.findIndex((id) => factionOf(id) === LETTERS[letter])
            return pool.splice(index, 1)[0]
        })
    const decided = struggles.map(({ region }) => region)
    let plays = 0
    const position = {
        ...structuredClone(state),
        followers: Object.fromEntries(REGIONS.map((region) => [region, gather(followers[region])])),
        struggles,
        undecided: undecided ?? state.undecided.filter((region) => !decided.includes(region)),
        players: state.players.map((player, seat) => {
            const { court, played = [], cunning = [] } = seats[seat]
            const hand = commonHand(config.cunningActions === true)
            for (const card of played.filter((each) => !isCunningCard(each))) {
                hand.splice(hand.indexOf(card), 1)
            }
            plays += played.length
            return {
                ...player,
                court: gather(court),
                hand,
                cunning,
                played,
                ...(played.length > 0 ? { latestPlay: plays } : {})
            }
        }),
        ...changes
    }
    const file = startingPositionFile({ slug, name: title(slug), game, state: position })
    writeFileSync(join(OUT, file.fileName), file.contents)
}

mkdirSync(OUT, { recursive: true })
for (const name of readdirSync(OUT)) if (name.endsWith('.json')) rmSync(join(OUT, name))

const alices = (state) =>
    state.activePlayerIds[0] === 'player-1' && state.machineState === MachineState.TakingTurn
const { Moray, Strathclyde, Lancaster, Northumbria, Gwynedd, Warwick, Essex, Devon } = Region
const { Scottish, Welsh, English } = Faction
const { ScottishSupport, WelshSupport, EnglishSupport } = ActionCard
const { Assemble, Negotiate, Manoeuvre, Outmanoeuvre } = ActionCard

save(
    'midgame',
    find('midgame', 3, (s) => alices(s) && s.struggles.length === 3 && s.cardsPlayed() >= 9)
)
save(
    'two-players',
    find('two-players', 2, (s) => alices(s) && s.struggles.length === 2 && s.cardsPlayed() >= 5)
)
save(
    'partners',
    find('partners', 4, (s) => alices(s) && s.struggles.length === 4 && s.cardsPlayed() >= 12)
)
save(
    'coronation',
    find('coronation', 3, (s) => s.result && s.endReason() === EndReason.Coronation)
)

const crowds = {
    [Moray]: 'SSW',
    [Strathclyde]: 'SE',
    [Lancaster]: 'WWS',
    [Northumbria]: 'EES',
    [Gwynedd]: 'WWE',
    [Warwick]: 'SWE',
    [Essex]: 'EEW',
    [Devon]: 'SEW'
}

arranged('last-struggle', {
    seats: [
        { court: 'SSWE', played: [Assemble, ScottishSupport, Manoeuvre] },
        { court: 'WWSS', played: [WelshSupport, Assemble, Assemble, Negotiate] },
        { court: 'EESW', played: [EnglishSupport, Outmanoeuvre] }
    ],
    followers: { [Devon]: 'SSW' },
    struggles: [
        { region: Essex, outcome: English },
        { region: Gwynedd, outcome: Welsh },
        { region: Warwick, outcome: Scottish },
        { region: Lancaster, outcome: Welsh },
        { region: Northumbria, outcome: English },
        { region: Moray, outcome: Scottish },
        { region: Strathclyde, outcome: UNSTABLE }
    ]
})

arranged('invasion-looms', {
    seats: [
        { court: 'SWE', played: [Assemble, ScottishSupport] },
        { court: 'SSWW', played: [WelshSupport, Assemble] },
        { court: 'EEES', played: [EnglishSupport, Outmanoeuvre, Manoeuvre] }
    ],
    followers: { ...crowds, [Warwick]: 'SW', [Essex]: '', [Moray]: '', [Gwynedd]: '' },
    struggles: [
        { region: Essex, outcome: UNSTABLE },
        { region: Moray, outcome: Scottish },
        { region: Gwynedd, outcome: UNSTABLE }
    ],
    undecided: [Warwick, Devon, Lancaster, Northumbria, Strathclyde],
    passedPlayerIds: ['player-2', 'player-3']
})

// Bartholomew has just swapped a Scot in Moray for a Welsh follower in Gwynedd.
{
    const followers = { ...crowds, [Moray]: 'SWW', [Gwynedd]: 'WSE' }
    const pool = followersFor(3)
    const first = (faction, index) => pool.filter((id) => factionOf(id) === faction)[index]
    arranged('a-swap-to-undo', {
        seats: [{ court: 'SE' }, { court: 'WWS', played: [Manoeuvre] }, { court: 'EW' }],
        followers,
        undecided: [Moray, Devon, Essex, Warwick, Gwynedd, Lancaster, Northumbria, Strathclyde],
        negotiated: [Essex],
        latestSwap: {
            card: Manoeuvre,
            playerId: 'player-2',
            transfers: [
                { followerId: first(Welsh, 0), from: Gwynedd, to: Moray },
                { followerId: first(Scottish, 4), from: Moray, to: Gwynedd }
            ]
        }
    })
}

// Moray is in unrest and the Scots hold nothing, so their support reaches nowhere.
arranged('no-effect', {
    seats: [{ court: 'SE' }, { court: 'WW' }, { court: 'EW' }],
    followers: { ...crowds, [Moray]: '' },
    struggles: [{ region: Moray, outcome: UNSTABLE }]
})

const cunningActions = { cunningActions: true }
for (const [slug, cards] of [
    ['cunning-spy-ambush-march', [CunningCard.Spy, CunningCard.Ambush, CunningCard.March]],
    [
        'cunning-aid-influence-dispute',
        [CunningCard.Aid, CunningCard.Influence, CunningCard.Dispute]
    ],
    ['cunning-edict-resist-quell', [CunningCard.Edict, CunningCard.Resist, CunningCard.Quell]],
    ['cunning-muster-suppress-plot', [CunningCard.Muster, CunningCard.Suppress, CunningCard.Plot]]
]) {
    const rest = CUNNING_CARDS.filter((card) => !cards.includes(card))
    arranged(slug, {
        seats: [
            { court: 'SE', cunning: cards },
            { court: 'WWS', cunning: rest.slice(0, 3), played: [Outmanoeuvre] },
            { court: 'EWE', cunning: rest.slice(3, 6), played: [Assemble] }
        ],
        followers: { ...crowds, [Strathclyde]: 'SSE', [Essex]: '' },
        struggles: [{ region: Essex, outcome: English }],
        undecided: [Moray, Devon, Warwick, Gwynedd, Lancaster, Northumbria, Strathclyde],
        config: cunningActions
    })
}
