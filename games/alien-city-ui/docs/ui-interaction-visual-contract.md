# Alien City UI interaction visual contract

## Visual intents

- **The city.** Twenty glazed tiles, each tinted by its guild (coral red, steel blue, jade green, grey for the builders) and parted from its neighbours by a deep seam; each tile's four lots are parted by a fine groove and carry a small engraved plot ring. The guild's emblem (a red bolt, a blue ring, a green star, a black pyramid) is inlaid in enamel on its icon lot. A frame of dark brushed metal surrounds the tiles, with the coordinates engraved in it: letters along the near rim, numbers up the left, as the rulebook names the lots (A1 at the near left).
- **Structures.** A tower is a Large Looney Pyramid in its guild's translucent plastic, its three pips on each face turned to the viewer, standing on its lot with its shadow on the tiles. A cap is a Small pyramid in the capping builder's white or black, seated over the tower's tip as a Small sits on a Large. A dome is a polished bead of the guild's tinted glass: a cabochon rounded over and down to a flat back resting on the lot. Light refracts in through its crown and the flat back mirrors it inward, so the bead glows from within, deepest in colour where the glass is thick; its crown mirrors a bright window and the sun crisply, and its shadow is tinted by the glass with a bright caustic of gathered light.
- **Choose a structure.** On the viewer's turn to build, the supply strip under the prompt lists their towers and domes left, each with its count; a kind that fits no lot now is shown spent. Choosing one (it gains an amber ring) puts a cyan ring with a dark band in every lot it may take. When only one kind can be built it is chosen already. The prompt reads "Choose a structure to build", then "Choose a lot for your ▲ red tower".
- **Weigh a build.** A mouse or pen over a lot shows the structure standing there as a ghost, and the board as it would stand: each tower's badge shows its value after the build, ringed in cyan with a green +n or red −n chip where it changes; a tower being built shows its own value, its customers ringed in gold and the walk over the streets to its nearest rival as a red dashed line, with its formula ("3 × 4 = 12") over it. On a touch screen the first touch on a lot shows the same (the lot washed cyan) and the prompt reads "Build the ▲ red tower on C3 [Build]"; a second touch on the lot, or the button, builds. A click builds at once, the pointer having weighed it already.
- **Explain a tower.** A mouse or pen over any tower shows its customers ringed in gold, the walk to its nearest rival, its formula, and, for an uncapped green tower or a red or blue tower it pays a bonus to, a green dotted walk between them.
- **Cap.** After a build, while caps and uncapped towers remain, every uncapped tower stands in a cyan ring and the prompt reads "Cap a tower (2 left) or [Skip]". A click caps; a touch first explains the tower ("Cap the ▲ red tower on C3 [Cap] or [Skip]").
- **Builds and caps arriving.** A structure drops in from about a lot's height, gathering speed (0.26 s, `power2.in`), opaque within the first quarter of its fall, and settles with a small bounce; its shadow waits on the lot, faint and small, and darkens as it lands. A cap comes down onto its tower the same way from less high. Undo and history steps without an action lift a structure or cap off as it fades (0.18 s), or drop it in quickly.
- **Tower values.** With Tower values on (the default), each tower carries a badge with its value now (customers × distance): dark for an uncapped tower, white or black for one capped by that builder.
- **Scoresheets.** Each builder's card, pale ceramic for both, heads with their cap and total, then lists each tower they capped as a row: the capped tower and its lot, customers × distance = points, in columns headed so. Green bonuses paid them follow under "green bonus · 10 − 2 × distance", a row each: the green tower → the tower it pays, the distance, +points. A mouse or pen over a row explains its tower on the board, as pointing at the tower does, and the tower the board explains lights its rows amber. Under the rows, what the builder has left to build: towers and domes by guild, and caps, each with its count, spent ones faint.
- **Pieces off the board.** The cards, the supply strip, the prompt and the history show the structures as the board does tilted, from the same looks: the domes as their glass resting on the panels' ceramic.
- **Streets.** An option (off by default) draws the street network as faint lines between the middles of neighbouring empty lots.
- **Last turn.** The lot the latest build stood on carries an amber wash with a solid edge, read from the actions that led to the state shown.
- **Passed over.** A builder who cannot build is passed over; the banner and the history say so ("; Alice cannot build").
- **The end.** The action panel shows the winner ("Alice wins", "You win" or "A draw") and both totals.
- **Board views.** The view menu at the board's bottom right lists Coordinates, Streets, Tower values and Top-down view, each a title preference.
- **Rules reference.** A (?) chip in the header opens the goal, a turn, the streets, zoning, scoring and how the board shows them.
- **Replay a turn.** A turn in the History panel is a button that replays it on the board. Called games are listed, not replayed.
- **At rest.** Page loads, server syncs and view switches show the board as it is. Reduced motion shows every state at rest.

## Coexistence and precedence

