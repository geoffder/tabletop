# UI interaction visual contract

The table is a leaf from an illuminated book on a royal pall. The map starts as bare vellum and is painted in as its regions are decided, each in the colour of the faction that holds it. Down its left edge a roll keeps the order of the struggles, and the supply lies on a sheet in the North Sea. There is no separate action panel: a small scroll says what to do, with the latest card played beside it, over the viewer's hand. The scroll and hand lie under the map, or down its side on a wide screen.

## Visual intents

| Intent                   | Trigger                             | What changes                                                                                                                                                        | Other paths                                                                   |
| ------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| See who leads            | Always                              | The seal on each undecided region, and in the order, is in the colour of the faction that would win it now, grey while it is level. Choices made so far count in it | The order reads the same from top to bottom                                   |
| See what comes next      | Always                              | The contested region has a gold edge, and its place in the order is dark with a gold frame                                                                          |                                                                               |
| Choose a card            | A turn to play                      | The card rises out of the hand with a cyan edge and the others are shaded                                                                                           | A press on it, or Undo, puts it back; another card replaces it                |
| Read a card              | A card that cannot be played now    | It rises the same way, and the scroll says what it does                                                                                                             | A second press puts it back                                                   |
| Choose regions           | A card that brings or moves someone | Regions that can be chosen are edged and tinted cyan                                                                                                                | Each is a button; for Negotiate its place in the order is one too             |
| Choose followers         | A swap, a march or a summons        | Followers who can be chosen stand on a cyan edge; one chosen is raised                                                                                              | Each faction's followers in a region are one button, since they are alike     |
| Choose from the supply   | Cards that bring any follower       | Piles that can be chosen are ringed                                                                                                                                 | Each pile is a button                                                         |
| Weigh a card             | Some choices made                   | Whatever the choices settle already is shown done: followers placed, sent away or swapped, two regions trading places                                               | Undo takes back one press at a time; a press on the sea lets go of the latest |
| Copy a card              | Spy is chosen                       | The latest cards of the others stand on the scroll, each over its player's colour                                                                                   |                                                                               |
| Play a card for nothing  | A card that can do nothing          | The scroll says so and offers Play                                                                                                                                  |                                                                               |
| Know what a pass decides | Everybody else has passed           | The scroll says which region falls, to whom, and whether that ends the game                                                                                         |                                                                               |

Choices are cyan over a dark band everywhere. The player to act, and the winner, are edged in gold.

## Coexistence and precedence

- The last press that leaves only one way to carry out a card plays it. There is no confirmation: Undo takes it back.
- Playing and summoning never overlap: the machine state allows one or the other.
- As soon as an action is committed every choice mark leaves the map, before its motion starts.
- In History View no choice is offered, and a card pressed is only read.
- A region decided has a banner in place of its seal, and nobody stands there again.
- Cunning actions show their backs on every player's card but the viewer's own.

## Shared visual state

| State                                           | Producer → consumers                 | Lifetime                                                 | Validity                                                                                          |
| ----------------------------------------------- | ------------------------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Staged selection                                | Session → map, hand, scroll          | Cleared by each new state; Undo pops one press at a time | Read only by the player who made it; a card no longer held or a player not spied on reads as none |
| Arrangement: followers, supply and order        | Session → map, seals, order          | As long as the choices behind it                         | Only what every way still open has in common                                                      |
| Places, order, struggles on show                | Board animator → map                 | From the start of a step until its state is shown        | Written once as a step starts; motion itself writes to the nodes                                  |
| Followers on their way to or from a court       | Court flights → layer over the table | One flight                                               | The court on screen, on the full card or the small one; else the follower fades out upward        |
| Latest card played, and the card gone from hand | Card animator → scroll, hand         | From the start of a step until its state is shown        | Empty once a region has been decided since                                                        |

## Render ownership

