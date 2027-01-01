import { ActionCard, type Card, CunningCard } from './cards.js'
import { Faction, type FactionCounts, FACTIONS } from './factions.js'
import { areBordering, HOME_REGIONS, neighboursOf, type Region } from './map.js'
import { type FactionTransfer, SUPPLY, transfersKey } from './places.js'

// What an effect is worked out from: how many followers stand where, and who holds what.
export type Board = {
    // Regions whose power struggle is still to come, in the order they will be contested.
    open: readonly Region[]
    followers: Readonly<Record<Region, FactionCounts>>
    supply: FactionCounts
    controls: (region: Region, faction: Faction) => boolean
}

// One way of carrying out a card, whole.
export type Effect = readonly FactionTransfer[]

type Pair = { one: Region; other: Region }

function place(faction: Faction, to: Region): FactionTransfer {
    return { faction, from: SUPPLY, to }
}

function remove(faction: Faction, from: Region): FactionTransfer {
    return { faction, from, to: SUPPLY }
}

// The factions with somebody to send, out of some followers.
function present(counts: FactionCounts, among: readonly Faction[] = FACTIONS): Faction[] {
    return among.filter((faction) => counts[faction] > 0)
}

// Every handful of some size, whatever the order; fewer than that only if there are no more.
function handfuls(counts: FactionCounts, size: number, among = FACTIONS.slice()): Faction[][] {
    const choices = exactHandfuls(counts, size, among)
    return choices.length > 0 || size === 0 ? choices : handfuls(counts, size - 1, among)
}

function exactHandfuls(
    counts: FactionCounts,
    size: number,
    among: readonly Faction[]
): Faction[][] {
    if (size === 0) return [[]]
    return present(counts, among).flatMap((faction) => {
        const left = { ...counts, [faction]: counts[faction] - 1 }
        const rest = among.slice(among.indexOf(faction))
        return exactHandfuls(left, size - 1, rest).map((others) => [faction, ...others])
    })
}

function others(faction: Faction): Faction[] {
    return FACTIONS.filter((candidate) => candidate !== faction)
}

// A card is carried out in full if it can be, and otherwise as far as it can be.
function furthest(effects: readonly Effect[]): Effect[] {
    const most = Math.max(0, ...effects.map((effect) => effect.length))
    if (most === 0) return []
    const seen = new Map<string, Effect>()
    for (const effect of effects) {
        if (effect.length === most) seen.set(transfersKey(effect), effect)
    }
    return [...seen.values()]
}

// Regions a faction's power reaches: those beside one it controls, and those beside its home while
// that is still undecided.
export function regionsWithinReach(board: Board, faction: Faction): Region[] {
    const home = HOME_REGIONS[faction]
    return board.open.filter(
        (region) =>
            neighboursOf(region).some((neighbour) => board.controls(neighbour, faction)) ||
            (board.open.includes(home) && areBordering(home, region))
    )
}

function support(board: Board, faction: Faction): Effect[] {
    const arrivals = handfuls(board.supply, 2, [faction])
    return regionsWithinReach(board, faction).flatMap((region) =>
        arrivals.map((factions) => factions.map((each) => place(each, region)))
    )
}

function assemble(board: Board): Effect[] {
    return present(board.supply).reduce<Effect[]>(
        (effects, faction) =>
            effects.flatMap((effect) =>
                board.open.map((region) => [...effect, place(faction, region)])
            ),
        [[]]
    )
}

// Trades some followers of one region for some of another.
function trade(
    board: Board,
    pairs: readonly Pair[],
    give: { size: number; among?: Faction[] },
    take: { size: number; among?: Faction[] }
): Effect[] {
    return pairs.flatMap(({ one, other }) =>
        exactHandfuls(board.followers[one], give.size, give.among ?? FACTIONS).flatMap((given) =>
            exactHandfuls(board.followers[other], take.size, take.among ?? FACTIONS).map(
                (taken) => [
                    ...given.map((faction) => ({ faction, from: one, to: other })),
                    ...taken.map((faction) => ({ faction, from: other, to: one }))
                ]
            )
        )
    )
}

function pairsOf(board: Board, bordering: boolean): Pair[] {
    return board.open.flatMap((one) =>
        board.open
            .filter((other) => other !== one && (!bordering || areBordering(one, other)))
            .map((other) => ({ one, other }))
    )
}

function march(board: Board): Effect[] {
    return pairsOf(board, true).flatMap(({ one, other }) =>
        handfuls(board.followers[one], 2).map((factions) =>
            factions.map((faction) => ({ faction, from: one, to: other }))
        )
    )
}

