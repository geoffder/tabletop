import {
    GameSession,
    undoableStagedSelection,
    type PresentedTransition,
    type TitlePreferences
} from '@tabletop/frontend-components'
import type { GameAction } from '@tabletop/common'
import {
    ActionType,
    BuildFence,
    FendoPreferenceDefinition,
    isMovePawn,
    MovePawn,
    PlacePawn,
    type Edge,
    type FendoGameState,
    type FendoPreferences,
    type HydratedFendoGameState,
    type Pawn,
    type PawnColor,
    type PawnId,
    type Square
} from '@tabletop/fendo'
import { FendoStageOrder, setFendoSelection, type FendoSelection } from './stagedSelection.js'
import { quarterTurnsOf, type QuarterTurns } from '$lib/board/view.js'

// Lets the session stop the move the board animator is playing.
export type MoveInterrupter = {
    // Lands the move at once; the rest of its replay still plays.
    interrupt(): void
    // Lands it and drops the rest of its replay: another state is being shown.
    abandon(): void
}

type SessionOptions = ConstructorParameters<
    typeof GameSession<FendoGameState, HydratedFendoGameState>
>[0]

export class FendoGameSession extends GameSession<FendoGameState, HydratedFendoGameState> {
    selection: FendoSelection = $state({})
    // Anyone but the selection's owner, as the harness's Non-active view can be after an Undo,
    // sees none of it, and Undo passes it by.
    private selectionOwner: string | undefined = $state()
    private ownSelection: FendoSelection = $derived(
        this.selectionOwner !== undefined && this.selectionOwner === this.myPlayer?.id
            ? this.selection
            : {}
    )
    // The move your own Undo takes back, whose pawn is chosen again as it lands.
    private undoingMove: MovePawn | undefined
    moveInterrupter: MoveInterrupter | undefined

    constructor(options: SessionOptions) {
        super(options)
        this.localSelections.register(
            undoableStagedSelection(
                FendoStageOrder,
                () => this.ownSelection,
                (selection) => this.select(selection)
            )
        )
    }

    readonly preferences: TitlePreferences<typeof FendoPreferences> =
        this.createPreferences(FendoPreferenceDefinition)

    showCoordinates: boolean = $derived(this.preferences.values.showCoordinates)

    // The coordinates take room round the board, so the move in flight lands first.
    toggleCoordinates() {
        this.moveInterrupter?.interrupt()
        this.preferences.set({ showCoordinates: !this.showCoordinates })
    }

    // The board seen from straight above rather than from the near side of the table.
    flatBoard: boolean = $derived(this.preferences.values.flatBoard)

    toggleFlatBoard() {
        this.moveInterrupter?.interrupt()
        this.preferences.set({ flatBoard: !this.flatBoard })
    }

    // How far the board is turned clockwise from White's side, a quarter at a time.
    quarterTurns: QuarterTurns = $derived(quarterTurnsOf(this.preferences.values.quarterTurns))

    // A quarter turn clockwise, or anticlockwise with `way` -1.
    turnBoard(way: 1 | -1 = 1) {
        this.moveInterrupter?.interrupt()
        this.preferences.set({ quarterTurns: (this.quarterTurns + way + 4) % 4 })
    }

    // Each closed area tinted in its owner's colour.
    showAreas: boolean = $derived(this.preferences.values.showAreas)

    toggleAreas() {
        this.preferences.set({ showAreas: !this.showAreas })
    }

    private canAct(type: ActionType): boolean {
        return !this.isViewingHistory && this.isMyTurn && this.validActionTypes.includes(type)
    }

    canMove = $derived(this.canAct(ActionType.MovePawn))
    canBuild = $derived(this.canAct(ActionType.BuildFence))
    canPlace = $derived(this.canAct(ActionType.PlacePawn))

    myColor: PawnColor | undefined = $derived(
        this.myPlayer ? this.gameState.colorOf(this.myPlayer.id) : undefined
    )

    // The pawn that moved this turn and must now fence, when it is yours to build.
    builder: Pawn | undefined = $derived(
        this.canBuild && this.gameState.builderId !== undefined
            ? this.gameState.board.pawn(this.gameState.builderId)
            : undefined
    )

    // Your pawns that may move or fence this turn.
    choosable: readonly Pawn[] = $derived(
        this.canMove && this.myPlayer && this.gameState.builderId === undefined
            ? this.gameState.builders(this.myPlayer.id).map((id) => this.gameState.board.pawn(id))
            : []
    )

