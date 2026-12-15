# Gnostica UI interaction visual contract

## Visual intents

- **Choosable pyramid.** A cyan mark on the table round the pyramid's footprint, over a dark band, as Homeworlds draws them (`board/marks.ts`): a rounded triangle round the face a lying pyramid lies on, its tip along the pyramid's, or a rounded square round a standing pyramid's base. It marks a minion that can act now, a pyramid a chosen minion can target, or, when choosing the turn's option, a pyramid of the player's own that can be turned. Tapping it chooses it.
- **Chosen pyramid.** The mark turns amber: the minion acting (while several could), or the pyramid targeted.
- **Choosable space.** A cyan outline round a card or wasteland space, flattened with the table: a territory to activate, an empty space to place a first pyramid, a space a power targets, or where a moved pyramid or territory may go.
- **Chosen space.** The outline turns amber.
- **Facing picker.** Round the space of the pyramid being turned: four arrows lying on the table, an upright pyramid at the centre, and a tick when turning is optional (leave it as it points). Only the facings allowed are drawn. Each arrow points the way its facing will point on screen, so on a turned board the arrow away is east.
- **Hand card choosable.** A cyan outline: a card to bid, to play, or to discard before drawing. A card picked to discard or take back is raised and outlined in amber.

## Coexistence and precedence

- The board marks only the state at rest: while a move plays (the animator's drawn state, or the session updating the state shown) no pyramid mark, outline or facing picker shows.
- A pyramid's tap area covers the middle of the card under it. When choosing the turn's option, tapping a pyramid picks it to turn, and the prompt offers to activate the card it stands on instead. A card is also activated by tapping its uncovered parts.
- **What a card does, and its name, are not hidden.** On the board a card's name is in a band along the foot of its art: the tarot art's own banner on the majors, royalty and aces, and one the board draws on the other pips and on square tiles (whose crop loses the art's); a plain face writes it there too. Its power coins (as many as the card's value, blanks filling out those with fewer powers) stand in a column up the card's left edge from the corner nearest the viewer, above the band where the band runs along that edge (`board/coins.ts`), in either face style. Its own pyramids keep off the coins always and off the name whenever they fit elsewhere, and stand behind or beside both, so none rises across them on screen. At rest the coins are drawn again over every pyramid, as a pyramid on the card in front can rise across them; while a move plays they show on the card only. Hand cards keep their coins in the upper left corner, or in the middle of a plain face.
- While a minion is still to be chosen, only minions are marked; once one is chosen, its targets are marked; once a target is chosen, only destinations are marked on the board and the other choices are listed in the prompt.
- **Shortcut halves.** The Chariot, Strength, Death and Sun are used one power at a time. A first power legal on its own is sent as it is. One that is legal only as the first half of a combined use (a rod stopping in the void or on a full space, a sword or disc needing a size or card nobody has) is held: its stop is marked amber, even off the board in the void, and only what finishes it is offered next: the minions able to use the second power (marked cyan when several), then the finishing uses as destinations or listed choices. The Sun's disc follows its cup at once. The pair is sent as one combined use.

- **Phones.** Below the `sm` breakpoint the players' column peeks in 3 vw at the game column's edge (`phoneColumns.sidePeekVw: 3`), a few pixels beside the platform's gap, leaving the board as much of the screen as the cue to swipe allows.

## Shared visual state

- **Play selection** (session; stages minion, target, choice, partner, finish, facing; partner and finish only after a shortcut half). Produced by taps on pyramids, spaces, the prompt's choices and the facing picker; consumed by the board's marks, the facing picker and the prompt. Cleared whenever a new state is shown (`keepsLocalSelections` is false) and by tapping off the board's choices; Undo pops one stage at a time. Belongs to the player who made it (`selectionOwner`).
- **Picks** (session). Hand cards to discard, or bid cards to take back, one tap per Undo step. Cleared with every new state.
- **Draw panel open** (session). Opened by the prompt's Draw; cleared with every new state.
- **Drawn state and leaving pieces** (board animator). While a move plays, the board draws the incoming state and the pyramids and cards that left, fading at their old places. Both reset when the session shows a new state; History, Undo and replays play the same diff by piece and card id, within 0.18 s when there is no action.
- **Turning pyramids** (board animator). A pyramid whose facing changed in an action rolls from its old pose to its new one, alongside any slide. It is drawn as vectors only while it turns, then shown again as its pre-rendered look (`board/looks.ts`); every pyramid at rest is a look. A facing change with no action, as History steps back, swells a moment instead.
- **A card's pyramids** stand where `board/slots.ts` packs them by the room each takes as it lies or stands, inside the card, clear of one another and of the card's coins, and of its name where they can: three large pyramids fit any card clear of a major's three coins, however they lie, and one or two pyramids always leave the name clear. A pyramid turning on a shared card may move the others aside.
- **Turned board** (the turn-board toggle, a title preference). The table is seen a quarter round, north to the right: the spaces, the weave of the cards, every pyramid's facing, the facing picker's arrows and the history's "pointing right"-style words all turn with it; card coordinates and the rules do not.

## Regression checklist

- A pyramid on a card can be turned, and its card activated from the prompt.
- Every staged choice is taken back by one Undo, and Undo after the last stage undoes the action.
- No mark shows while a move plays; the marks of the next state appear once it lands.
- Every card's coins show in full with three large pyramids on it, and its name with one or two, on tarot cards, square tiles and a turned board.
- Reload shows the position unmoved (no replayed motion on `initial`).
