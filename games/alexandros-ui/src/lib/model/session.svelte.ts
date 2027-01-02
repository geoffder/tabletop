import {
    GameSession,
    type PresentedTransition,
    type TitlePreferences,
    undoableStagedSelection
} from '@tabletop/frontend-components'
import {
    ActionType,
    type AlexandrosPreferences,
    AlexandrosPreferenceDefinition,
    type AlexandrosProjectedState,
    type CardId,
    cardsOf,
    DrawCard,
    type Emblem,
    EMBLEMS,
    emblemOf,
    EndTurn,
    type Garrison,
    type GuardId,
    type HydratedAlexandrosGameState,
    LevyTaxes,
    type LineId,
    linesAlong,
    March,
    type MarchTarget,
    Occupy,
    type PointId,
    pointsOnShortestRoutes,
    type Province,
    type ProvinceMap,
    provincesWithin,
    DARK_WALLS,
    RecallGuard,
    type SpaceId,
    TakeCard
} from '@tabletop/alexandros'
import { lastTurn, type LastTurn } from '$lib/history/lastTurn.js'
import { turnRestart, type TurnRestart } from '$lib/history/turnRestart.js'
import {
    anotherGuard,
    fewestGuards,
    type Means,
    type OccupationPlan,
    planWith,
    pressedSpace,
    type Shortfall,
    shortfall,
    spared
} from './occupationPlan.js'
import { linesOnShortestRoutes, nextRoute, routeThrough, straightestRoute } from './routes.js'
import {
    type AlexandrosSelection,
    AlexandrosStageOrder,
    setAlexandrosSelection
} from './stagedSelection.js'

// Lets the session stop the motion an animator is playing.
export type MoveInterrupter = {
    // Lands it at once and drops the rest of its replay: another state is being shown.
    abandon(): void
}

export type MarchPlan = {
    cardId: CardId
    spaceId: SpaceId
    route: readonly PointId[]
    built: readonly LineId[]
    // Whether it takes a red wall, which makes this turn the last.
    red: boolean
    // Whether there is another way as short.
    hasOtherWays: boolean
    // Lines the other ways run along, where this one does not.
    otherLines: readonly LineId[]
    // Points another way could pass, other than those he may stop at.
    otherPoints: readonly PointId[]
    provinces: ProvinceMap
    // Provinces the new walls would close off or cut down.
    formed: readonly Province[]
}

export type ProvinceView = {
    province: Province
    garrison: Garrison | undefined
    mine: boolean
    // Whether the player to act could take it now.
    open: boolean
}

export type ChosenProvince = ProvinceView & {
    plan: OccupationPlan | undefined
    lacking: Shortfall | undefined
    // The cards of the hand it would cost, or would go towards it.
    wanted: readonly CardId[]
    // The emblems whose card could stay in the hand, a guard standing there instead.
    spared: ReadonlyMap<Emblem, SpaceId>
    given: readonly CardId[]
    // Whether the player turned out could keep cards of other emblems instead.
    canSwap: boolean
    canAddGuard: boolean
    // Emblems where a guard could stand instead, or as well.
    openSpaces: readonly SpaceId[]
}

export type Income = { playerId: string; amount: number }

type SessionOptions = ConstructorParameters<
    typeof GameSession<AlexandrosProjectedState, HydratedAlexandrosGameState>
>[0]

// Land no wall has closed off yet: most of the map, so its worth is not shown.
const WIDE_OPEN = 60

export class AlexandrosGameSession extends GameSession<
    AlexandrosProjectedState,
    HydratedAlexandrosGameState