- **Far first.** Structures are drawn far row first, left to right within a row, so a nearer tower stands in front; the ghost of a build being weighed takes its lot's place in that order. A tower's shadow is drawn with it, before nearer pieces.
- **Rings under pieces, walks and badges over them.** Choice rings, customer rings, the last-turn wash and the streets lie on the tiles under the pieces. Walks, badges and the formula are drawn over every piece so a nearer tower never hides them.
- **Lots over towers.** A legal lot's tap target lies over the towers' hover areas, so a lot behind a tall tower takes a click on the tower's tip there.
- **Choices and a step playing.** Choice rings go at once as the step they led to starts; taps on them do nothing and the preview and explanation hide until the new state lands (`updatingVisibleState`).
- **History View.** Nothing is offered; badges, the last-turn wash and the explanation on hover follow the state shown.
- **Board views and a step in flight.** Coordinates and the top-down view change where pieces lie, so each lands a playing step at once (`moveInterrupter.interrupt()`). Streets and values move nothing. A view switch lands the step and drops the rest of its replay (`abandon()`).

## Shared visual state

- **Board pieces** (`BoardAnimator.buildings`, `caps`).
    - _Meaning:_ the structures and caps the board draws.
    - _Producer and consumers:_ produced by `BoardAnimator.present` from the step's `from` and `to` boards, diffed by structure id; read by `Board.svelte`.
    - _Lifetime and validity:_ writable deriveds of the state shown, set to it again when the step lands (`afterAnimations`). A step that fails partway is put back at rest; a landing after a view switch leaves the pieces to the state now shown.
- **Staged selection** (`AlienCityGameSession.selection`, registered with `localSelections`).
    - _Meaning:_ the kind of structure chosen, the lot a touch picked to build on, the tower a touch picked to cap. It belongs to the player who made it (`selectionOwner`).
    - _Lifetime and validity:_ cleared when a state is published; your own Undo of a build chooses its kind again (`restagedBuild`), and the next Undo lets it go. Valid only while the kind can be built, the lot is legal for it, or the tower can be capped.
- **Pointer** (`AlienCityGameSession.hoverLot`, `hoverTower`; read as `previewLot`, `preview`, `focusTower`).
    - _Meaning:_ the lot or tower under a mouse or pen, which the board shows as it would stand or explains. A touch never sets it.
    - _Lifetime and validity:_ cleared in `beforeNewState`; ignored while a step plays; a lot counts only while legal for the chosen kind.
- **Board view preferences** (`showCoordinates`, `flatBoard`, `showStreets`, `showValues`).
    - _Lifetime and validity:_ per viewer, kept across games, unaffected by history.
- **Decoded images** (`board/decodedImages.svelte.ts`).
    - _Meaning:_ the frame's picture on show and both sheets, decoded before the board and its pieces draw; the other view's pictures follow at low priority.

## Render ownership

- **Pieces.** Every tower, cap, shadow, emblem and dome is a window on the pieces' sprite sheet (`LookImage.svelte`, `board/pieceLooks.ts`), clipped to its frame. `pnpm run render-looks` draws them from `board/art/`: the pyramids from `pyramid.ts` (Gnostica's translucent drawing, painted on a canvas four times finer and halved down), the domes from `glass.ts` (traced ray by ray, with refraction, internal reflection off the flat back and a photon-traced caustic; the glass-shell designs of `habitat.ts` stay for comparison on the /looks page with `?compare`; a look for each dome colour on each guild's paving, as its shadow and the paving under it are part of the look), the emblems from `city.ts`. The domes are drawn once more, tilted, on the panels' ceramic (`--ac-panel`), for `PieceIcon.svelte`, which shows a look, or a tower with its cap, at a size in pixels off the board. A cap's shadow look is only what it adds to its tower's, so the two lie together without a darker overlap.
- **Board.** Each tile is a look on the tiles' sheet (`board/tileLooks.ts`, a look per guild per view), placed at its tile's corner; the frame, the plinth's face and the shadow on the table are pictures of their own (`board/lookUrls.ts`), all from `board/art/city.ts`.
- **Motion.** Owned by `BoardAnimator`, on the step's timeline; every moving node goes through a pose (`svgPose.ts`) that writes `translate()` and `scale()`, never `matrix()`. Steps without an action finish within 0.18 s.
- **Marks.** Each kind of mark is one path over all its lots (`board/marks.ts`), hidden at once as a step starts.

## Regression checklist

| Check                                                                                                     | Verified                                 |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| A turn builds, then caps or skips, and Undo takes back the build with its kind still chosen, then lets go | `tests/table.spec.ts`, `session.spec.ts` |
| A touch shows a build before it is made; a second touch or a click builds                                 | `session.spec.ts`                        |
| Pointing at a lot shows the ghost and the formula without building                                        | `tests/table.spec.ts`                    |
| A click on a lot's centre builds there among towers                                                       | `tests/table.spec.ts`                    |
| The last build ends the game with no cap offered                                                          | `tests/table.spec.ts`, `session.spec.ts` |
| No `matrix()` with an offset, every node back at rest, in both views                                      | `tests/motion.spec.ts`                   |
| Taps ignored while a step plays; a choice belongs to its maker                                            | `session.spec.ts`                        |
| Domes read as glass, pieces look right on phones                                                          | manual                                   |
| A scoresheet row pointed at explains its tower; the tower explained lights its rows                       | manual                                   |
