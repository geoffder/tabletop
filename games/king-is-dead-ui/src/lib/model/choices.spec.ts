import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assertExists } from '@tabletop/common'
import {
    ActionCard,
    type Card,
    CUNNING_CARDS,
    CunningCard,
    factionOf,
    HydratedKingIsDeadGameState,
    type KingIsDeadProjectedState,
    SUPPLY
} from '@tabletop/king-is-dead'
import {
    type Choice,
    choiceKey,
    followersFor,
    type Pick,
    playsFor,
    prospectOf,
    settledTransfers
} from './choices.js'

const SCENARIOS = join(dirname(fileURLToPath(import.meta.url)), '../../scenarios')

function open(name: string): HydratedKingIsDeadGameState {
    const { state }: { state: KingIsDeadProjectedState } = JSON.parse(
        readFileSync(join(SCENARIOS, `${name}.json`), 'utf8')
    )
    return new HydratedKingIsDeadGameState(state)
}

const state = open('cunning-edict-resist-quell')
const cards: Card[] = [
    ...Object.values(ActionCard),
    ...CUNNING_CARDS.filter((card) => card !== CunningCard.Plot && card !== CunningCard.Spy)
]

function pressed(choice: Choice, from = state): Pick {
    if (choice.kind !== 'follower') return choice
    const { region, faction } = choice
    return {
        ...choice,
        followerId: from.followers[region].findLast((id) => factionOf(id) === faction)
    }
}

describe.each(cards)('choosing how to carry out %s', (card) => {
    const plays = playsFor(state, 'player-1', card)

    it('reaches every way of doing it, and only through what is offered', () => {
        expect(plays.length).toBeGreaterThan(0)
        const reached = new Set<number>()
        const walk = (picks: readonly Pick[]) => {
            const prospect = prospectOf(plays, picks)
            expect(prospect.plays.length).toBeGreaterThan(0)
            if (picks.length > 0 && prospect.plays.length === 1) {
                const [only] = prospect.plays
                assertExists(only, 'One way is left')
                reached.add(plays.indexOf(only))
                return
            }
            expect(prospect.next.length).toBeGreaterThan(0)
            expect(new Set(prospect.next.map(choiceKey)).size).toBe(prospect.next.length)
            for (const choice of prospect.next) walk([...picks, pressed(choice)])
        }
        walk([])
        expect(reached.size).toBe(plays.length)
    })

    it('sends followers who are there to be sent', () => {
        for (const play of plays.slice(0, 60)) {
            const moves = followersFor(state, play.transfers, [])
            expect(
                card === ActionCard.Negotiate ||
                    state.transfersOf('player-1', card, moves) !== undefined
            ).toBe(true)
        }
    })
})

describe('what a few presses settle', () => {
    it('is each follower of Assemble as it is placed', () => {
        const plays = playsFor(state, 'player-1', ActionCard.Assemble)
        const [region] = state.undecided
        assertExists(region, 'A region is undecided')
        const settled = settledTransfers(prospectOf(plays, [{ kind: 'region', region }]))
        expect(settled).toEqual([{ faction: 'scottish', from: SUPPLY, to: region }])
    })

    it('is the follower Quell sends away, before anybody comes', () => {
        const plays = playsFor(state, 'player-1', CunningCard.Quell)
        const [choice] = prospectOf(plays, []).next
        assertExists(choice, 'Quell reaches a region')
        const settled = settledTransfers(prospectOf(plays, [choice]))
        expect(settled.map(({ faction, to }) => [faction, to])).toEqual([['welsh', SUPPLY]])
    })

    it('is nothing before the first press', () => {
        const plays = playsFor(state, 'player-1', ActionCard.Manoeuvre)
        expect(settledTransfers(prospectOf(plays, []))).toEqual([])
    })
})

it('sends the very followers pressed', () => {
    const plays = playsFor(state, 'player-1', ActionCard.Manoeuvre)
    for (const play of plays.slice(0, 40)) {
        const picks = play.steps.flat().map((choice) => pressed(choice))
        const sent = followersFor(state, play.transfers, picks).map(({ followerId }) => followerId)
        expect(sent.toSorted()).toEqual(picks.map(({ followerId }) => followerId).toSorted())
    }
})
