import {
    GameSession,
    type PresentedTransition,
    undoableStagedSelection
} from '@tabletop/frontend-components'
import { assertExists } from '@tabletop/common'
import {
    ActionType,
    type Card,
    CunningCard,
    type Faction,
    factionOf,
    type FollowerId,
    type FollowersByRegion,
    type HydratedKingIsDeadGameState,
    type KingIsDeadProjectedState,
    Pass,
    PlayCard,
    type RankedFaction,
    powerRanking,
    type Region,
    REGIONS,
    SUPPLY,
    SummonFollower
} from '@tabletop/king-is-dead'
import { turnRestart, type TurnRestart } from '$lib/history/turnRestart.js'
import {
    type Choice,
    choiceKey,
    followersFor,
    type Pick,
    type Play,
    playsFor,
    type Prospect,
    prospectOf,
    settledTransfers
} from './choices.js'
import {
    addPick,
    type KingIsDeadSelection,
    KingIsDeadStageOrder,
    setKingIsDeadSelection
} from './stagedSelection.js'

// Lets the session stop the motion an animator is playing.
export type MoveInterrupter = {
    // Lands it at once and drops the rest of its replay: another state is being shown.
    abandon(): void
}

// Told just before a choice changes what the board shows.
export type StagingFollower = { staging(): void }

// A card in the viewer's hand; the two Assembles are told apart by their copy.
export type HeldCard = { card: Card; copy: number }

// Who stands where, and in which order the regions come up, as the choices made would have it.
export type Arrangement = {
    followers: Readonly<FollowersByRegion>
    supply: readonly FollowerId[]
    undecided: readonly Region[]
}

type SessionOptions = ConstructorParameters<
    typeof GameSession<KingIsDeadProjectedState, HydratedKingIsDeadGameState>
>[0]

const NO_PICKS: readonly Pick[] = []

export class KingIsDeadGameSession extends GameSession<
    KingIsDeadProjectedState,
    HydratedKingIsDeadGameState
