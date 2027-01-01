import { describe, expect, it } from 'vitest'
import { assertExists, GameResult } from '@tabletop/common'
import { isPlayCard } from '../actions/playCard.js'
import { isResolveStruggle } from '../actions/resolveStruggle.js'
import { ActionCard, type Card, CunningCard } from '../model/cards.js'
import type { Effect } from '../model/effects.js'
import { Faction, FACTIONS, factionOf } from '../model/factions.js'
import type { KingIsDeadProjectedState } from '../model/gameState.js'
import { BORDERS, neighboursOf, Region, REGIONS } from '../model/map.js'
import { SUPPLY } from '../model/places.js'
import { Decider, EndReason } from '../model/standing.js'
import { type Outcome, powerRanking, type Struggle, UNSTABLE } from '../model/struggles.js'
import { ActionType } from './actions.js'
import { usesCunningActions } from './gameConfig.js'
import { MachineState } from './states.js'
import {
    createGame,
    hydrate,
    type KingIsDeadGame,
    movesFor,
    playerIdsFor,
    playsOf,
    run,
    startGame,
    userAction
} from './tests/playthrough.js'
import { crowdIn, crowdOf, position } from './tests/position.js'

const { Moray, Strathclyde, Lancaster, Northumbria, Gwynedd, Warwick, Essex, Devon } = Region
const { Scottish, Welsh, English } = Faction

function act(
    game: KingIsDeadGame,
    state: KingIsDeadProjectedState,
    fields: { type: ActionType } & Record<string, unknown>
) {
    const [playerId] = state.activePlayerIds
    assertExists(playerId, 'Someone is to act')
    return run(game, state, userAction(game, playerId, fields))
}

const pass = (game: KingIsDeadGame, state: KingIsDeadProjectedState) =>
    act(game, state, { type: ActionType.Pass }).updatedState

function effects(state: KingIsDeadProjectedState, card: Card, playerId = 'p1'): Effect[] {
    return hydrate(state).effectsFor(playerId, card)
}

function play(
    game: KingIsDeadGame,
    state: KingIsDeadProjectedState,
    card: Card,
    effect: Effect = [],
    more: Record<string, unknown> = {}
) {
    const moves = movesFor(hydrate(state), effect)
    return act(game, state, { type: ActionType.PlayCard, card, moves, ...more }).updatedState
}

function summon(game: KingIsDeadGame, state: KingIsDeadProjectedState, region: Region) {
    const [followerId] = state.followers[region]
    return act(game, state, { type: ActionType.SummonFollower, followerId }).updatedState
}

const targets = (list: readonly Effect[]) =>
    new Set(list.map((effect) => effect.find(({ to }) => to !== SUPPLY)?.to))

const decided = (...outcomes: [Region, Outcome][]): Struggle[] =>
    outcomes.map(([region, outcome]) => ({ region, outcome }))

describe('the map', () => {
    it('borders each region on its neighbours, both ways', () => {
        expect(BORDERS).toHaveLength(13)
        expect(neighboursOf(Warwick)).toEqual([Lancaster, Northumbria, Gwynedd, Essex, Devon])
        expect(neighboursOf(Moray)).toEqual([Strathclyde])
        for (const region of REGIONS) {
            for (const other of neighboursOf(region)) {
                expect(neighboursOf(other)).toContain(region)
            }
        }
    })
})

