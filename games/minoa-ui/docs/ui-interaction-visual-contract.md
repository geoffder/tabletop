# UI Interaction Visual Contract

## 1. Visual Intents

| Intent    | Trigger                                    | Emphasized or interactive                                                                                                                                                                                                                                                                                                                | Dimmed  | Unaffected                  | Input paths                                                                                                    |
| --------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| place     | The viewer may place a stick               | Every line that takes one has a tap patch: the line's ends and the centres of the triangles beside it, so the whole board falls to its nearest line; an edge line's patch reaches out over the margin. A mouse or pen over a patch shows the stick as it would lie (preview, 55%): the viewer's own colour on an edge line, black inside | Nothing | Sticks, tints               | Tap or click a patch; Tab to it and Enter or Space (a cyan line marks the focused one); touch shows no preview |
| forbidden | The viewer may place a stick               | Each free inner line a black stick may not take, as it would close off a region with no edge line, is drawn in thin red, as the rules' third figure marks them; it has no patch                                                                                                                                                          | Nothing | Everything else             | None                                                                                                           |
| region    | A region's edge lines all hold one colour  | The region's triangles tinted in that colour (32%)                                                                                                                                                                                                                                                                                       | Nothing | Sticks                      | None                                                                                                           |
| ending    | The game has ended                         | The prompt's place holds the winners, or "A draw", over the reason and the sides' scores                                                                                                                                                                                                                                                 | Nothing | The board, at rest          | None                                                                                                           |
| last move | The history shown ends with a placed stick | A halo round the foot of the stick placed, in the mover's colour (55%) over a white band; a fainter one (35%) round each stick that then filled the edge, in the filler's colour                                                                                                                                                         | Nothing | Choices, which draw over it | None: it always shows                                                                                          |

## 2. Coexistence and Precedence

| Intent A   | Intent B       | Can coexist? | Winner / combination rule                                                                                                                                                                    |
| ---------- | -------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| place      | forbidden      | yes          | A forbidden line has no patch; the patches of the lines round it meet over it, so a tap there places on a neighbour                                                                          |
| place      | region         | yes          | Tints lie under the lines and sticks; patches lie over everything                                                                                                                            |
| ending     | any choice     | no           | Invariant: an ended game offers no actions; the board shows the last position with no choice marks, its last move still marked                                                               |
| any choice | History View   | no           | Every set is empty while history is viewed (`canPlace`); the prompt shows the viewed step's history line                                                                                     |
| any choice | a move playing | no           | The marks fade over the move's first 0.2 s (0.18 s for Undo and history), and any that appear meanwhile start hidden; taps and hover previews do nothing until its state is shown (`moving`) |
| last move  | any choice     | yes          | Its halos lie on the board under the sticks and the choice marks                                                                                                                             |
| last move  | History View   | yes          | It marks the viewed step's move                                                                                                                                                              |
| last move  | a move playing | no           | Its halos go as a presentation starts (`moving`) and the new move's draw in once its state is shown                                                                                          |

## 3. Visual Primitives

