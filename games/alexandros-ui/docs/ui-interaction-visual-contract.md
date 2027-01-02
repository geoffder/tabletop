# UI interaction visual contract

The table is one painted jar: a black-glaze sea, a pale slip map, and a clay dock under a running key. The dock holds everything that is not on the map. The deck, a pile that thins as it is drawn, and the two cards face up beside it lie flat on the clay; the viewer's hand is held up in a fan, each emblem bunched together; the prompt with its buttons stands between them, with a place beside it for the card in play. There is no separate action panel.

## Visual intents

| Intent                       | Trigger                                | What changes                                                                                                                                                                                                                                                                                                                  | Other paths                                                                                                                                                                                                                      |
| ---------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Choose a march card          | A turn to march                        | Cards that lead somewhere are ringed and those that do not are shaded. The one chosen lifts out by itself, leaving its place empty, and lies beside the prompt                                                                                                                                                                | Buttons, Enter and Space; a press on the card, or Undo, sends it back; another card replaces it                                                                                                                                  |
| Choose where Alexander stops | A card is chosen                       | Every free space it leads to is outlined, with a dot at each corner he may stop at                                                                                                                                                                                                                                            | Each corner is a button                                                                                                                                                                                                          |
| Weigh a march                | A corner is chosen                     | The new walls lie in cyan where they would stand, and the other ways as short run faintly in dashes. Alexander moves to the end of the way, and a ring marks where he is now. Provinces the walls would form or cut down take their new worth, in cyan on a dark coin. The space outlines and the gold of the latest march go | Other way steps through the ways as short; a press on a corner of a dashed line leads the way through it                                                                                                                         |
| Look at a province           | Its land is pressed, with actions left | Its edge is outlined and the prompt says what it pays and costs, or what the player lacks. Cards of the hand that would go towards it rise out of the fan, edged in slip. Where a guard could stand in for any of several cards wanting, the prompt says how many of them are needed rather than naming one                   | Each province is a button naming its holder, worth and emblems                                                                                                                                                                   |
| Place guards                 | A province that can be taken is chosen | The viewer's shields stand on the spaces planned; a dashed ring marks each emblem where a guard could stand instead; guards to be turned out fade; the cards it would cost rise out of the fan, and those a guard could stand in for are ringed in cyan                                                                       | Each emblem space is a button; + Guard posts another. Cards ringed in the prompt change places between those discarded and those the loser keeps A press on a ringed card of the hand keeps it and moves the guard to its emblem |
| Weigh taxes                  | Levy is pressed                        | A card that levies them lies beside the prompt. The coin of every paying province reads `+n`; free ones fade; the prompt says that everyone scores, and how much                                                                                                                                                              | Undo, a press on the card or on the sea puts it away; another ringed card of the hand replaces it                                                                                                                                |
| See the last turn            | Always                                 | The walls of the latest march are of fresh, golden stone                                                                                                                                                                                                                                                                      | History shows the same for the step on show                                                                                                                                                                                      |
| See what can be taken        | Actions left                           | The coin of a province the viewer could take now is ringed in cyan                                                                                                                                                                                                                                                            |                                                                                                                                                                                                                                  |

Choices are cyan over a dark band everywhere. The player to act, and the winner, are edged in orange.

## Coexistence and precedence

- Marching and acting never overlap: the machine state allows one or the other.
- Choosing a province puts taxes away, and weighing taxes puts the province away. The staged selection holds one of them.
- While a march is weighed the map's worths are those after it, and nothing is ringed as open to take.
- Hiding the coins keeps the worths a march would form, and those of taxes being weighed.
- As soon as an action is committed every choice mark leaves the map, before its motion starts, so none is seen on a position it no longer fits.
- In History View no choice is offered.

## Shared visual state

