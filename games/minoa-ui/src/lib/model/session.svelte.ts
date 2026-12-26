import { CARD } from '$lib/animators/motion.js'
import {
    GameSession,
    type PresentedTransition,
    type TitlePreferences
} from '@tabletop/frontend-components'
import type { GameAction } from '@tabletop/common'
import {
    ActionType,
    INNER_LINES,
    MinoaPreferenceDefinition,
    PlaceStick,
    type HydratedMinoaGameState,
    type MinoaGameState,
    type MinoaPreferences,
    type SeatColor
} from '@tabletop/minoa'
import { viewOf, type BoardView } from '$lib/board/geometry.js'
import { boardNotation, type BoardNotation } from '$lib/board/coordinates.js'
import { lastMoveOf, type LastMove } from '$lib/board/lastMove.js'
import { historyEntries, type HistoryEntry } from '$lib/history/historyEntries.js'

// Lets the session stop the motion an animator is playing.
export type MoveInterrupter = {
    // Lands the move at once; the rest of its replay still plays.
    interrupt(): void
    // Lands it and drops the rest of its replay: another state is being shown.
    abandon(): void
    // Another state is about to be shown.
    stateReplaced(): void
}

export class MinoaGameSession extends GameSession<MinoaGameState, HydratedMinoaGameState> {
    readonly moveInterrupters = new Set<MoveInterrupter>()

    readonly preferences: TitlePreferences<typeof MinoaPreferences> =
        this.createPreferences(MinoaPreferenceDefinition)

    showCoordinates: boolean = $derived(this.preferences.values.showCoordinates)
    // The board seen from the far side, half a turn round.
    turned: boolean = $derived(this.preferences.values.turned)

    toggleCoordinates() {
        this.interruptMoves()
        this.preferences.set({ showCoordinates: !this.showCoordinates })
    }

    toggleTurned() {
        this.interruptMoves()
        this.preferences.set({ turned: !this.turned })
    }

    // The state a move leads to, set by the board while the move plays, so the turn passes on the
    // players' cards as it plays, their water full as it ends, rather than after it. Read only
    // while the move plays (`cardState`).
    turnAhead: HydratedMinoaGameState | undefined = $state()
    // How long the cards' water takes to rise and fall, in seconds, set by the board with it.
    cardFill: number = $state(CARD.rest)
    // The state the players' cards show.
    get cardState(): HydratedMinoaGameState {
        return this.moving && this.turnAhead !== undefined ? this.turnAhead : this.gameState
    }

    // A move's motion is laid out in the view it started in, so changing it lands the move.
    private interruptMoves() {
        for (const interrupter of this.moveInterrupters) interrupter.interrupt()
    }

    // The actions the shown state was reached by: `actions` runs ahead of the board while a
    // move plays.
    private shownActions: GameAction[] = $derived(this.actions.slice(0, this.gameState.actionCount))
    lastEntry: HistoryEntry | undefined = $derived(historyEntries(this.shownActions).at(-1))
    lastMove: LastMove | undefined = $derived(lastMoveOf(this.lastEntry, this.gameState))

    view: BoardView = $derived(viewOf(this.turned))
    notation: BoardNotation = $derived(boardNotation(this.view))

    canPlace: boolean = $derived(
        !this.isViewingHistory &&
            this.isMyTurn &&
            this.validActionTypes.includes(ActionType.PlaceStick)
    )

    myColor: SeatColor | undefined = $derived.by(() => {
        const playerId = this.myPlayer?.id
        return playerId === undefined ? undefined : this.gameState.sticksOf(playerId)
    })

    // The lines you may place a stick on.
    placements: number[] = $derived.by(() => {
        const playerId = this.myPlayer?.id
        return this.canPlace && playerId !== undefined ? this.gameState.placementsFor(playerId) : []
    })

    // Vacant inner lines a black stick may not go on, as it would close off a region with no
    // edge line.
    forbidden: number[] = $derived.by(() => {
        if (!this.canPlace) return []
        const allowed = new Set(this.gameState.board.blackLines())
        return INNER_LINES.filter(
            (line) => this.gameState.board.isVacant(line) && !allowed.has(line)
        )
    })

    // Once a move is played, its motion runs on the state it started from; taps and hovers do
    // nothing until the new state lands.
    get moving(): boolean {
        return this.updatingVisibleState
    }

    // The state the presenter is showing next, while a step plays.
    get presentingState(): HydratedMinoaGameState | undefined {
        return this.incomingGameState
    }

    override beforeNewState({ kind }: PresentedTransition): void {
        for (const interrupter of this.moveInterrupters) {
            if (kind === 'view-switch') interrupter.abandon()
            interrupter.stateReplaced()
        }
    }

    async place(line: number) {
        if (this.moving || !this.placements.includes(line)) return
        await this.applyAction(this.createPlayerAction(PlaceStick, { line }))
    }
}