describe('setup', () => {
    it.each([2, 3, 4])('puts four followers in every region for %i players', (count) => {
        const { state } = startGame(createGame(playerIdsFor(count)))
        for (const region of REGIONS) expect(state.followers[region]).toHaveLength(4)
        expect(crowdIn(state, Moray).startsWith('SS')).toBe(true)
        expect(crowdIn(state, Gwynedd)).toContain('WW')
        expect(crowdIn(state, Essex)).toContain('EE')
        for (const player of state.players) {
            expect(player.court).toHaveLength(2)
            expect(player.hand).toHaveLength(8)
            expect(player.cunning).toEqual([])
        }
        const total = count === 2 ? 48 : 54
        expect(hydrate(state).supply()).toHaveLength(total - 32 - count * 2)
        expect(state.undecided.toSorted()).toEqual(REGIONS.toSorted())
    })

    it('leaves two of each faction out when two play', () => {
        const { state } = startGame(createGame(playerIdsFor(2)))
        const all = [
            ...REGIONS.flatMap((region) => state.followers[region]),
            ...state.players.flatMap(({ court }) => court),
            ...hydrate(state).supply()
        ]
        expect(new Set(all).size).toBe(48)
        for (const faction of FACTIONS) {
            expect(all.filter((id) => factionOf(id) === faction)).toHaveLength(16)
        }
    })

    it('trades the supports for three cunning actions in the advanced game', () => {
        const { state } = startGame(createGame(playerIdsFor(4), { cunningActions: true }))
        const dealt = state.players.flatMap(({ cunning }) => cunning ?? [])
        expect(new Set(dealt).size).toBe(12)
        for (const player of state.players) {
            expect(player.hand).toEqual([
                ActionCard.Assemble,
                ActionCard.Assemble,
                ActionCard.Negotiate,
                ActionCard.Manoeuvre,
                ActionCard.Outmanoeuvre
            ])
        }
    })

    it('reads its option, and refuses one it does not know', () => {
        expect(usesCunningActions({})).toBe(false)
        expect(usesCunningActions({ cunningActions: true })).toBe(true)
        expect(() => usesCunningActions({ cunningActions: 'some' })).toThrow(/used or not/)
    })
})

describe('a turn', () => {
    it('plays a card, summons a follower and goes on to the next player', () => {
        const { game, state } = position({
            seats: [{}, {}],
            followers: { moray: 'SW', devon: 'E' }
        })
        const [effect] = effects(state, ActionCard.ScottishSupport)
        const played = play(game, state, ActionCard.ScottishSupport, effect)
        expect(played.machineState).toBe(MachineState.Summoning)
        expect(played.activePlayerIds).toEqual(['p1'])
        expect(played.players[0]?.played).toEqual([ActionCard.ScottishSupport])
        expect(played.players[0]?.hand).not.toContain(ActionCard.ScottishSupport)
        const after = summon(game, played, Devon)
        expect(crowdOf(after.players[0]?.court ?? [])).toBe('E')
        expect(after.followers.devon).toEqual([])
        expect(after.activePlayerIds).toEqual(['p2'])
    })

    it('has nobody to summon once the map is empty', () => {
        const { game, state } = position({ seats: [{}, {}] })
        // With nobody to swap, the card does nothing, and the turn is over.
        const after = play(game, state, ActionCard.Manoeuvre)
        expect(after.machineState).toBe(MachineState.TakingTurn)
        expect(after.activePlayerIds).toEqual(['p2'])
    })

    it('summons from a region only, never from the supply', () => {
        const { game, state } = position({ seats: [{}, {}], followers: { devon: 'E' } })
        const played = play(game, state, ActionCard.Manoeuvre)
        const [supplied] = hydrate(played).supply()
        expect(() =>
            act(game, played, { type: ActionType.SummonFollower, followerId: supplied })
        ).toThrow()
    })

    it('plays a card once', () => {
        const { game, state } = position({
            seats: [{ played: [ActionCard.Manoeuvre] }, {}],
            followers: { devon: 'E' }
        })
        expect(() => play(game, state, ActionCard.Manoeuvre)).toThrow()
    })

    it('refuses followers and places that are not there', () => {
        const { game, state } = position({ seats: [{}, {}], followers: { devon: 'E', moray: 'S' } })
        const wrong = (moves: unknown) => () =>
            act(game, state, { type: ActionType.PlayCard, card: ActionCard.Manoeuvre, moves })
        const [scot] = state.followers.moray
        const [english] = state.followers.devon
        expect(wrong([{ followerId: 0.5, to: Devon }])).toThrow()
        expect(wrong([{ followerId: 99, to: Devon }])).toThrow()
        expect(wrong([{ followerId: scot, to: 'france' }])).toThrow()
        expect(wrong([{ followerId: scot, to: Devon }])).toThrow()
        expect(wrong([])).toThrow()
        expect(
            wrong([
                { followerId: scot, to: Devon },
                { followerId: english, to: Moray }
            ])
        ).not.toThrow()
    })
})