    // The next pawn of your reserve, while you may place one.
    reservePawn: PawnId | undefined = $derived(
        this.canPlace && this.myPlayer ? this.gameState.reserveOf(this.myPlayer.id)[0] : undefined
    )

    chosen: Pawn | undefined = $derived(
        this.choosable.find((pawn) => pawn.id === this.ownSelection.pawn?.value)
    )

    placing: boolean = $derived(
        this.reservePawn !== undefined && this.ownSelection.pawn?.value === this.reservePawn
    )

    destinations: ReadonlySet<Square> = $derived(
        new Set(this.chosen ? this.gameState.board.moveTargets(this.chosen.id) : [])
    )

    // The grooves the pawn chosen, or the one that has just moved, may fence.
    grooves: ReadonlySet<Edge> = $derived.by(() => {
        const pawn = this.builder ?? this.chosen
        return new Set(pawn ? this.gameState.board.legalFences(pawn.square) : [])
    })

    placements: ReadonlySet<Square> = $derived(
        new Set(this.placing && this.myPlayer ? this.gameState.placements(this.myPlayer.id) : [])
    )

    colorOf(playerId: string): PawnColor {
        return this.gameState.colorOf(playerId)
    }

    // Once an action is played, its motion runs on the state it started from, whose choices still
    // show as they fade; taps on them do nothing until the new state lands.
    private get moving(): boolean {
        return this.updatingVisibleState
    }

    override willUndo(action: GameAction): void {
        this.undoingMove = isMovePawn(action) ? action : undefined
    }

    // The state being presented, as no more than its identity: nothing may show it before it is
    // published.
    get presenting(): object | undefined {
        return this.incomingGameState
    }

    // The move your own Undo takes back from `to`, whose pawn is chosen again. None when the
    // view passes to the other player as the Undo lands, as the harness's Non-active view does.
    restagedMove(to: Pick<FendoGameState, 'actionCount'>): MovePawn | undefined {
        const move = this.undoingMove
        if (move === undefined || move.index !== to.actionCount) return undefined
        return this.isViewingAsNonActivePlayer ? undefined : move
    }

    // Undoing your move sends the pawn home and leaves it chosen; the next Undo lets it go.
    override beforeNewState({ kind }: PresentedTransition): void {
        if (kind === 'view-switch') this.moveInterrupter?.abandon()
        const incoming = this.incomingGameState
        const move = kind === 'undo' && incoming ? this.restagedMove(incoming) : undefined
        if (move) {
            this.selection = setFendoSelection({}, 'pawn', move.pawnId)
            this.selectionOwner = move.playerId
        }
        this.undoingMove = undefined
    }

    // Tapping where there is nothing to choose lets go of a chosen pawn, or of placing one.
    letGo() {
        if (this.moving || (this.chosen === undefined && !this.placing)) return
        this.select(setFendoSelection(this.ownSelection, 'pawn', undefined))
    }

    isChoosable(id: PawnId): boolean {
        return this.choosable.some((pawn) => pawn.id === id)
    }

    choosePawn(id: PawnId) {
        if (this.moving || !this.isChoosable(id)) return
        const same = this.chosen?.id === id
        this.select(setFendoSelection(this.ownSelection, 'pawn', same ? undefined : id))
    }

    // The prompt's Place button: places a pawn next, or stops.
    togglePlacing() {
        if (this.moving || this.reservePawn === undefined) return
        this.select(
            setFendoSelection(
                this.ownSelection,
                'pawn',
                this.placing ? undefined : this.reservePawn
            )
        )
    }

    // A square tapped: a destination for the chosen pawn, a square to place on, or a pawn of
    // yours to choose.
    async chooseSquare(square: Square) {
        if (this.moving) return
        if (this.chosen && this.destinations.has(square)) {
            await this.applyAction(
                this.createPlayerAction(MovePawn, { pawnId: this.chosen.id, to: square })
            )
            return
        }
        if (this.placing && this.placements.has(square)) {
            await this.applyAction(this.createPlayerAction(PlacePawn, { to: square }))
            return
        }
        const pawn = this.gameState.board.pawnAt(square)
        if (pawn !== undefined && this.isChoosable(pawn.id)) this.choosePawn(pawn.id)
        else this.letGo()
    }

    async chooseGroove(edge: Edge) {
        const pawn = this.builder ?? this.chosen
        if (this.moving || pawn === undefined || !this.grooves.has(edge)) return
        await this.applyAction(this.createPlayerAction(BuildFence, { pawnId: pawn.id, edge }))
    }

    private select(selection: FendoSelection) {
        this.selection = selection
        this.selectionOwner = this.myPlayer?.id
    }
}