function ambush(board: Board): Effect[] {
    const [arriving = []] = handfuls(board.supply, 2, [Faction.Scottish])
    return board.open.flatMap((region) => {
        const arrivals = arriving.map((faction) => place(faction, region))
        const there = { ...board.followers[region] }
        there[Faction.Scottish] += arrivals.length
        const departing = present(there)
        return departing.length === 0
            ? [arrivals]
            : departing.map((faction) => [...arrivals, remove(faction, region)])
    })
}

function aid(board: Board): Effect[] {
    const most = Math.max(...Object.values(board.supply))
    return FACTIONS.filter((faction) => board.supply[faction] === most).flatMap((faction) =>
        handfuls(board.supply, 2, [faction]).flatMap((factions) =>
            board.open.map((region) => factions.map((each) => place(each, region)))
        )
    )
}

function resist(board: Board): Effect[] {
    const arrivals = handfuls(board.supply, 2, others(Faction.Scottish))
    return regionsWithinReach(board, Faction.Scottish).flatMap((region) =>
        arrivals.map((factions) => factions.map((faction) => place(faction, region)))
    )
}

// Sends one of a faction's followers away, then brings in any two.
function replace(board: Board, faction: Faction): Effect[] {
    return regionsWithinReach(board, faction).flatMap((region) => {
        const away = board.followers[region][faction] > 0 ? [remove(faction, region)] : []
        const supply = { ...board.supply, [faction]: board.supply[faction] + away.length }
        return handfuls(supply, 2).map((factions) => [
            ...away,
            ...factions.map((each) => place(each, region))
        ])
    })
}

function suppress(board: Board): Effect[] {
    return regionsWithinReach(board, Faction.English).flatMap((region) => {
        const there = { ...board.followers[region] }
        const supply = { ...board.supply }
        const english = there[Faction.English] > 0 ? [remove(Faction.English, region)] : []
        there[Faction.English] -= english.length
        supply[Faction.English] += english.length
        return handfuls(there, 1).flatMap((leaving) => {
            const after = { ...supply }
            for (const faction of leaving) after[faction] += 1
            return handfuls(after, 1).map((arriving) => [
                ...english,
                ...leaving.map((faction) => remove(faction, region)),
                ...arriving.map((faction) => place(faction, region))
            ])
        })
    })
}

const ONE = { size: 1 }
const TWO = { size: 2 }

const EFFECTS: Partial<Record<Card, (board: Board) => Effect[]>> = {
    [ActionCard.ScottishSupport]: (board) => support(board, Faction.Scottish),
    [ActionCard.WelshSupport]: (board) => support(board, Faction.Welsh),
    [ActionCard.EnglishSupport]: (board) => support(board, Faction.English),
    [ActionCard.Assemble]: assemble,
    [ActionCard.Manoeuvre]: (board) => trade(board, pairsOf(board, false), ONE, ONE),
    [ActionCard.Outmanoeuvre]: (board) => {
        const pairs = pairsOf(board, true)
        return [...trade(board, pairs, ONE, TWO), ...trade(board, pairs, ONE, ONE)]
    },
    [CunningCard.Ambush]: ambush,
    [CunningCard.March]: march,
    [CunningCard.Aid]: aid,
    [CunningCard.Influence]: (board) => {
        const pairs = pairsOf(board, false)
        const english = { size: 1, among: [Faction.English] }
        const rest = others(Faction.English)
        return [
            ...trade(board, pairs, english, { size: 2, among: rest }),
            ...trade(board, pairs, english, { size: 1, among: rest })
        ]
    },
    [CunningCard.Dispute]: (board) =>
        trade(
            board,
            pairsOf(board, false),
            { size: 1, among: [Faction.Welsh] },
            { size: 1, among: others(Faction.Welsh) }
        ),
    [CunningCard.Edict]: (board) => {
        const rest = others(Faction.Scottish)
        return [1, 2].flatMap((scots) =>
            [1, 2].flatMap((rivals) =>
                trade(
                    board,
                    pairsOf(board, true),
                    { size: scots, among: [Faction.Scottish] },
                    { size: rivals, among: rest }
                )
            )
        )
    },
    [CunningCard.Resist]: resist,
    [CunningCard.Quell]: (board) => replace(board, Faction.Welsh),
    [CunningCard.Muster]: (board) => replace(board, Faction.Scottish),
    [CunningCard.Suppress]: suppress
}

// Every way a card that moves followers may be carried out; none when it can do nothing.
export function effectsOf(
    card: Card,
    board: Board,
    isBarred: (effect: Effect) => boolean = () => false
): Effect[] {
    const effects = EFFECTS[card]?.(board) ?? []
    return furthest(effects.filter((effect) => !isBarred(effect)))
}