- **Table** (`GameTable.svelte`, `app.css`): the board's stone and earth. The table is cracked earth (`images/tables/table-cracked.webp`, 256 px) at 0.3 over `--minoa-table` #c5b9a4, scrolling with the board. The history bar, the active tab and the view toggles are basalt slabs (`--minoa-basalt`) with pale marks; the history and chat are the board's earth sunk in a raised basalt rim (`.minoa-basin`).
- **Pipes** (`board/pipes.ts`, `Board.svelte`): a terracotta main lying on the mat just behind the edge's hubs, with a collar where a feed leaves it for each edge slot; each feed is a short level stub into its gate's notch, mostly hidden behind the main on the near side. A flood sends a slug of water down each feed into the region (0.35 s) before the jets.
- **Board** (`Board.svelte`, `board/geometry.ts`): the nestorgames mat seen from the near side (tilt 0.75): a white hexagon reaching 0.46 of a spacing past the edge line, its near edge 5 units thick in `--minoa-mat-side`, printed with pale lines (`--minoa-print`, 0.09 of a spacing wide) and a dark hexagon at each of the 61 posts (`--minoa-dot`), flat at top and bottom like the board.
- **Black stick** (`board/sticks.ts`, `StickBody.svelte`): a bar 0.8 of a spacing long, 0.15 wide and 0.13 high on its inner line, drawn as a prism: the sides facing the viewer, shaded by a light from the far left, then its top, lightened, and a bright line along the top's edges that face the light.
- **Coloured stick**: a trapezoid of the player's colour lying on its edge line between the posts' hexagons, reaching 0.05 of a spacing inside the line and 0.19 outside it, its outer side shorter, cut at 60°: the nestorgames pieces. 0.12 of a spacing high, drawn as a prism like a black stick.
- **Shadow**: under every stick, two copies of its foot offset towards the near right, at 20% and 10%, drawn under every stick so none falls across a neighbour.
- **Region tints** (`board/regions.ts`): one path per region, its outline traced from the sides of its triangles no other of its triangles shares, so the tint fills once with no seams; red, blue, yellow or green (`--minoa-tint-*`) at `fill-opacity` 0.32. No group opacity: a tint is board-sized.
- **Forbidden lines**: `--minoa-forbidden`, 1.6 wide.
- **Preview**: the real stick at 55%, where it would lie.
- **Coordinate labels** (`showCoordinates`, on by default; `board/coordinates.ts`): Abalone's names. A row letter A–I beside each row's leftmost post, out along the row; a diagonal number 1–9 below each diagonal's nearest post, out along it; all beyond the mat, size 17. A stick is named by its two posts (C3–D4).
- **View toggles** (`OverlayToggle.svelte`, placed by `board/toggleLayout.ts`): Coordinates (A1) and Far side, in a row in the bottom-right corner, or in a column where a row would cover the board or its labels.
- **Last move marks** (`LastMove.svelte`, `board/lastMove.ts`): a 9-unit band round the stick's foot in the mover's colour (`--minoa-recent-*`), over a 13-unit white band. Each mark fades in over 0.28 s as it appears; none with `prefers-reduced-motion: reduce`. Every fade is on a single path, never a group.
- **Player cards** (`PlayersPanel.svelte`): a plate of the board's earth sunk in a raised rim, filling with the player's water on their turn: the name, the coloured sticks left, the triangles scored, and in the four-player game the side's total "with" the partner. The player to move has the double axe of Minoan Crete beside their name.
- **Action panel** (`ActionPanel.svelte`, `components/holdTallest.ts`): a plate of the board's earth sunk in a raised basalt rim, as the cards, filling with the viewer's water on their turn. One row: the prompt on the viewer's turn ("Place a stick", or "Place a black stick" once their own are placed), the last move's brief history line otherwise; it keeps the tallest height it has reached at its width, and the end panel's two lines fit inside it, so the board never moves.
- **Phone held upright** (`PlayerStrip.svelte`): the columns are pages, one to a swipe, and a chip for each player stands over the turn row in turn order: their name, their gate with the sticks left, and their triangles, on the cards' earth in a rim of their colour, filling with their water on their turn over the same time as their card; with partners, a band of the side's two colours along its foot, the same on both partners' chips. A press pages to the player cards. A wall is seated 0.65 s after it begins to fall and its grit and dust are gone by 0.75 s, and the cards' water is full as it ends.
- **Phone held sideways** (`SideRail.svelte`): the side column folds to a rail and the turn row, prompt and toggles stand in a column right of the board.

## 4. Render Ownership

| Layer                                                 | Owns                                                                                           | Allowed Inputs                                    | Must Not Own                |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------- | --------------------------- |
| `MinoaGameSession` (`model/session.svelte.ts`)        | `placements`, `forbidden`, `canPlace`, `lastEntry`, `lastMove`; a tap places                   | Game state, valid action types                    | Styling, motion             |
| `Board.svelte`                                        | Patches, previews, focus, forbidden lines, the draw order of the sticks the animator gives     | Session sets, `animator.sticks`, `animator.tints` | Deciding legality           |
| `BoardAnimator` (`animators/boardAnimator.svelte.ts`) | The sticks and tints drawn while a move plays; every stick's pose; the tints' and marks' fades | Transition kind, `from`/`to` states, the action   | Interaction state, legality |
| `StickPose` (`animators/stickPose.ts`)                | Writing a stick's height and opacity to its nodes                                              | The animator's tweens                             | Timing                      |
| `LastMove.svelte`                                     | The last move's halos                                                                          | `lastMove`, `moving`                              | Deciding what a move did    |
| `ActionPanel.svelte`, `GameEndPanel.svelte`           | The prompt, the waiting line, the end panel                                                    | Session state, history entries                    | Board marks                 |

Draw order inside the board: the mat's side and face, region tints, printed lines, the posts' hexagons, labels, forbidden lines, the last move's halos, every shadow, the sticks back to front (by the screen depth of their middles), the preview, the focus line, then the patches.

Each stick is drawn as a group at its middle on the board, holding `body` (its height, a `translate()`); its shadow is a group of its own under all the sticks. `StickPose` writes both.

## 5. Shared Visual State

- **Targets** (`placements`, `forbidden`):
    - Meaning: the lines the viewer may place a stick on, and the free inner lines a black stick may not take.
    - Producer: the session, from the shown state and its valid actions. Consumers: `Board.svelte`, `ActionPanel.svelte`.
    - Lifetime and validity: derived, so they follow the state shown; empty when the viewer cannot act, including in History View; taps ignored while `updatingVisibleState`.
- **Preview and focus** (`Board.svelte` `hovered`, `focused`):
    - Producer: pointer enter and leave (never a touch), keyboard focus. Consumer: `Board.svelte` alone.
    - Lifetime: cleared on leave or blur; drawn only while their line is offered and no move is playing.
