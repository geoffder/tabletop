# Fendo UI interaction visual contract

## Visual intents

- **The table.** Gerhards' wooden edition on a walnut table: a beech board milled into raised square tiles parted by grooves, a plain frame round them, black sticks lying in the grooves as fences, turned pawns lacquered cream for White and orange for Orange. All of it is ray traced ahead (`scripts/looks/*`, `pnpm run render-looks`) and seen from the near side of the table (tilt 0.75) or straight down. The panels are Fendo's own: the white pawns' cream lacquer edged in the sticks' black, set in the logo's capitals (Cinzel) with a book face (EB Garamond) for reading.
- **Choose a pawn.** On the viewer's turn, each of their pawns that may build this turn, moving first or not, stands in a cyan ring lying on its tile over a dark band. Tapping one (or Enter or Space on its square) chooses it: its ring thickens, the others fade back to 0.4 over 0.15 s, every square it may stop on shows a cyan spot, and each groove beside it where a fence may go now shows a cyan band. Tapping it again, or anything on the board that cannot be chosen, lets it go; tapping another of the viewer's pawns switches to it. The prompt reads "Choose a pawn, or [Place] one", then "Move D1, or fence beside it", the square name in the orange lacquer.
- **A move needs a fence.** A square is offered only if some fence could be built beside it once the pawn stands there, and a pawn is offered only if it can build somewhere, as the rules require.
- **Move it.** Tapping a spot moves the pawn there. A mouse or pen over a spot shows a faint pawn on that square. The pawn slides along the board the way it went, round its corner if it turned, eased in and out over 0.16 s plus 0.045 s a square, at most 0.5 s. The prompt then reads "Fence beside D3", and only that pawn's legal grooves show bands.
- **Build a fence.** Tapping a groove's band builds the fence: a black stick drops into the groove from above (0.22 s, gathering speed), bounces 3 units and settles (0.12 s), its shadow darkening on the tiles as it lands. A mouse or pen over a band shows a faint stick in it. Seen straight down, the stick shrinks onto the groove from 1.3 times its size instead.
- **Place a pawn.** The prompt's Place button stages the next pawn of the viewer's reserve: every empty square one of their pawns in the open area could reach in one move shows a cyan ring, and the prompt reads "Place on a ring, or [Move]". A mouse or pen over a ring shows a faint pawn there. Tapping a ring places the pawn: it drops from above (0.26 s) with a 4-unit bounce, its shadow waiting on the tile. With no pawn that may build, the prompt reads "[Place] a pawn"; tapping off lets go of placing.
- **Closed areas.** Each area fenced off round a single pawn is that pawn's colour's: its tiles carry a cream wash for White and an orange one for Orange (the Closed areas view option). The player cards count each colour's closed squares and the pawns still in hand.
- **Passing.** A player with no action passes. The banner and history say so on the turn before ("Bob must pass"), and the other player moves again, their prompt led by a black "Bob passes" tag.
- **Last turn.** The square the latest move left is outlined in gold dashes; the square it reached, or where a new pawn came in, carries a gold wash with a solid edge; the groove of the latest fence carries a gold band. All are read from the actions that led to the state shown.
- **The end.** The action panel shows the winner's pawn and "Alice wins" (or "You win") in capitals, then why: "Every area closed, 28 to 21", or "A majority of the board, 45 to 0" on the larger boards. The reason drops to a line of its own when the two don't fit side by side. A called game shows the shared called-game ending.
- **Board views.** A view menu at the board's bottom right (`ViewMenu.svelte`): its button (three sliders) opens a list of Coordinates, Closed areas, Top-down view (off by default) and a Turn board 90° row with a button at either end. The list stays open while options are changed, closing on a tap anywhere else or Escape. Each option is a title preference. Coordinates lie on the frame: letters along the columns' end nearest the viewer, numbers on the left.
- **Rules reference.** A (?) chip in the header opens the goal, a turn, moving, fences, and the larger board's majority and any handicap in force.
- **Replay a turn.** A turn or placement in the History panel is a button that replays it on the board. Called games are listed, not replayed.
- **At rest.** Page loads, server syncs and view switches show the board as it is. Reduced motion shows every state at rest.

## Coexistence and precedence

