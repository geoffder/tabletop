import {
    GameSession,
    undoableStagedSelection,
    type PresentedTransition,
    type TitlePreferences
} from '@tabletop/frontend-components'
import type { GameAction } from '@tabletop/common'
import {
    ActionType,
    AlienCityPreferenceDefinition,
    Build,
    CapTower,
    GUILDS,
    isBuild,
    SkipCap,
    StructureKind,
    TOWER_GUILDS,
    type AlienCityGameState,
    type AlienCityPreferences,
    type Guild,
    type HydratedAlienCityBoard,
    type HydratedAlienCityGameState,
    type Lot,
    type Side,
    type StructureId
} from '@tabletop/alien-city'
import {
    AlienCityStageOrder,
    setAlienCitySelection,
    type AlienCitySelection
} from './stagedSelection.js'
import { towerValues, valueChanges, type TowerValue, type ValueChange } from './cityValues.js'
import { turnRestart, type TurnRestart } from '$lib/history/turnRestart.js'

// Lets the session stop the move the board animator is playing.
export type MoveInterrupter = {
    // Lands the move at once; the rest of its replay still plays.
    interrupt(): void
    // Lands it and drops the rest of its replay: another state is being shown.
    abandon(): void
}

// A kind of structure a builder may build: its kind and guild, how many are left in their supply
// and the lots it may go on now.
export type StructureChoice = {
    key: string
    kind: StructureKind
    guild: Guild
    left: number
    lots: readonly Lot[]
}

// A build weighed before it is made: the structure, the city with it built, and the towers whose
// value it changes.
export type BuildPreview = {
    lot: Lot
    structureId: StructureId
    kind: StructureKind
    guild: Guild
    board: HydratedAlienCityBoard
    values: ReadonlyMap<StructureId, TowerValue>
    changes: readonly ValueChange[]
}

export function structureKey(kind: StructureKind, guild: Guild): string {
    return `${kind}-${guild}`
}

type SessionOptions = ConstructorParameters<
    typeof GameSession<AlienCityGameState, HydratedAlienCityGameState>
>[0]

export class AlienCityGameSession extends GameSession<
    AlienCityGameState,
    HydratedAlienCityGameState