describe('passing and power struggles', () => {
    const three = () =>
        position({
            seats: [{}, {}, {}],
            followers: { warwick: 'SSW', devon: 'EW', essex: 'E' },
            undecided: [Warwick, Devon, Essex, Moray, Gwynedd, Lancaster, Northumbria, Strathclyde]
        })

    it('decides the contested region once everyone has passed in a row', () => {
        const { game, state } = three()
        const two = pass(game, pass(game, state))
        expect(two.struggles).toEqual([])
        expect(two.passedPlayerIds).toEqual(['p1', 'p2'])
        const { updatedState, processedActions } = act(game, two, { type: ActionType.Pass })
        expect(updatedState.struggles).toEqual(decided([Warwick, Scottish]))
        expect(updatedState.followers.warwick).toEqual([])
        expect(updatedState.passedPlayerIds).toEqual([])
        expect(updatedState.activePlayerIds).toEqual(['p1'])
        expect(processedActions.find(isResolveStruggle)?.metadata).toEqual({
            region: Warwick,
            outcome: Scottish,
            counts: { scottish: 2, welsh: 1, english: 0 }
        })
    })

    it('starts the passes again after a card', () => {
        const { game, state } = three()
        const passed = pass(game, pass(game, state))
        const [effect] = effects(passed, ActionCard.Assemble, 'p3')
        const played = summon(game, play(game, passed, ActionCard.Assemble, effect), Warwick)
        expect(played.passedPlayerIds).toEqual([])
        expect(pass(game, pass(game, played)).struggles).toEqual([])
    })

    it('leaves a tied region unstable, and one nobody stands in', () => {
        const { state } = three()
        expect(hydrate(state).leaderIn(Devon)).toBe(UNSTABLE)
        expect(hydrate(state).leaderIn(Moray)).toBe(UNSTABLE)
        expect(hydrate(state).leaderIn(Essex)).toBe(English)
    })

    it('passes for players with no cards left', () => {
        const all = [
            ActionCard.ScottishSupport,
            ActionCard.WelshSupport,
            ActionCard.EnglishSupport,
            ActionCard.Assemble,
            ActionCard.Assemble,
            ActionCard.Negotiate,
            ActionCard.Manoeuvre,
            ActionCard.Outmanoeuvre
        ]
        const { game, state } = position({
            seats: [{}, { played: all }, {}],
            followers: { warwick: 'S' },
            undecided: [Warwick, Devon, Essex, Moray, Gwynedd, Lancaster, Northumbria, Strathclyde]
        })
        const next = pass(game, state)
        expect(next.activePlayerIds).toEqual(['p3'])
        const after = pass(game, next)
        expect(after.struggles).toEqual(decided([Warwick, Scottish]))
        expect(after.activePlayerIds).toEqual(['p1'])

        const spent = position({
            seats: [{ played: all.slice(0, 7) }, { played: all }],
            followers: { essex: 'E', warwick: 'S' }
        })
        const [swap] = effects(spent.state, ActionCard.Outmanoeuvre)
        const last = play(spent.game, spent.state, ActionCard.Outmanoeuvre, swap)
        // Nobody has a card, so the struggles follow one another until the French land.
        const end = summon(spent.game, last, Essex)
        expect(end.machineState).toBe(MachineState.EndOfGame)
        expect(hydrate(end).unstableCount()).toBe(3)
    })
})

describe('the supports', () => {
    it('reach the regions beside home, never home itself', () => {
        const { state } = position({ seats: [{}, {}] })
        expect(targets(effects(state, ActionCard.ScottishSupport))).toEqual(new Set([Strathclyde]))
        expect(targets(effects(state, ActionCard.WelshSupport))).toEqual(
            new Set([Lancaster, Warwick, Devon])
        )
        expect(targets(effects(state, ActionCard.EnglishSupport))).toEqual(
            new Set([Northumbria, Warwick, Devon])
        )
    })

    it('reach the regions beside any the faction controls, and no longer from a decided home', () => {
        const { state } = position({
            seats: [{}, {}],
            struggles: decided([Moray, Welsh], [Warwick, Scottish])
        })
        expect(targets(effects(state, ActionCard.ScottishSupport))).toEqual(
            new Set([Lancaster, Northumbria, Gwynedd, Essex, Devon])
        )
        expect(targets(effects(state, ActionCard.WelshSupport))).toContain(Strathclyde)
    })

    it('bring as many as the supply has', () => {
        const { state } = position({
            seats: [{}, {}],
            followers: { moray: 'SSSSSSSSSSSSSSS' }
        })
        const [effect] = effects(state, ActionCard.ScottishSupport)
        expect(effect).toEqual([{ faction: Scottish, from: SUPPLY, to: Strathclyde }])
    })

    it('do nothing with nowhere to go', () => {
        const { game, state } = position({
            seats: [{}, {}],
            followers: { devon: 'E' },
            struggles: decided([Moray, UNSTABLE])
        })
        expect(effects(state, ActionCard.ScottishSupport)).toEqual([])
        expect(play(game, state, ActionCard.ScottishSupport).machineState).toBe(
            MachineState.Summoning
        )
    })
})