> {
    selection: AlexandrosSelection = $state({})
    // Anyone but the selection's owner, as the harness's Non-active view can be after an Undo,
    // sees none of it, and Undo passes it by.
    private selectionOwner: string | undefined = $state()
    private ownSelection: AlexandrosSelection = $derived(
        this.selectionOwner !== undefined && this.selectionOwner === this.myPlayer?.id
            ? this.selection
            : {}
    )
    readonly interrupters = new Set<MoveInterrupter>()

    constructor(options: SessionOptions) {
        super(options)
        this.localSelections.register(
            undoableStagedSelection(
                AlexandrosStageOrder,
                () => this.ownSelection,
                (selection) => this.select(selection)
            )
        )
    }

    readonly preferences: TitlePreferences<typeof AlexandrosPreferences> = this.createPreferences(
        AlexandrosPreferenceDefinition
    )

    showValues: boolean = $derived(this.preferences.values.showValues)

    toggleValues() {
        this.preferences.set({ showValues: !this.showValues })
    }

    canMarch = $derived(this.canAct(ActionType.March))
    canDraw = $derived(this.canAct(ActionType.DrawCard))
    canTake = $derived(this.canAct(ActionType.TakeCard))
    canLevy = $derived(this.canAct(ActionType.LevyTaxes))
    canEndTurn = $derived(this.canAct(ActionType.EndTurn))
    acting = $derived(this.canMarch || this.canEndTurn)

    private me = $derived(
        this.myPlayer ? this.gameState.findPlayerState(this.myPlayer.id) : undefined
    )

    // The hand on show: your own, where you have one and may see it.
    hand: readonly CardId[] | undefined = $derived(this.me?.hand)

    handOf(emblem: Emblem): readonly CardId[] {
        return cardsOf(this.hand ?? [], emblem).toSorted((a, b) => a - b)
    }

    provinces: ProvinceMap = $derived(provincesWithin(new Set(this.gameState.walls)))

    // Red walls stand, so the game ends once the turn being played does.
    onLastTurn: boolean = $derived(
        this.gameState.usedRedWalls() && this.gameState.result === undefined
    )

    lastTurn: LastTurn = $derived(lastTurn(this.actions))

    // The march

    private targetsByCard: ReadonlyMap<CardId, readonly MarchTarget[]> = $derived.by(() => {
        const targets = new Map<CardId, readonly MarchTarget[]>()
        if (!this.canMarch) return targets
        for (const cardId of this.gameState.market) {
            if (cardId !== null) targets.set(cardId, this.gameState.targetsFor(cardId))
        }
        for (const emblem of EMBLEMS) {
            const cards = this.handOf(emblem)
            const [first] = cards
            if (first === undefined) continue
            const led = this.gameState.targetsFor(first)
            for (const cardId of cards) targets.set(cardId, led)
        }
        return targets
    })

    canMarchWith(cardId: CardId): boolean {
        return (this.targetsByCard.get(cardId)?.length ?? 0) > 0
    }

    chosenCard: CardId | undefined = $derived.by(() => {
        const cardId = this.ownSelection.card?.value
        return cardId !== undefined && this.canMarchWith(cardId) ? cardId : undefined
    })

    marchTargets: readonly MarchTarget[] = $derived(
        this.chosenCard === undefined ? [] : (this.targetsByCard.get(this.chosenCard) ?? [])
    )

    // The points Alexander may stop at, each with a space he would be marching to.
    marchPoints: ReadonlyMap<PointId, SpaceId> = $derived.by(() => {
        const points = new Map<PointId, SpaceId>()
        for (const { spaceId, points: corners } of this.marchTargets) {
            for (const point of corners) if (!points.has(point)) points.set(point, spaceId)
        }
        return points
    })

    // Whether the card stands for another emblem, none of its own being free.
    cardIsWild: boolean = $derived(
        this.chosenCard !== undefined &&
            this.gameState.isFaceUp(this.chosenCard) &&
            !this.gameState.emblemsLedToBy(this.chosenCard).includes(emblemOf(this.chosenCard))
    )

    marchPlan: MarchPlan | undefined = $derived.by(() => {
        const cardId = this.chosenCard
        const point = this.ownSelection.point?.value
        if (cardId === undefined || point === undefined) return undefined
        const spaceId = this.marchPoints.get(point)
        if (spaceId === undefined) return undefined
        const state = this.gameState
        const route = this.ownSelection.route?.value ?? straightestRoute(state.alexander, point)
        const built = state.newWallsOf(route) ?? []
        const walls = new Set([...state.walls, ...built])
        const provinces = provincesWithin(walls)
        const formed = provinces.provinces.filter(
            (province) =>
                province.spaces.length < WIDE_OPEN &&
                this.provinces.provinceOf(province.id).spaces.length !== province.spaces.length
        )
        const along = new Set(linesAlong(route))
        const elsewhere = [...pointsOnShortestRoutes(state.alexander, point)].filter(
            (candidate) => !route.includes(candidate)
        )
        return {
            cardId,
            spaceId,
            route,
            built,
            red: state.walls.length + built.length > DARK_WALLS,
            hasOtherWays: elsewhere.length > 0,
            otherLines: [...linesOnShortestRoutes(state.alexander, point)].filter(
                (line) => !along.has(line)
            ),
            otherPoints: elsewhere.filter((candidate) => !this.marchPoints.has(candidate)),
            provinces,
            formed
        }
    })

    // Whether the walls left allow the way shown; another way may need fewer.
    marchFits: boolean = $derived(
        this.marchPlan !== undefined &&
            this.gameState.newWallsOf(this.marchPlan.route) !== undefined
    )

    chooseMarchCard(cardId: CardId) {
        if (this.moving || !this.canMarchWith(cardId)) return
        this.select(
            setAlexandrosSelection(
                this.ownSelection,
                'card',
                this.chosenCard === cardId ? undefined : cardId
            )
        )
    }

    choosePoint(point: PointId) {
        if (this.moving || !this.marchPoints.has(point)) return
        const same = this.ownSelection.point?.value === point
        this.select(setAlexandrosSelection(this.ownSelection, 'point', same ? undefined : point))
    }

    chooseWayThrough(point: PointId) {
        const plan = this.marchPlan
        if (this.moving || plan === undefined || !plan.otherPoints.includes(point)) return
        this.select(
            setAlexandrosSelection(this.ownSelection, 'route', routeThrough(plan.route, point))
        )
    }

    goAnotherWay() {
        const plan = this.marchPlan
        if (this.moving || !plan?.hasOtherWays) return
        this.select(setAlexandrosSelection(this.ownSelection, 'route', nextRoute(plan.route)))
    }

    async march() {
        const plan = this.marchPlan
        if (this.moving || plan === undefined || !this.marchFits) return
        const reveals = this.gameState.isFaceUp(plan.cardId) && this.gameState.drawableCount() > 0
        await this.applyAction(
            this.createPlayerAction(March, {
                cardId: plan.cardId,
                spaceId: plan.spaceId,
                route: [...plan.route],
                ...(reveals ? { revealsInfo: true } : {})
            })
        )
    }

    // Provinces

    private means: Means | undefined = $derived.by(() => {
        const player = this.me
        if (player?.hand === undefined || !this.canEndTurn) return undefined
        return {
            hand: player.hand,
            guards: player.guardsInSupply().length,
            playerCount: this.gameState.numPlayers
        }
    })

    provinceViews: readonly ProvinceView[] = $derived.by(() =>
        this.provinces.provinces.map((province) => this.viewOf(province))
    )

    private viewOf(province: Province): ProvinceView {
        const garrison = this.gameState.garrisonOf(province)
        const mine = garrison !== undefined && garrison.playerId === this.myPlayer?.id
        const means = this.means
        const open =
            !mine &&
            means !== undefined &&
            province.emblemSpaces.length > 0 &&
            planWith(province, garrison, means, fewestGuards(province, garrison, means.hand)) !==
                undefined
        return { province, garrison, mine, open }
    }

    isWideOpen(province: Province): boolean {
        return province.spaces.length >= WIDE_OPEN
    }

    canChoose({ province, open }: ProvinceView): boolean {
        if (this.means === undefined || province.emblemSpaces.length === 0) return false
        return open || !this.isWideOpen(province)
    }

    chosenProvince: ChosenProvince | undefined = $derived.by(() => {
        const spaceId = this.ownSelection.province?.value
        const means = this.means
        if (spaceId === undefined || means === undefined) return undefined
        const view = this.viewOf(this.provinces.provinceOf(spaceId))
        const { province, garrison, mine } = view
        if (mine) {
            return {
                ...view,
                plan: undefined,
                lacking: undefined,
                wanted: [],
                spared: new Map(),
                given: [],
                canSwap: false,
                canAddGuard: false,
                openSpaces: []
            }
        }
        const guards =
            this.ownSelection.guards?.value ?? fewestGuards(province, garrison, means.hand)
        const plan = planWith(province, garrison, means, guards)
        const given = this.ownSelection.given?.value ?? plan?.cards.slice(0, plan.owed) ?? []
        const lacking = plan ? undefined : shortfall(province, garrison, means)
        const discarded = plan?.cards.filter((card) => !given.includes(card)) ?? []
        return {
            ...view,
            plan,
            lacking,
            wanted: plan?.cards ?? (lacking?.noGuard ? [] : (lacking?.held ?? [])),
            spared: plan ? spared(province, garrison, means, plan) : new Map(),
            given,
            canSwap: given.some((card) =>
                discarded.some((other) => emblemOf(other) !== emblemOf(card))
            ),
            canAddGuard:
                plan !== undefined &&
                anotherGuard(province, garrison, means, plan.guards) !== undefined,
            openSpaces:
                plan === undefined
                    ? []
                    : province.emblemSpaces.filter(
                          (space) =>
                              !plan.guards.includes(space) &&
                              pressedSpace(province, garrison, means, plan.guards, space) !==
                                  plan.guards
                      )
        }
    })

    chooseProvince(spaceId: SpaceId) {
        if (this.moving || this.means === undefined) return
        const id = this.provinces.provinceOf(spaceId).id
        const same = this.chosenProvince?.province.id === id
        const cleared = setAlexandrosSelection(this.ownSelection, 'province', undefined)
        this.select(same ? cleared : setAlexandrosSelection(cleared, 'province', id))
    }

    pressGuardSpace(spaceId: SpaceId) {
        const chosen = this.chosenProvince
        if (this.moving || this.means === undefined || chosen?.plan === undefined) return
        const { province, garrison, plan } = chosen
        const guards = pressedSpace(province, garrison, this.means, plan.guards, spaceId)
        if (guards === plan.guards) return
        this.select(setAlexandrosSelection(this.ownSelection, 'guards', guards))
    }

    // Keeps a card a province would cost by standing the guard on its emblem.
    spareCard(cardId: CardId) {
        const space = this.chosenProvince?.spared.get(emblemOf(cardId))
        if (space !== undefined) this.pressGuardSpace(space)
    }

    addGuard() {
        const chosen = this.chosenProvince
        if (this.moving || this.means === undefined || chosen?.plan === undefined) return
        const { province, garrison, plan } = chosen
        const guards = anotherGuard(province, garrison, this.means, plan.guards)
        if (guards === undefined) return
        this.select(setAlexandrosSelection(this.ownSelection, 'guards', guards))
    }

    // Swaps a card between those discarded and those the player turned out keeps.
    swapGiven(cardId: CardId) {
        const chosen = this.chosenProvince
        if (this.moving || chosen?.plan === undefined || chosen.plan.owed === 0) return
        const { given, plan } = chosen
        const kept = given.includes(cardId)
        const others = plan.cards.filter((card) => given.includes(card) !== kept)
        const other = others.find((card) => emblemOf(card) !== emblemOf(cardId)) ?? others[0]
        if (other === undefined) return
        const [out, back] = kept ? [cardId, other] : [other, cardId]
        this.select(
            setAlexandrosSelection(
                this.ownSelection,
                'given',
                given.map((card) => (card === out ? back : card))
            )
        )
    }

    async occupy() {
        const chosen = this.chosenProvince
        if (this.moving || chosen?.plan === undefined) return
        await this.applyAction(
            this.createPlayerAction(Occupy, {
                guardSpaceIds: [...chosen.plan.guards],
                cardIds: [...chosen.plan.cards],
                compensation: [...chosen.given]
            })
        )
    }

    async recall(guardId: GuardId) {
        if (this.moving || !this.canEndTurn) return
        await this.applyAction(this.createPlayerAction(RecallGuard, { guardId }))
    }

    // Taxes

    incomeOf(playerId: string): number {
        return this.gameState.incomeOf(playerId, this.provinces)
    }

    // The cards of the hand that would levy taxes: those of an emblem one's guards stand on.
    private levyCards: readonly CardId[] = $derived.by(() => {
        if (!this.canLevy || this.myPlayer === undefined) return []
        return this.gameState.levyEmblems(this.myPlayer.id).flatMap((emblem) => this.handOf(emblem))
    })

    canLevyWith(cardId: CardId): boolean {
        return this.levyCards.includes(cardId)
    }

    // The card taxes are being weighed with, while the map shows what everyone would take in.
    levyCard: CardId | undefined = $derived.by(() => {
        const chosen = this.ownSelection.levy?.value
        return chosen !== undefined && this.canLevyWith(chosen) ? chosen : undefined
    })
    levying: boolean = $derived(this.levyCard !== undefined)

    // The card out of its place and beside the prompt: to march or to levy taxes with.
    cardInPlay: CardId | undefined = $derived(this.chosenCard ?? this.levyCard)

    incomes: readonly Income[] = $derived(
        this.gameState.turnManager.turnOrder.map((playerId) => ({
            playerId,
            amount: this.incomeOf(playerId)
        }))
    )

    weighTaxes() {
        const [first] = this.levyCards
        if (this.moving || first === undefined) return
        const cleared = setAlexandrosSelection(this.ownSelection, 'card', undefined)
        this.select(this.levying ? cleared : setAlexandrosSelection(cleared, 'levy', first))
    }

    chooseLevyCard(cardId: CardId) {
        if (this.moving || !this.canLevyWith(cardId)) return
        this.select(
            setAlexandrosSelection(
                this.ownSelection,
                'levy',
                this.levyCard === cardId ? undefined : cardId
            )
        )
    }

    // Puts the card beside the prompt back where it came from.
    putBack() {
        if (this.chosenCard !== undefined) this.chooseMarchCard(this.chosenCard)
        else if (this.levyCard !== undefined) this.chooseLevyCard(this.levyCard)
    }

    async levyTaxes() {
        const cardId = this.levyCard
        if (this.moving || cardId === undefined) return
        await this.applyAction(this.createPlayerAction(LevyTaxes, { cardId }))
    }

    // Cards

    async drawCard() {
        if (this.moving || !this.canDraw) return
        await this.applyAction(this.createPlayerAction(DrawCard, { revealsInfo: true }))
    }

    async takeCard(cardId: CardId) {
        if (this.moving || !this.canTake || !this.gameState.isFaceUp(cardId)) return
        await this.applyAction(this.createPlayerAction(TakeCard, { cardId }))
    }

    async endTurn() {
        if (this.moving || !this.canEndTurn) return
        await this.applyAction(this.createPlayerAction(EndTurn, {}))
    }

    // Selections and history

    private canAct(type: ActionType): boolean {
        return !this.isViewingHistory && this.isMyTurn && this.validActionTypes.includes(type)
    }

    // Once an action is played, its motion runs on the state it started from, whose choices still
    // show; taps on them do nothing until the new state lands.
    private get moving(): boolean {
        return this.updatingVisibleState
    }

    // The choices on show, which leave the table as soon as an action is played on them.
    choicesShown: boolean = $derived(!this.updatingVisibleState)

    // Tapping where there is nothing to choose lets go of the latest choice on the map.
    letGo() {
        if (this.moving) return
        const { point, province, levy } = this.ownSelection
        if (point) this.select(setAlexandrosSelection(this.ownSelection, 'point', undefined))
        else if (province) {
            this.select(setAlexandrosSelection(this.ownSelection, 'province', undefined))
        } else if (levy) this.select(setAlexandrosSelection(this.ownSelection, 'levy', undefined))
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

    private select(selection: AlexandrosSelection) {
        this.selection = selection
        this.selectionOwner = this.myPlayer?.id
    }
}