- The map is one SVG drawn at view scale over one painted image. Names and numbers on it are outlines, not text.
- Each follower is a crest with its faction's charge, a saltire, chevronels or a cross, so the factions differ in shape as well as colour. Banners bear the same charges.
- The same crest stands for a follower everywhere: on the map, at court, on cards and among words.
- A region's followers stand in lines, the strongest faction first, with a wider gap between factions than within one. They never overlap: `musterPlaces` takes whichever lines let them be drawn largest in the region's room, and draws them smaller only when a crowd needs it.
- Each card is one painted image, drawn by `scripts/render-cards.mjs` with the crests of `heraldry.ts` and the names of `describe.ts`. A crest on the land is a follower already in that region, with an arrow out of it if they leave; one over the land comes from the supply, with an arrow of its own into the region. A crest divided between colours stands for a follower of any of those factions, so a card that bars one leaves its colour out. Lands apart are any two regions; one land with a border across it is two that border. Where a card needs a region next to one a faction controls, the land across the border is in that faction's colour and under its banner. The rules popup explains these signs above the cards (`CardKey.svelte`) and gives each card's rule in full (`CARD_RULES`); the scroll, whose height is fixed, uses `CARD_BRIEFS`. Every card is fetched as the table opens.
- The supply is a pile for each faction over its count. Only the lowest in a pile casts a shadow.
- A region decided is tinted like a map coloured by hand, its pigment gathered in three steps towards the edge.
- The edges of light behind choosable followers are drawn beneath all of them.
- Only targets take presses; everything drawn lets them through. The handler that lets go is on a wrapper with no role of its own.
- Moving pieces are placed by an outer group and moved by a pose on an inner one, which writes `translate()` and `scale()`, never `matrix()`.
- There are no filters, masks or blends. Shadows are offset shapes. Region-shaped clips are plain paths.

## Motion

- **A card played** goes from the hand to its place on the scroll in 0.42 s, or comes down from above when another player plays it.
- **Followers moved** cross the map in 0.52 s, lifted clear, one just after another, while those they leave and join close up.
- **A summons** flies to the player's court over the whole table in 0.62 s.
- **A struggle**: the banner comes down, its colour runs out over the region, and everyone there goes back to the supply.
- **The order** slides when two regions trade places.
- **Choices** slide followers and places in 0.24 s on their own, outside the action's timeline.
- A step without an action takes 0.17 s at most and plays straight from one state to the other. A view switch lands everything at once. Reduced motion shows each new state directly.

## Phone held upright

The columns are pages one swipe apart. Small player cards above the turn row show each court, the cards left, who has passed and, with four, the partner's colour; a press turns to the full ones. The map keeps more than half of the height. The scroll is one fixed height, until the game is over, above a fan of the hand, in which two alike lie as one behind the other. The zoom buttons are left out, as pinching and a double tap do their work. Held sideways, the scroll and hand stand beside the map and there are no small cards.

## Verification

| Scenario                                              | Expected                                                | Verified                           |
| ----------------------------------------------------- | ------------------------------------------------------- | ---------------------------------- |
| Every card, every way of carrying it out              | Reached by what is offered, and nothing else is offered | `choices.spec.ts`                  |
| Place followers one at a time, then Undo each         | One press back at a time, no action                     | `session.spec.ts`                  |
| Undo while a card is on its way                       | The card lands; the next Undo takes it back             | `session.spec.ts`                  |
| Another player's swap                                 | The choice that would undo it is missing                | `session.spec.ts`                  |
| Press a follower, then the sea                        | Chosen, then let go                                     | `table.spec.ts`                    |
| Trade places from the order                           | Both regions change places before one is fixed          | `table.spec.ts`, `session.spec.ts` |
| Every card of every scenario played through the table | Always leads to the summons                             | `table.spec.ts`                    |
| Every prompt from 1440 down to 320 wide               | The map stays put and the words stay on the scroll      | `table.spec.ts`                    |
| Every motion, Undo and history step                   | No `matrix()`, everything back at rest                  | `motion.spec.ts`                   |
| Steps without an action                               | Within 0.2 s                                            | `undo-timing.spec.ts`              |
| Small player cards                                    | Upright only; they count what the full ones count       | `table.spec.ts`                    |
| Another player's view of cunning actions              | Backs only                                              | `table.spec.ts`                    |