describe('the other common cards', () => {
    it('Assemble brings one of each faction the supply has, anywhere undecided', () => {
        const { state } = position({ seats: [{}, {}], struggles: decided([Moray, Scottish]) })
        expect(effects(state, ActionCard.Assemble)).toHaveLength(7 ** 3)
        const without = position({ seats: [{}, {}], followers: { moray: 'W'.repeat(16) } })
        expect(effects(without.state, ActionCard.Assemble)).toHaveLength(8 ** 2)
    })

    it('Negotiate swaps two places in the order and fixes one of them', () => {
        const order = [Moray, Devon, Essex, Warwick, Gwynedd, Lancaster, Northumbria, Strathclyde]
        const { game, state } = position({
            seats: [{}, {}],
            followers: { devon: 'E' },
            undecided: order
        })
        const swap = (from: KingIsDeadProjectedState, one: Region, other: Region, fixed: Region) =>
            act(game, from, {
                type: ActionType.PlayCard,
                card: ActionCard.Negotiate,
                moves: [],
                negotiation: { one, other, fixed }
            }).updatedState
        const after = swap(state, Moray, Warwick, Warwick)
        expect(after.undecided.slice(0, 4)).toEqual([Warwick, Devon, Essex, Moray])
        expect(after.negotiated).toEqual([Warwick])
        const next = summon(game, after, Devon)
        expect(() => swap(next, Warwick, Devon, Devon)).toThrow()
        expect(() => swap(next, Devon, Essex, Moray)).toThrow()
        expect(() => swap(next, Devon, Devon, Devon)).toThrow()
        expect(() => play(game, next, ActionCard.Negotiate)).toThrow()
        expect(swap(next, Moray, Devon, Devon).negotiated).toEqual([Warwick, Devon])
    })

    it('Negotiate does nothing with fewer than two places free', () => {
        const { game, state } = position({
            seats: [{}, {}],
            followers: { devon: 'E' },
            struggles: decided(
                [Moray, Scottish],
                [Essex, English],
                [Gwynedd, Welsh],
                [Lancaster, Welsh],
                [Northumbria, English]
            ),
            negotiated: [Devon, Warwick]
        })
        expect(play(game, state, ActionCard.Negotiate).machineState).toBe(MachineState.Summoning)
    })

    it('Manoeuvre swaps any two followers in different regions, of the same faction too', () => {
        const { game, state } = position({
            seats: [{}, {}],
            followers: { moray: 'SS', devon: 'SE' }
        })
        const options = effects(state, ActionCard.Manoeuvre)
        expect(options).toHaveLength(2)
        const [swap] = options.filter((effect) => effect.some(({ faction }) => faction === English))
        const after = play(game, state, ActionCard.Manoeuvre, swap)
        expect(crowdIn(after, Moray)).toBe('SE')
        expect(crowdIn(after, Devon)).toBe('SS')
    })

    it('Outmanoeuvre swaps one for two next door, and one for one only if it must', () => {
        const near = position({ seats: [{}, {}], followers: { warwick: 'S', devon: 'WE' } })
        expect(effects(near.state, ActionCard.Outmanoeuvre)).toEqual([
            [
                { faction: Scottish, from: Warwick, to: Devon },
                { faction: Welsh, from: Devon, to: Warwick },
                { faction: English, from: Devon, to: Warwick }
            ]
        ])
        const few = position({ seats: [{}, {}], followers: { warwick: 'S', devon: 'W' } })
        expect(effects(few.state, ActionCard.Outmanoeuvre)[0]).toHaveLength(2)
        const far = position({ seats: [{}, {}], followers: { moray: 'S', devon: 'WE' } })
        expect(effects(far.state, ActionCard.Outmanoeuvre)).toEqual([])
    })

    it('never move anyone into or out of a decided region', () => {
        const { state } = position({
            seats: [{}, {}],
            followers: { warwick: 'S', devon: 'WE' },
            struggles: decided([Essex, English], [Gwynedd, UNSTABLE])
        })
        for (const card of [ActionCard.Assemble, ActionCard.EnglishSupport, CunningCard.Aid]) {
            const reached = targets(effects(state, card))
            expect(reached).not.toContain(Essex)
            expect(reached).not.toContain(Gwynedd)
        }
    })
})

