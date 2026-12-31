# UI interaction visual contract

The table is one painted jar: a black-glaze sea, a pale slip map, and a clay dock under a running key. The dock holds everything that is not on the map: the cards on offer, the prompt with its buttons, and the viewer's hand. There is no separate action panel.

## Visual intents

| Intent                       | Trigger                                | What changes                                                                                                                                                                                                                                                                    | Other paths                                                                                                                          |
| ---------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Choose a march card          | A turn to march                        | Cards that lead somewhere are ringed; the chosen one is raised                                                                                                                                                                                                                  | Buttons, Enter and Space                                                                                                             |
| Choose where Alexander stops | A card is chosen                       | Every free space it leads to is outlined, with a dot at each corner he may stop at                                                                                                                                                                                              | Each corner is a button                                                                                                              |
| Weigh a march                | A corner is chosen                     | The new walls lie in cyan where they would stand. Alexander moves to the end of the way, and a ring marks where he is now. Provinces the walls would form or cut down take their new worth, in cyan on a dark disc. The space outlines and the pale gold of the latest march go | Other way steps through the ways as short; a point another way passes leads it there, and shows only under a pointer or the keyboard |
| Look at a province           | Its land is pressed, with actions left | Its edge is outlined and the prompt gives its worth, its price or what is wanting                                                                                                                                                                                               | Each province is a button naming its holder, worth and emblems                                                                       |
| Place guards                 | A province that can be taken is chosen | The viewer's shields stand on the spaces planned; guards to be turned out fade; the hand counts what would be left, in cyan                                                                                                                                                     | Each emblem space is a button; + Guard posts another                                                                                 |
| Weigh taxes                  | Levy is pressed                        | Every paying province shows `+n`; free ones fade; the prompt gives each player's share                                                                                                                                                                                          | Undo or a press on the sea puts it away                                                                                              |
| See the last turn            | Always                                 | The walls of the latest march are pale gold                                                                                                                                                                                                                                     | History shows the same for the step on show                                                                                          |
| See what can be taken        | Actions left                           | The worth of a province the viewer could take now stands in a cyan ring; other worths are plain ink on the land                                                                                                                                                                 |                                                                                                                                      |

Choices are cyan over a dark band everywhere. The player to act, and the winner, are edged in orange.

## Coexistence and precedence

- Marching and acting never overlap: the machine state allows one or the other.
- Choosing a province puts taxes away, and weighing taxes puts the province away. The staged selection holds one of them.
- While a march is weighed the map's worths are those after it, and nothing is ringed as open to take.
- Hiding province values keeps the worths a march would form, and those of taxes being weighed.
- As soon as an action is committed every choice mark leaves the map, before its motion starts, so none is seen on a position it no longer fits.
- In History View no choice is offered.

## Shared visual state

| State                                  | Producer → consumers                         | Lifetime                                                      | Validity                                                                                        |
| -------------------------------------- | -------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Staged selection                       | Session → map, dock, prompt                  | Cleared by each new state; Undo pops one choice at a time     | Read only by the player who made it; a card, corner or province no longer allowed reads as none |
| Land on show (`ground`)                | Board animator → province colours and worths | From the start of a step until the state it leads to is shown | A province changes colour as the guard lands, not before                                        |
| New and going walls, arriving guards   | Board animator → map                         | The same                                                      | Presence only; nothing reactive is written on a frame                                           |
| Market on show, cards leaving the hand | Dock animator → market, hand                 | The same                                                      |                                                                                                 |
| Score digits                           | Score animator → full and small player cards | While taxes are counted                                       | Both copies are written alike                                                                   |

## Render ownership

- **Nothing on a space reaches past its walls.** Guards, discs and numbers are sized from `PIECE_RADIUS`, the largest circle clear of the walls, and `layout.spec.ts` holds them to it. A province shows its holder by its wash alone, with no border beside its walls.
- A worth is written away from the guards of its province where there is room.
- The map is one SVG drawn at view scale. Emblem tiles, figures, grid and walls are one path for each kind.
- Only targets take presses: land, then guard spaces, then points of other ways, then corners. Everything drawn is out of their way.
- Numbers on the map are outlines, not text.
- A press on the sea lets go of the latest choice. The handler is on a wrapper with no role of its own; Undo does the same from the keyboard.
- Moving pieces are placed by an outer group and moved by a pose on an inner one, which writes `translate()` and `scale()`, never `matrix()`.
- There are no filters, masks or blends. Shadows are plain offset shapes, and the three grounds are small images.

## Motion

- **March**: Alexander walks his way, 0.24 s a line and 1 s at most, and the walls rise behind him. Without an action he slides straight there in 0.16 s and the walls fade.
- **Guards**: those turned out lift off; new ones drop in. The viewer's own already stand where they were planned, so they only stay.
- **Taxes**: each paying province lifts its `+n`, and the scores count up.
- **Cards** fly between the deck, the market and the viewer's hand. Another player's rise off the dock.
- A view switch lands everything at once. Reduced motion shows each new state directly.

## Phone held upright

The columns are pages one swipe apart. Small player cards above the turn row show points, the next levy, guards and cards; a press turns to the full ones. Eight cards fit one row of the dock at any width from 320. The zoom buttons are left out, as pinching and a double tap do their work. Held sideways, the dock stands beside the map and there are no small cards.

## Verification

| Scenario                                   | Expected                                                    | Verified                           |
| ------------------------------------------ | ----------------------------------------------------------- | ---------------------------------- |
| Choose card, corner, way; Undo three times | Each press takes back one choice, no action                 | `session.spec.ts`                  |
| Choose every corner in turn                | All stay on offer; Other way changes the way                | `table.spec.ts`                    |
| Press a corner, then the sea               | Chosen, then let go                                         | `table.spec.ts`                    |
| Take over a province and undo it           | The guard moves where pressed; one Undo restores the holder | `session.spec.ts`, `table.spec.ts` |
| Weigh taxes, choose a province, and back   | One puts the other away                                     | `session.spec.ts`                  |
| Choose while an action is shown            | Ignored                                                     | `session.spec.ts`                  |
| Every prompt at 1280, 390 and 320 wide     | The map stays put                                           | `table.spec.ts`                    |
| Every motion, Undo and history step        | No `matrix()`, everything back at rest                      | `motion.spec.ts`                   |
| Steps without an action                    | Within 0.2 s                                                | `undo-timing.spec.ts`              |
| Small player cards                         | Upright only; a press shows the full ones                   | `table.spec.ts`                    |