- **Sticks and tints as drawn** (`BoardAnimator.sticks`, `tints`):
    - Meaning: what the board draws, which lags the published state while a move plays.
    - Producer: `BoardAnimator`, derived from the shown state, or from the state a landed step arrived at (`landed`) until the shown state is replaced; while a step plays, the step's own lists (`moving`): the sticks it starts from plus those it adds, the tints it starts from plus those it brings.
    - Lifetime: a step draws its arrivals from its start, hidden until they drop; sticks it takes off stay until it lands. As it lands, the poses reset and the board draws the arriving state, unless a switch of view has shown another state meanwhile.
- **Last move** (`lastEntry`, `lastMove`):
    - Meaning: the latest history entry shown, and the sticks it put on the board.
    - Producer: the session, derived from the actions the shown state was reached by and that state, so it follows Undo and History View. Consumers: `LastMove.svelte`; `ActionPanel.svelte` reads `lastEntry` for its line.
    - Lifetime: derived. A call marks nothing. The board draws nothing of it while `moving`.
- **Layout preferences** (`showCoordinates`, `turned`):
    - Producer: the toggles. Consumers: `Board.svelte`, the animator, `GameTable.svelte`.
    - Lifetime: kept per player. Every toggle lands a playing move at once first (`interruptMoves`), since its motion was laid out in the old view; its choices stay hidden, and taps wait, until a new state is shown.
- **Stopping a move** (`MoveInterrupter`): `interrupt` kills the move's timeline and lands it once; a switch of view (`beforeNewState` with `view-switch`) calls `abandon`, which does the same and skips the rest of that presentation's steps (`presentingState`). The switched state's marks stay hidden until that presentation's time has run out. `stateReplaced` shows marks a toggle hid once another state is about to show.

### Motion

- **Placing**: the stick fades in over the first quarter of a 0.26 s drop from 46 units (`power2.in`), then bounces 3 and 1 units, 0.06 s each way; its shadow darkens as it lands.
- **Filling the edge**: the filled sticks drop the same way one after another round the board, from 0.16 s, 0.045 s apart.
- **Scoring**: a region a move claims tints in from 0 over 0.3 s once the last stick has settled.
- **Steps without an action** (Undo, history, exploration), back or forward: a stick taken off rises 28 units and fades in 0.18 s; one put back drops from 28 units in 0.18 s; tints come or go over the same 0.18 s. Each step starts at most 0.01 s after its listener runs, waiting for the board to draw.
- **Marks**: every patch's preview, forbidden line and focus line fades out over the first 0.2 s of a move and is back as it lands; one that mounts while a move plays starts hidden.
- **No offset matrices**: nothing on the board, moving or still, is placed by a `matrix()` with an offset, which Firefox leaves out of a CSS zoom: every move is a `translate()` of its own.
- **Zoom**: the board fits at up to 2.5 and zooms to at most 2.6.

## 6. Verification Scenarios

Specs are in `tests/` (Playwright, against the harness), `src/lib/model/session.spec.ts` and `src/lib/model/scenarioFiles.spec.ts` (Vitest). The harness's Scenarios menu offers Closing off, Filling the edge, Last region, Partners and No move left (`src/scenarios/README.md`).

| Scenario                      | Intent         | Expected                                                               | After cancellation or replacement | Verified                                                  |
| ----------------------------- | -------------- | ---------------------------------------------------------------------- | --------------------------------- | --------------------------------------------------------- |
| A new game                    | place          | 156 patches: 132 black, 24 in the viewer's colour                      | -                                 | `table.spec.ts`                                           |
| Click a line                  | place          | A stick lies there, and its patch goes                                 | Undo takes it back                | `table.spec.ts`, `session.spec.ts`                        |
| Closing off                   | forbidden      | C4–C5 is red with no patch; A1–B2 closes the corner                    | -                                 | `table.spec.ts`, `session.spec.ts`                        |
| Filling the edge              | place          | Bob's twelve sticks drop round the edge                                | Undo lifts them off with Alice's  | `table.spec.ts`, `undo-timing.spec.ts`, `session.spec.ts` |
| Last region                   | region, ending | The larger region tints red as it scores; "Alice wins", 55–41          | -                                 | `table.spec.ts`, `motion.spec.ts`                         |
| Partners                      | ending         | Red and yellow win together                                            | -                                 | `table.spec.ts`                                           |
| No move left                  | ending         | Carol had no stick left to place                                       | -                                 | `table.spec.ts`                                           |
| Moves, Undo, history          | motion         | No offset `matrix()` in any frame; every stick at rest after each step | -                                 | `motion.spec.ts`                                          |
| Steps without an action       | motion         | Each ends within 0.2 s                                                 | -                                 | `undo-timing.spec.ts`                                     |
| Phone, desktop, held sideways | layout         | The board stays put across your turn, waiting and history              | -                                 | manual                                                    |