> {
    selection: AlienCitySelection = $state({})
    // Anyone but the selection's owner, as the harness's Non-active view can be after an Undo,
    // sees none of it, and Undo passes it by.
    private selectionOwner: string | undefined = $state()
    private ownSelection: AlienCitySelection = $derived(
        this.selectionOwner !== undefined && this.selectionOwner === this.myPlayer?.id
            ? this.selection
            : {}
    )
    // The build your own Undo takes back, whose structure is chosen again as it lands.
    private undoingBuild: Build | undefined
    moveInterrupter: MoveInterrupter | undefined

    constructor(options: SessionOptions) {
        super(options)
        this.localSelections.register(
            undoableStagedSelection(
                AlienCityStageOrder,
                () => this.ownSelection,
                (selection) => this.select(selection)
            )
        )
    }

    readonly preferences: TitlePreferences<typeof AlienCityPreferences> = this.createPreferences(
        AlienCityPreferenceDefinition
    )

    showCoordinates: boolean = $derived(this.preferences.values.showCoordinates)

    // The coordinates take room round the board, so the move in flight lands first.
    toggleCoordinates() {
        this.moveInterrupter?.interrupt()
        this.preferences.set({ showCoordinates: !this.showCoordinates })
    }

    // The city seen from straight above rather than from the near side of the table.
    flatBoard: boolean = $derived(this.preferences.values.flatBoard)

    toggleFlatBoard() {
        this.moveInterrupter?.interrupt()
        this.preferences.set({ flatBoard: !this.flatBoard })
    }

    // The streets no build may take, paved.
    showLockedStreets: boolean = $derived(this.preferences.values.showLockedStreets)

    toggleLockedStreets() {
        this.preferences.set({ showLockedStreets: !this.showLockedStreets })
    }

    // The whole street network, every empty lot, as a dotted lane under any paving.
    showPlannedStreets: boolean = $derived(this.preferences.values.showPlannedStreets)

    togglePlannedStreets() {
        this.preferences.set({ showPlannedStreets: !this.showPlannedStreets })
    }

    // Each tower's value on a badge beside it.
    showValues: boolean = $derived(this.preferences.values.showValues)

    toggleValues() {
        this.preferences.set({ showValues: !this.showValues })
    }

    // The Looney Labs edition's emblems on the tiles rather than the piecepack suits.
    looneyEmblems: boolean = $derived(this.preferences.values.looneyEmblems)

    toggleLooneyEmblems() {
        this.preferences.set({ looneyEmblems: !this.looneyEmblems })
    }

    // While the board explains a tower, the lots taking no part in it darkened.
    spotlight: boolean = $derived(this.preferences.values.spotlight)

    toggleSpotlight() {
        this.preferences.set({ spotlight: !this.spotlight })
    }

    canBuild = $derived(this.canAct(ActionType.Build))
    canCap = $derived(this.canAct(ActionType.CapTower))

    mySide: Side | undefined = $derived(
        this.myPlayer ? this.gameState.sideOf(this.myPlayer.id) : undefined
    )

    sideOf(playerId: string): Side {
        return this.gameState.sideOf(playerId)
    }

    values: ReadonlyMap<StructureId, TowerValue> = $derived(towerValues(this.gameState.board))

    // The kinds of structure left in your supply, towers first, while you are to build.
    choices: readonly StructureChoice[] = $derived.by(() => {
        const player = this.myPlayer
        if (!this.canBuild || player === undefined) return []
        const unbuilt = this.gameState.unbuilt(player.id)
        const kinds = [
            ...TOWER_GUILDS.map((guild) => ({ kind: StructureKind.Tower, guild })),
            ...GUILDS.map((guild) => ({ kind: StructureKind.Dome, guild }))
        ]
        return kinds.flatMap(({ kind, guild }) => {
            const left = unbuilt.filter((piece) => piece.kind === kind && piece.guild === guild)
            if (left.length === 0) return []
            return [
                {
                    key: structureKey(kind, guild),
                    kind,
                    guild,
                    left: left.length,
                    lots: this.gameState.board.legalLots(kind, guild)
                }
            ]
        })
    })

    private buildable: readonly StructureChoice[] = $derived(
        this.choices.filter((choice) => choice.lots.length > 0)
    )

    // The structure chosen to build; the only one that can be built, if only one can.
    chosen: StructureChoice | undefined = $derived.by(() => {
        const key = this.ownSelection.structure?.value
        const picked = this.buildable.find((choice) => choice.key === key)
        if (picked) return picked
        return this.buildable.length === 1 ? this.buildable[0] : undefined
    })

    legalLots: ReadonlySet<Lot> = $derived(new Set(this.chosen?.lots ?? []))

    // The lot a touch has picked to build on.
    stagedLot: Lot | undefined = $derived.by(() => {
        const lot = this.ownSelection.lot?.value
        return lot !== undefined && this.legalLots.has(lot) ? lot : undefined
    })

    cappable: ReadonlySet<StructureId> = $derived(
        new Set(this.canCap ? this.gameState.board.uncappedTowers() : [])
    )

    // The tower a touch has picked to cap.
    stagedTower: StructureId | undefined = $derived.by(() => {
        const tower = this.ownSelection.tower?.value
        return tower !== undefined && this.cappable.has(tower) ? tower : undefined
    })

    // Where the pointer rests, which the board shows as it would be; none once a move is playing.
    private pointerLot: Lot | undefined = $state()
    private pointerTower: StructureId | undefined = $state()

    hoverLot(lot: Lot | undefined) {
        this.pointerLot = lot
    }

    hoverTower(tower: StructureId | undefined) {
        this.pointerTower = tower
    }

    // The lot shown as it would stand built on: the one pointed at, else the one a touch picked.
    previewLot: Lot | undefined = $derived.by(() => {
        if (this.updatingVisibleState) return undefined
        const pointed = this.pointerLot
        if (pointed !== undefined && this.legalLots.has(pointed)) return pointed
        return this.stagedLot
    })

    preview: BuildPreview | undefined = $derived.by(() => {
        const lot = this.previewLot
        const chosen = this.chosen
        const player = this.myPlayer
        if (lot === undefined || chosen === undefined || player === undefined) return undefined
        const next = this.gameState.nextStructure(player.id, chosen.kind, chosen.guild)
        if (next === undefined) return undefined
        const board = this.gameState.board.withBuilding(next.id, lot)
        const values = towerValues(board)
        return {
            lot,
            structureId: next.id,
            kind: chosen.kind,
            guild: chosen.guild,
            board,
            values,
            changes: valueChanges(this.values, values)
        }
    })

    // The tower whose value is explained on the board: the one pointed at, else the one a touch
    // picked to cap.
    focusTower: StructureId | undefined = $derived.by(() => {
        if (this.updatingVisibleState) return undefined
        const pointed = this.pointerTower
        if (pointed !== undefined && this.gameState.board.isBuilt(pointed)) return pointed
        return this.stagedTower
    })

    private canAct(type: ActionType): boolean {
        return !this.isViewingHistory && this.isMyTurn && this.validActionTypes.includes(type)
    }

    // Once an action is played, its motion runs on the state it started from, whose choices still
    // show as they fade; taps on them do nothing until the new state lands.
    private get moving(): boolean {
        return this.updatingVisibleState
    }

    override willUndo(action: GameAction): void {
        // A turn taken back whole starts with nothing chosen.
        const restarting = action.id === this.restartingFrom
        this.restartingFrom = undefined
        this.undoingBuild = isBuild(action) && !restarting ? action : undefined
    }

    // The turn Restart turn takes back: a build and the cap or skip after it, while Undo still
    // reaches the build.
    turnRestart: TurnRestart | undefined = $derived.by(() => {
        if (this.isViewingHistory || this.myPlayer === undefined) return undefined
        const reach = this.actions.length - this.undoableActions({ stopAtReveal: false }).length
        return turnRestart(this.actions, reach, this.undoableAction)
    })

    private restartingFrom: string | undefined

    async restartTurn() {
        const target = this.turnRestart?.target
        if (target === undefined || this.busy) return
        this.restartingFrom = target.id
        await this.undoCommittedAction(target)
    }

    // The state being presented, as no more than its identity: nothing may show it before it is
    // published.
    get presenting(): object | undefined {
        return this.incomingGameState
    }

    // The build your own Undo takes back from `to`, whose structure is chosen again. None when the
    // view passes to the other player as the Undo lands, as the harness's Non-active view does.
    restagedBuild(to: Pick<AlienCityGameState, 'actionCount'>): Build | undefined {
        const build = this.undoingBuild
        if (build === undefined || build.index !== to.actionCount) return undefined
        return this.isViewingAsNonActivePlayer ? undefined : build
    }

    // Undoing your build takes the structure off and leaves its kind chosen.
    override beforeNewState({ kind }: PresentedTransition): void {
        if (kind === 'view-switch') this.moveInterrupter?.abandon()
        const incoming = this.incomingGameState
        const build = kind === 'undo' && incoming ? this.restagedBuild(incoming) : undefined
        if (build) {
            this.selection = setAlienCitySelection(
                {},
                'structure',
                structureKey(build.kind, build.guild)
            )
            this.selectionOwner = build.playerId
        }
        this.undoingBuild = undefined
        this.pointerLot = undefined
        this.pointerTower = undefined
    }

    // Tapping where there is nothing to choose lets go of the lot or tower a touch picked.
    letGo() {
        if (this.moving) return
        if (this.stagedLot !== undefined) {
            this.select(setAlienCitySelection(this.ownSelection, 'lot', undefined))
        } else if (this.stagedTower !== undefined) {
            this.select(setAlienCitySelection(this.ownSelection, 'tower', undefined))
        }
    }

    chooseStructure(key: string) {
        if (this.moving) return
        const choice = this.buildable.find((candidate) => candidate.key === key)
        if (choice === undefined) return
        const same = this.ownSelection.structure?.value === key
        this.select(setAlienCitySelection(this.ownSelection, 'structure', same ? undefined : key))
    }

    // A lot chosen to build on. A touch first shows the build, as a pointer's hover does; the
    // second touch, or a click, builds.
    async chooseLot(lot: Lot, touch: boolean) {
        if (this.moving || !this.legalLots.has(lot)) return
        const chosen = this.chosen
        if (chosen === undefined) return
        if (touch && this.stagedLot !== lot) {
            let selection = this.ownSelection
            if (selection.structure?.value !== chosen.key) {
                selection = setAlienCitySelection(selection, 'structure', chosen.key)
            }
            this.select(setAlienCitySelection(selection, 'lot', lot))
            return
        }
        await this.build(lot)
    }

    async build(lot: Lot) {
        const chosen = this.chosen
        if (this.moving || chosen === undefined || !this.legalLots.has(lot)) return
        await this.applyAction(
            this.createPlayerAction(Build, { kind: chosen.kind, guild: chosen.guild, lot })
        )
    }

    // A tower chosen to cap: a touch first explains its value; the second touch, or a click, caps.
    async chooseTower(towerId: StructureId, touch: boolean) {
        if (this.moving || !this.cappable.has(towerId)) return
        if (touch && this.stagedTower !== towerId) {
            this.select(setAlienCitySelection(this.ownSelection, 'tower', towerId))
            return
        }
        await this.cap(towerId)
    }

    async cap(towerId: StructureId) {
        if (this.moving || !this.cappable.has(towerId)) return
        await this.applyAction(this.createPlayerAction(CapTower, { towerId }))
    }

    async skipCap() {
        if (this.moving || !this.canCap) return
        await this.applyAction(this.createPlayerAction(SkipCap, {}))
    }

    private select(selection: AlienCitySelection) {
        this.selection = selection
        this.selectionOwner = this.myPlayer?.id
    }
}