describe('undoing another player’s swap', () => {
    const swapped = (seats = 2) => {
        const { game, state } = position({
            seats: Array.from({ length: seats }, () => ({})),
            followers: { moray: 'SS', devon: 'WW', essex: 'EE' }
        })
        const [swap] = effects(state, ActionCard.Manoeuvre).filter((effect) =>
            effect.every(({ from }) => from === Moray || from === Devon)
        )
        return { game, state: summon(game, play(game, state, ActionCard.Manoeuvre, swap), Essex) }
    }
    const undoing = (state: KingIsDeadProjectedState, playerId: string) =>
        effects(state, ActionCard.Manoeuvre, playerId).filter(
            (effect) =>
                effect.some(({ faction, from }) => faction === Welsh && from === Moray) &&
                effect.some(({ faction, from }) => faction === Scottish && from === Devon)
        )

    it('is barred to the next player, and still after passes', () => {
        const { game, state } = swapped(3)
        expect(undoing(state, 'p2')).toEqual([])
        expect(effects(state, ActionCard.Manoeuvre, 'p2').length).toBeGreaterThan(3)
        expect(undoing(pass(game, state), 'p3')).toEqual([])
    })

    it('is open to the player who made it, and to all once another card is played', () => {
        const { game, state } = swapped()
        expect(undoing(state, 'p1')).toHaveLength(1)
        const [effect] = effects(state, ActionCard.ScottishSupport, 'p2')
        const later = summon(game, play(game, state, ActionCard.ScottishSupport, effect), Essex)
        expect(later.latestSwap).toBeUndefined()
        expect(undoing(later, 'p1')).toHaveLength(1)
    })

    it('leaves a swap that changed nothing free to repeat', () => {
        const { game, state } = position({
            seats: [{}, {}],
            followers: { moray: 'S', devon: 'S', essex: 'E' }
        })
        const [same] = effects(state, ActionCard.Manoeuvre).filter((effect) =>
            effect.every(({ faction }) => faction === Scottish)
        )
        const after = summon(game, play(game, state, ActionCard.Manoeuvre, same), Essex)
        expect(effects(after, ActionCard.Manoeuvre, 'p2')).toHaveLength(1)
    })
})