- **Shadows on the tiles.** Each pawn's and stick's shadow is a look of its own in the piece's group, drawn under its body, so it stays on the tiles as the body drops or lifts. Shadows are cast by a lamp to the near left, the board's own included; seen straight down the lamp is steeper, so shadows are short.
- **Far to near.** Pawns and sticks are drawn in one order by their screen depth (a stick by its groove's middle), so a nearer piece stands in front of a farther one. A stick's look already leaves out what the groove's walls hide.
- **Pawns on the move over pieces at rest.** A sliding pawn is drawn above every other piece until it stops, then takes its place in the far-to-near order.
- **Choices and a step playing.** Rings, spots and bands go at once as the step they led to starts (each kind spans every square it marks, so a fade would repaint a board-sized layer every frame); taps on them do nothing until the new state lands (`updatingVisibleState`). The pointer ghosts hide while a step plays.
- **Grooves over squares.** A groove's tap band reaches onto the tiles either side and lies over the squares' tap targets, so a tap near a groove beside the chosen pawn builds there.
- **History View.** Nothing is chosen or offered; the closed areas and last-turn marks follow the state shown.
- **Board views and a step in flight.** Coordinates, flat or tilted, and turning the board change where pieces lie, so each lands a playing step at once (`moveInterrupter.interrupt()`). The closed areas move nothing and leave it playing. A view switch lands the step and drops the rest of its replay (`abandon()`).
- **One fence id in two grooves.** A fence's id is its place in the order built, so an exploration and the game can put one id in different grooves. The board keys fences by id and groove (`fenceKey`), so the one that goes lifts off while the other drops in.

## Shared visual state

- **Board pieces** (`BoardAnimator.pawns`, `fences`, `moving`).
    - _Meaning:_ the pieces the board draws, and which pawns are on the move.
    - _Producer and consumers:_ produced by `BoardAnimator.present` from the step's `from` and `to` boards, diffed by id; read by `Board.svelte`.
    - _Lifetime and validity:_ writable deriveds of the state shown, set to it again when the step lands (`afterAnimations`). A step that fails partway has its motion stopped and every node it touched put back at rest, marks included. A landing after a view switch leaves the pieces to the state now shown.
- **Chosen pawn** (`FendoGameSession.selection`, registered with `localSelections`).
    - _Meaning:_ the pawn to move or fence beside, or the next pawn of the reserve to place. It belongs to the player who chose it (`selectionOwner`).
    - _Effect:_ its ring thickens and the others fade to 0.4; spots, bands or placement rings show.
    - _Lifetime and validity:_ cleared when a state is published; your own Undo of a move chooses the pawn again (`restagedMove`), and the next Undo lets it go. Valid only while the pawn may still build, or the reserve still holds the pawn.
- **Hovered square and groove** (`Board.svelte` `hoveredSquare`, `hoveredGroove`).
    - _Effect:_ the ghost pawn on a destination or placement, or the ghost stick in a groove. A touch never sets them.
- **Board view preferences** (`showCoordinates`, `flatBoard`, `quarterTurns`, `showAreas`).
    - _Lifetime and validity:_ per viewer, kept across games, unaffected by history.
- **Decoded images** (`board/decodedImages.svelte.ts`).
    - _Meaning:_ the board's picture on show and the looks' sheet, decoded before the board and its pieces draw; the other view's picture follows at low priority.

## Render ownership

- **Pieces.** Each pawn, stick and shadow is a window on one sprite sheet (`LookImage.svelte`, `board/pieceLooks.ts`), its image clipped to its frame so a fade of the piece is only as large as the piece. A pawn has a look per colour and view; a stick one lying across the screen and one up it, per view. The cards, the end panel and nothing else draw pawns from the same sheet (`PawnIcon.svelte`).
- **Board.** One picture per board size and view (`board/boardImages.ts`), its own shadow on the table included, placed by the board's middle. The walnut table is a tile laid under it by `tableView.ts`, foreshortened by the tilt and shaded away from the board.
- **Motion.** Owned by `BoardAnimator`, on the step's timeline; every moving node goes through a pose (`svgPose.ts`) that writes `translate()` and `scale()`, never `matrix()`. Steps without an action finish within 0.18 s: pawns slide back along their way, pieces drop in or rise as they fade.
- **Marks.** Each kind of choice mark is one path over all its squares or grooves (`board/marks.ts`), a dark band path under a cyan one where it is a ring, hidden at once as a step starts. The rings of the pawns not chosen are drawn a group each, so their fade stays the size of a ring.

## Regression checklist

| Check                                                                                                             | Verified                                 |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| A turn moves and fences, and Undo takes back the fence, then the move with the pawn still chosen, then lets it go | `tests/table.spec.ts`, `session.spec.ts` |
| Place offers its squares and places a pawn                                                                        | `tests/table.spec.ts`, `session.spec.ts` |
| A tap off the choices lets go                                                                                     | `tests/table.spec.ts`, `session.spec.ts` |
| A tap on a square's centre or a groove's band reaches it among pieces                                             | `tests/table.spec.ts`                    |
| Only legal grooves are offered; a square no fence could follow is not                                             | `tests/table.spec.ts`, `session.spec.ts` |
| Both endings show their reason; a pass shows in the banner                                                        | `tests/table.spec.ts`                    |
| The view menu hides the closed areas, flattens and turns the board                                                | `tests/table.spec.ts`                    |
| No `matrix()` with an offset, every node back at rest (the unchosen rings rest faded), in both views              | `tests/motion.spec.ts`                   |
| Steps without an action within 0.2 s, an exploration's fence lifted off and dropped in                            | `tests/undo-timing.spec.ts`              |
| Taps ignored while a step plays; a choice belongs to its maker                                                    | `session.spec.ts`                        |
| Pieces look right on phones and at every quarter turn                                                             | manual                                   |