> {
    selection: KingIsDeadSelection = $state.raw({})
    // Anyone but the selection's owner, as the harness's Non-active view can be after an Undo,
    // sees none of it, and Undo passes it by.
    private selectionOwner: string | undefined = $state()
    private ownSelection: KingIsDeadSelection = $derived(
        this.selectionOwner !== undefined && this.selectionOwner === this.myPlayer?.id
            ? this.selection
            : {}
    )
    // Played already: its action is on its way, so there is nothing left for Undo to let go of.
    private spent = false
    readonly interrupters = new Set<MoveInterrupter>()
    readonly stagingFollowers = new Set<StagingFollower>()

    constructor(options: SessionOptions) {
        super(options)
        const staged = undoableStagedSelection(
            KingIsDeadStageOrder,
            () => this.ownSelection,
            (selection) => this.select(selection)
        )
        this.localSelections.register({
            ...staged,
            undo: () => !this.spent && staged.undo()
        })
    }

    canPlay = $derived(this.canAct(ActionType.PlayCard))
    canPass = $derived(this.canAct(ActionType.Pass))
    canSummon = $derived(this.canAct(ActionType.SummonFollower))
    acting = $derived(this.canPass || this.canSummon)

    private me = $derived(
        this.myPlayer ? this.gameState.findPlayerState(this.myPlayer.id) : undefined
    )

    // The hand on show: your own, where you have a seat.
    hand: readonly HeldCard[] | undefined = $derived.by(() => {
        if (this.me === undefined) return undefined
        const cards: Card[] = [...this.me.hand, ...(this.me.cunning ?? [])]
        return cards.map((card, index) => ({
            card,
            copy: cards.slice(0, index).filter((other) => other === card).length
        }))
    })

    // The factions by power as the map stands.
    ranking: readonly RankedFaction[] = $derived(powerRanking(this.gameState.struggles))

    // A card being read while there is nothing to play it for.
    private reading: Card | undefined = $derived.by(() => {
        void this.gameState
        return undefined
    })
    cardRead: Card | undefined = $derived(
        this.reading !== undefined && this.hand?.some(({ card }) => card === this.reading)
            ? this.reading
            : undefined
    )

    chosenCard: Card | undefined = $derived.by(() => {
        const card = this.ownSelection.card?.value
        return card !== undefined && this.canPlay && this.hand?.some((held) => held.card === card)
            ? card
            : undefined
    })

    // Players whose latest card the chosen spy could copy.
    spiedPlayerIds: readonly string[] = $derived(
        this.chosenCard === CunningCard.Spy && this.myPlayer
            ? this.gameState.spiedPlayerIds(this.myPlayer.id)
            : []
    )

    private spiedPlayerId: string | undefined = $derived.by(() => {
        const spied = this.ownSelection.spied?.value
        return spied !== undefined && this.spiedPlayerIds.includes(spied) ? spied : undefined
    })

    choosingSpied: boolean = $derived(
        this.spiedPlayerIds.length > 0 && this.spiedPlayerId === undefined
    )

    // The card whose effect is being carried out: what a spy copies, once it is known.
    effectCard: Card | undefined = $derived.by(() => {
        if (this.chosenCard !== CunningCard.Spy) return this.chosenCard
        return this.spiedPlayerId === undefined
            ? undefined
            : this.gameState.getPlayerState(this.spiedPlayerId).topCard()
    })

    picks: readonly Pick[] = $derived(
        this.effectCard === undefined ? NO_PICKS : (this.ownSelection.picks?.value ?? NO_PICKS)
    )

    private plays: readonly Play[] = $derived.by(() =>
        this.effectCard === undefined || this.myPlayer === undefined
            ? []
            : playsFor(this.gameState, this.myPlayer.id, this.effectCard)
    )

    private prospect: Prospect = $derived(prospectOf(this.plays, this.picks))

    // Whether the card chosen can do nothing as things are, and would be played for the summons
    // alone.
    isIdle: boolean = $derived(
        this.chosenCard !== undefined && !this.choosingSpied && this.plays.length === 0
    )

    // What may be pressed next, on a card's way or to summon. The choices leave the table as soon
    // as an action is played on them.
    choices: ReadonlyMap<string, Choice> = $derived.by(() => {
        if (this.updatingVisibleState) return new Map()
        const next = this.canSummon ? this.summonable() : this.prospect.next
        return new Map(next.map((choice) => [choiceKey(choice), choice]))
    })

    private summonable(): Choice[] {
        return REGIONS.flatMap((region) => {
            const factions = new Set(this.gameState.followers[region].map(factionOf))
            return [...factions].map((faction): Choice => ({ kind: 'follower', region, faction }))
        })
    }

    offers(choice: Choice): boolean {
        return this.choices.has(choiceKey(choice))
    }

    // The map as the picks made have it so far.
    arrangement: Arrangement = $derived.by(() => {
        const state = this.gameState
        const { undecided } = state
        if (this.picks.length === 0) {
            return { followers: state.followers, supply: state.supply(), undecided }
        }
        const moves = followersFor(state, settledTransfers(this.prospect), this.picks)
        const followers = { ...state.followers }
        let supply = state.supply()
        for (const { followerId, to } of moves) {
            for (const region of REGIONS) {
                followers[region] = followers[region].filter((id) => id !== followerId)
            }
            supply = supply.filter((id) => id !== followerId)
            if (to === SUPPLY) supply = [...supply, followerId]
            else followers[to] = [...followers[to], followerId]
        }
        return { followers, supply, undecided: this.orderChosen(undecided) }
    })

    private orderChosen(undecided: readonly Region[]): readonly Region[] {
        const [one, other] = this.negotiated
        if (one === undefined || other === undefined) return undecided
        return undecided.map((region) => (region === one ? other : region === other ? one : region))
    }

    // The regions picked to trade places, first and second.
    negotiated: readonly Region[] = $derived(
        this.picks.flatMap((pick) => (pick.kind === 'place' ? pick.region : []))
    )

    // Followers pressed who are still where they stood.
    lifted: ReadonlySet<FollowerId> = $derived.by(() => {
        const standing = new Set(REGIONS.flatMap((region) => this.arrangement.followers[region]))
        return new Set(
            this.picks.flatMap(({ followerId }) =>
                followerId !== undefined && standing.has(followerId) ? followerId : []
            )
        )
    })

    // Who comes next from the supply when they come one faction at a time.
    arrivalsLeft: readonly Faction[] = $derived.by(() => {
        const [play] = this.prospect.plays
        return (
            play?.transfers
                .filter(({ from }) => from === SUPPLY)
                .slice(this.picks.length)
                .map(({ faction }) => faction) ?? []
        )
    })

    chooseCard(card: Card) {
        if (this.updatingVisibleState) return
        if (!this.canPlay || card === CunningCard.Plot) {
            this.reading = this.reading === card ? undefined : card
            return
        }
        this.reading = undefined
        const same = this.chosenCard === card
        this.select(setKingIsDeadSelection(this.ownSelection, 'card', same ? undefined : card))
    }

    chooseSpied(playerId: string) {
        if (this.updatingVisibleState || !this.spiedPlayerIds.includes(playerId)) return
        this.select(setKingIsDeadSelection(this.ownSelection, 'spied', playerId))
    }

    chooseRegion(region: Region) {
        const into: Choice = { kind: 'region', region }
        return this.pick(this.offers(into) ? into : { kind: 'place', region })
    }

    chooseSupply(faction: Faction) {
        return this.pick({ kind: 'supply', faction })
    }

    async chooseFollower(region: Region, followerId: FollowerId) {
        const choice: Choice = { kind: 'follower', region, faction: factionOf(followerId) }
        if (!this.canSummon) return this.pick({ ...choice, followerId })
        if (this.offers(choice)) {
            await this.act(this.createPlayerAction(SummonFollower, { followerId }))
        }
    }

    // The press that leaves only one way to carry out the card plays it.
    private async pick(pick: Pick) {
        if (!this.offers(pick)) return
        const picks = [...this.picks, pick]
        const [play, ...others] = prospectOf(this.plays, picks).plays
        assertExists(play, 'What is offered leads somewhere')
        if (others.length > 0) this.select(addPick(this.ownSelection, pick))
        else await this.playCard(play, picks)
    }

    private async playCard(play?: Play, picks: readonly Pick[] = []) {
        assertExists(this.chosenCard, 'A card is chosen')
        await this.act(
            this.createPlayerAction(PlayCard, {
                card: this.chosenCard,
                moves: play ? followersFor(this.gameState, play.transfers, picks) : [],
                ...(this.spiedPlayerId === undefined ? {} : { spiedPlayerId: this.spiedPlayerId }),
                ...(play?.negotiation ? { negotiation: { ...play.negotiation } } : {})
            })
        )
    }

    async playIdly() {
        if (this.isIdle && !this.updatingVisibleState) await this.playCard()
    }

    async pass() {
        if (!this.canPass || this.updatingVisibleState) return
        await this.act(this.createPlayerAction(Pass, {}))
    }

    // Whether everyone else has passed, so that one more pass decides the contested region.
    passDecides: boolean = $derived.by(() => {
        const { passedPlayerIds, players } = this.gameState
        const others = players.filter(({ playerId }) => playerId !== this.myPlayer?.id)
        return others.every(
            (player) => passedPlayerIds.includes(player.playerId) || player.cardsLeft() === 0
        )
    })

    // Tapping where there is nothing to choose lets go of the latest choice on the map.
    letGo() {
        if (this.updatingVisibleState || this.spent) return
        const previous = this.ownSelection.picks
        if (previous === undefined) return
        const { picks: _, ...rest } = this.ownSelection
        this.select(previous.previous ? { ...rest, picks: previous.previous } : rest)
    }

    private async act(action: Parameters<KingIsDeadGameSession['applyAction']>[0]) {
        const acted = this.applyAction(action)
        this.spent = this.ownSelection.card !== undefined && this.updatingVisibleState
        await acted
    }

    private canAct(type: ActionType): boolean {
        return !this.isViewingHistory && this.isMyTurn && this.validActionTypes.includes(type)
    }

    turnRestart: TurnRestart | undefined = $derived.by(() => {
        if (this.isViewingHistory || this.myPlayer === undefined) return undefined
        // At a shared screen Undo reaches into the turn of the player before.
        if (this.undoableAction?.playerId !== this.myPlayer.id) return undefined
        const reach = this.actions.length - this.undoableActions({ stopAtReveal: false }).length
        return turnRestart(this.actions, reach, this.undoableAction)
    })

    async restartTurn() {
        const target = this.turnRestart?.target
        if (target === undefined || this.busy) return
        await this.undoCommittedAction(target)
    }

    override beforeNewState({ kind }: PresentedTransition): void {
        if (kind === 'view-switch') {
            for (const interrupter of this.interrupters) interrupter.abandon()
        }
    }

    private select(selection: KingIsDeadSelection) {
        for (const follower of this.stagingFollowers) follower.staging()
        this.spent = false
        this.selection = selection
        this.selectionOwner = this.myPlayer?.id
    }
}