describe('cunning actions', () => {
    const config = { cunningActions: true }
    const holding = (
        card: CunningCard,
        followers: Partial<Record<Region, string>>,
        more: Partial<Parameters<typeof position>[0]> = {}
    ) =>
        position({
            seats: [{ cunning: [card, CunningCard.Aid, CunningCard.Plot] }, {}],
            followers,
            config,
            ...more
        })

    it('Spy copies another player’s latest card, and needs one to copy', () => {
        const { game, state } = holding(CunningCard.Spy, { moray: 'S', devon: 'E' })
        const idle = play(game, state, CunningCard.Spy)
        expect(idle.machineState).toBe(MachineState.Summoning)

        const copying = holding(
            CunningCard.Spy,
            { moray: 'S', devon: 'E' },
            {
                seats: [
                    {
                        cunning: [CunningCard.Spy],
                        played: [ActionCard.Assemble, ActionCard.Assemble]
                    },
                    { played: [ActionCard.Negotiate, ActionCard.Manoeuvre] }
                ]
            }
        )
        const spy = playsOf(hydrate(copying.state), 'p1', CunningCard.Spy)
        expect(spy).toHaveLength(1)
        const { updatedState, processedActions } = act(copying.game, copying.state, {
            type: ActionType.PlayCard,
            ...spy[0]
        })
        expect(crowdIn(updatedState, Moray)).toBe('E')
        expect(updatedState.players[0]?.played.at(-1)).toBe(CunningCard.Spy)
        expect(processedActions.find(isPlayCard)?.metadata?.effect).toBe(ActionCard.Manoeuvre)
        expect(updatedState.latestSwap?.card).toBe(ActionCard.Manoeuvre)
        expect(() => play(copying.game, copying.state, CunningCard.Spy)).toThrow()
        expect(() =>
            act(copying.game, copying.state, {
                type: ActionType.PlayCard,
                ...spy[0],
                spiedPlayerId: 'p1'
            })
        ).toThrow()
    })

    it('Ambush sends one away from the region it comes to, a newcomer if need be', () => {
        const { state } = holding(CunningCard.Ambush, { devon: 'E' })
        const inDevon = effects(state, CunningCard.Ambush).filter((effect) =>
            effect.some(({ to }) => to === Devon)
        )
        expect(inDevon.map((effect) => effect.at(-1)?.faction)).toEqual([Scottish, English])
        expect(inDevon.every((effect) => effect.length === 3)).toBe(true)
        expect(effects(state, CunningCard.Ambush)).toHaveLength(9)
    })

    it('March moves two together next door, or one if there are never two', () => {
        const { state } = holding(CunningCard.March, { moray: 'SW', devon: 'E' })
        expect(effects(state, CunningCard.March)).toEqual([
            [
                { faction: Scottish, from: Moray, to: Strathclyde },
                { faction: Welsh, from: Moray, to: Strathclyde }
            ]
        ])
        const lone = holding(CunningCard.March, { moray: 'S' })
        expect(effects(lone.state, CunningCard.March)).toHaveLength(1)
    })

    it('Aid brings two of the faction with the most in the supply', () => {
        const { state } = holding(CunningCard.Aid, { moray: 'S', devon: 'WW' })
        const options = effects(state, CunningCard.Aid)
        expect(options).toHaveLength(8)
        expect(options.flat().every(({ faction }) => faction === English)).toBe(true)
        const level = holding(CunningCard.Aid, { devon: 'WW' })
        expect(effects(level.state, CunningCard.Aid)).toHaveLength(16)
    })

    it('Influence swaps an English follower for two others anywhere', () => {
        const { state } = holding(CunningCard.Influence, { moray: 'SW', devon: 'EE', essex: 'W' })
        expect(effects(state, CunningCard.Influence)).toEqual([
            [
                { faction: English, from: Devon, to: Moray },
                { faction: Scottish, from: Moray, to: Devon },
                { faction: Welsh, from: Moray, to: Devon }
            ]
        ])
        const few = holding(CunningCard.Influence, { moray: 'S', devon: 'E' })
        expect(effects(few.state, CunningCard.Influence)[0]).toHaveLength(2)
    })

    it('Dispute swaps a Welsh follower for another anywhere', () => {
        const { state } = holding(CunningCard.Dispute, { moray: 'SW', devon: 'WE' })
        expect(effects(state, CunningCard.Dispute)).toHaveLength(2)
    })

    it('Edict swaps two Scots for two others next door, then three, then two in all', () => {
        const full = holding(CunningCard.Edict, { warwick: 'SS', devon: 'WE' })
        expect(effects(full.state, CunningCard.Edict).map((effect) => effect.length)).toEqual([4])
        const short = holding(CunningCard.Edict, { warwick: 'SS', devon: 'W', essex: 'E' })
        expect(effects(short.state, CunningCard.Edict).map((effect) => effect.length)).toEqual([
            3, 3
        ])
        const least = holding(CunningCard.Edict, { warwick: 'S', devon: 'W' })
        expect(effects(least.state, CunningCard.Edict).map((effect) => effect.length)).toEqual([2])
    })

    it('Resist brings two who are not Scots where the Scots’ power reaches', () => {
        const { state } = holding(CunningCard.Resist, {})
        const options = effects(state, CunningCard.Resist)
        expect(targets(options)).toEqual(new Set([Strathclyde]))
        expect(options).toHaveLength(3)
    })

    it.each([
        [CunningCard.Quell, Welsh, 'W', Devon],
        [CunningCard.Muster, Scottish, 'S', Strathclyde]
    ])('%s replaces one of its faction with any two', (card, faction, letter, region) => {
        const { state } = holding(card, { [region]: letter })
        const options = effects(state, card)
        expect(options).toHaveLength(6)
        for (const effect of options) {
            expect(effect[0]).toEqual({ faction, from: region, to: SUPPLY })
            expect(effect).toHaveLength(3)
        }
        // With none of the faction there, two still come.
        const without = holding(card, {})
        expect(effects(without.state, card)[0]).toHaveLength(2)
    })

    it('Suppress turns an English follower and another away for one newcomer', () => {
        const { state } = holding(CunningCard.Suppress, { warwick: 'EW', devon: 'SS' })
        const options = effects(state, CunningCard.Suppress)
        expect(options).toHaveLength(3)
        expect(options.every((effect) => effect.length === 3)).toBe(true)
        const none = holding(CunningCard.Suppress, { warwick: 'W' })
        expect(effects(none.state, CunningCard.Suppress)[0]).toHaveLength(2)
        const empty = holding(CunningCard.Suppress, {})
        expect(effects(empty.state, CunningCard.Suppress)[0]).toHaveLength(1)
    })

    it('Plot is never played', () => {
        const { game, state } = holding(CunningCard.Plot, { devon: 'E' })
        expect(hydrate(state).playableCards('p1')).not.toContain(CunningCard.Plot)
        expect(() => play(game, state, CunningCard.Plot)).toThrow()
    })
})