| State                                       | Producer → consumers                         | Lifetime                                                      | Validity                                                                                        |
| ------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Staged selection                            | Session → map, dock, prompt                  | Cleared by each new state; Undo pops one choice at a time     | Read only by the player who made it; a card, corner or province no longer allowed reads as none |
| Land on show (`ground`)                     | Board animator → province colours and worths | From the start of a step until the state it leads to is shown | A province changes colour as the guard lands, not before                                        |
| New and going walls, arriving guards        | Board animator → map                         | The same                                                      | Presence only; nothing reactive is written on a frame                                           |
| Market and hand on show, cards on their way | Dock animator → tray, hand, card in play     | The same, and while a card chosen moves                       | A card on its way leaves its place empty until it lands                                         |
| Score digits                                | Score animator → full and small player cards | While taxes are counted                                       | Both copies are written alike                                                                   |

## Render ownership

- **Nothing on a space reaches past its walls.** Guards and coins are sized from `PIECE_RADIUS`, the largest circle clear of the walls, and `layout.spec.ts` holds them to it. A province shows its holder by its wash alone, with no border beside its walls.
- What a province pays is a gold coin on it, away from its guards where there is room. The same coin on a player's card holds the sum of theirs, and the prompt uses it too.
- Walls are small stone models drawn beforehand by `scripts/render-walls.mjs`, one image for each way a line runs and each stone: dark, red, and the fresh stone of the latest march. They are kept plain because a wall is a few pixels thick on a phone, where masonry blurs into a pattern. A post stands where walls end, bend or meet, and hides the joint. Those further down the map are drawn in front.
- The deck is squared up, the edges of the cards under the top one showing along its foot, with how many are left on a dark disc at its corner. The walls left are counted on the same disc beside a rendered corner of wall, which turns red once the dark ones have run out.
- Alexander rides black Bucephalus, a cut-out edged in slip and ink as the guards are, and the only piece that is not round. He covers the corner he stands on and no emblem's figure. The prompt names him beside his piece.
- The map is one SVG drawn at view scale. Emblem tiles, figures and the grid are one path for each kind.
- Only targets take presses: land, then guard spaces, then points of other ways, then corners. Everything drawn is out of their way.
- The button that shows and hides the coins lies in the map's lower right corner.
- Numbers on the map are outlines, not text.
- A press on the sea lets go of the latest choice. The handler is on a wrapper with no role of its own; Undo does the same from the keyboard.
- Moving pieces are placed by an outer group and moved by a pose on an inner one, which writes `translate()` and `scale()`, never `matrix()`.
- There are no filters, masks or blends. Shadows are plain offset shapes or part of a wall's image, the three grounds are small images, and the only clips are those of the walls a march is raising, each the size of its wall.

## Motion

- **March**: Alexander rides his way, his horse rocking, 0.24 s a line and 1 s at most, and the walls rise behind him. Without an action he slides straight there in 0.16 s and the walls fade.
- **Guards**: those turned out lift off; new ones drop in. The viewer's own already stand where they were planned, so they only stay.
- **Taxes**: each paying province lifts its `+n`, and the scores count up.
- **Cards** lift clear and are laid down, from where they lie to where they go. A card chosen takes 0.32 s, and so does one put back. A card marched with from the tray goes on to the hand, where its place opens; cards played rise off the dock; one drawn or turned up leaves the deck with its back up and turns over on its way. Another player's rise off the dock.
- A view switch lands everything at once. Reduced motion shows each new state directly.

## Phone held upright

The columns are pages one swipe apart. Small player cards above the turn row show points, the next levy, guards and cards; a press turns to the full ones. The map comes first: the dock is one row of prompt, its card in play drawn small beside it, over one row that the tray and the fan share at any width from 320, the fan closing up as the hand grows. On a 393 by 660 page the map keeps nearly the whole width. The zoom buttons are left out, as pinching and a double tap do their work. Held sideways, the dock stands beside the map and there are no small cards.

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
| Choose a card, another, then put it back   | One card out of its place at a time                         | `table.spec.ts`                    |
| Every motion, Undo and history step        | No `matrix()`, everything back at rest                      | `motion.spec.ts`                   |
| Steps without an action                    | Within 0.2 s                                                | `undo-timing.spec.ts`              |
| Small player cards                         | Upright only; a press shows the full ones                   | `table.spec.ts`                    |