describe('the end', () => {
    const north = decided(
        [Moray, Scottish],
        [Strathclyde, Scottish],
        [Lancaster, Welsh],
        [Northumbria, English],
        [Gwynedd, Welsh],
        [Warwick, Scottish],
        [Essex, English]
    )
    // Everything but Devon is decided, and everyone passes.
    const crown = (
        seats: Parameters<typeof position>[0]['seats'],
        more: Partial<Parameters<typeof position>[0]> = {}
    ) => {
        const { game, state } = position({
            seats,
            followers: { devon: 'W' },
            struggles: north,
            ...more
        })
        let end = state
        while (end.machineState !== MachineState.EndOfGame) end = pass(game, end)
        return end
    }
    const winners = (state: KingIsDeadProjectedState) => state.winningPlayerIds
    const decider = (state: KingIsDeadProjectedState) => hydrate(state).standing().decidedBy

    it('ranks the factions by regions, and level ones by who won a struggle last', () => {
        const ranking = powerRanking([...north, { region: Devon, outcome: Welsh }])
        expect(ranking).toEqual([
            { faction: Welsh, regions: 3 },
            { faction: Scottish, regions: 3 },
            { faction: English, regions: 2 }
        ])
    })

    it('crowns the player with the most followers of the strongest faction', () => {
        const end = crown([{ court: 'SSSS' }, { court: 'WW' }, { court: 'WSE' }])
        expect(hydrate(end).endReason()).toBe(EndReason.Coronation)
        expect(winners(end)).toEqual(['p2'])
        expect(end.result).toBe(GameResult.Win)
        expect(decider(end)).toBe(Decider.Followers)
    })

    it('looks to the second faction when the first is level', () => {
        const end = crown([{ court: 'WW' }, { court: 'WWS' }])
        expect(winners(end)).toEqual(['p2'])
        expect(decider(end)).toBe(Decider.SecondFaction)
    })

    it('then to who first played all their cards, or else has the fewest left', () => {
        const fewer = crown([
            { court: 'W', played: [ActionCard.Assemble] },
            { court: 'W', played: [ActionCard.Assemble, ActionCard.Negotiate] }
        ])
        expect(winners(fewer)).toEqual(['p2'])
        const level = crown([
            { court: 'W', played: [ActionCard.Assemble], latestPlay: 2 },
            { court: 'W', played: [ActionCard.Negotiate], latestPlay: 1 }
        ])
        expect(winners(level)).toEqual(['p2'])
        expect(decider(level)).toBe(Decider.CardsPlayed)
    })

    it('shares the crown between players whom nothing tells apart', () => {
        const end = crown([{ court: 'W' }, { court: 'W' }, { court: 'S' }])
        expect(winners(end)).toEqual(['p1', 'p2'])
        expect(end.result).toBe(GameResult.Draw)
        expect(decider(end)).toBe(Decider.Nothing)
    })

    it('has no second faction when neither of the others holds a region', () => {
        const ruled = REGIONS.filter((region) => region !== Devon).map(
            (region): [Region, Outcome] => [region, Welsh]
        )
        const end = crown(
            [
                { court: 'WSSS', played: [ActionCard.Assemble], latestPlay: 2 },
                { court: 'W', played: [ActionCard.Negotiate], latestPlay: 1 }
            ],
            { struggles: decided(...ruled) }
        )
        expect(winners(end)).toEqual(['p2'])
    })

    it('wins for the plotter a follower more, and a tie', () => {
        const config = { cunningActions: true }
        const plotter = { cunning: [CunningCard.Plot, CunningCard.Aid, CunningCard.March] }
        const more = crown([{ court: 'W' }, { court: 'W', ...plotter }], { config })
        expect(winners(more)).toEqual(['p2'])
        expect(more.plot).toEqual({ playerId: 'p2', faction: Welsh })
        const tied = crown(
            [
                { court: 'WWS', played: [ActionCard.Assemble, ActionCard.Negotiate] },
                { court: 'WS', ...plotter }
            ],
            { config }
        )
        expect(winners(tied)).toEqual(['p2'])
        expect(decider(tied)).toBe(Decider.Plot)
    })

    const invaded = (seats: Parameters<typeof position>[0]['seats'], config = {}) => {
        const { game, state } = position({
            seats,
            followers: { devon: 'WE', essex: 'E' },
            struggles: decided([Moray, UNSTABLE], [Gwynedd, UNSTABLE]),
            undecided: [Devon, Essex, Lancaster, Northumbria, Warwick, Strathclyde],
            config
        })
        let end = state
        for (const _ of seats) end = pass(game, end)
        return end
    }

    it('comes at once with a third unstable region, to the player with the most sets', () => {
        const end = invaded([{ court: 'SSSSSW' }, { court: 'SWE' }])
        expect(end.machineState).toBe(MachineState.EndOfGame)
        expect(hydrate(end).endReason()).toBe(EndReason.Invasion)
        expect(winners(end)).toEqual(['p2'])
    })

    it('breaks a tie in an invasion for the player who played the latest card', () => {
        const end = invaded([
            { court: 'SWE', played: [ActionCard.Assemble], latestPlay: 2 },
            { court: 'SWE', played: [ActionCard.Negotiate], latestPlay: 1 }
        ])
        expect(winners(end)).toEqual(['p1'])
        expect(decider(end)).toBe(Decider.LatestCard)
        expect(winners(invaded([{ court: 'S' }, { court: 'W' }]))).toEqual(['p1', 'p2'])
    })

    it('completes a set with the plot', () => {
        const cunning = [CunningCard.Plot, CunningCard.Aid, CunningCard.March]
        const end = invaded([{ court: 'E' }, { court: 'SW', cunning }], { cunningActions: true })
        expect(winners(end)).toEqual(['p2'])
        expect(end.plot).toEqual({ playerId: 'p2', faction: English })
    })

    describe('with four', () => {
        it('partners the players sitting opposite', () => {
            const { state } = position({ seats: [{}, {}, {}, {}] })
            expect(hydrate(state).teamOf('p1')).toEqual(['p1', 'p3'])
            expect(hydrate(state).teamOf('p4')).toEqual(['p4', 'p2'])
        })

        it('crowns one player and their partner with them', () => {
            const end = crown([{ court: 'W' }, { court: 'WWW' }, { court: 'WW' }, {}])
            expect(winners(end)).toEqual(['p2', 'p4'])
            expect(end.result).toBe(GameResult.Win)
        })

        it('needs no tie broken between partners', () => {
            const end = crown([{ court: 'WW' }, { court: 'W' }, { court: 'WW' }, {}])
            expect(winners(end)).toEqual(['p1', 'p3'])
            expect(decider(end)).toBe(Decider.Followers)
        })

        it('adds up the cards both partners have played', () => {
            const end = crown([
                { court: 'W', played: [ActionCard.Assemble, ActionCard.Negotiate] },
                { court: 'W' },
                {},
                { played: [ActionCard.Assemble, ActionCard.Negotiate, ActionCard.Manoeuvre] }
            ])
            expect(winners(end)).toEqual(['p2', 'p4'])
        })

        it('counts sets across both courts in an invasion', () => {
            const end = invaded([{ court: 'SW' }, { court: 'SS' }, { court: 'E' }, { court: 'W' }])
            expect(winners(end)).toEqual(['p1', 'p3'])
        })
    })
})
