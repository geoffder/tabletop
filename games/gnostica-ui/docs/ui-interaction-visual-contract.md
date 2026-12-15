# Gnostica UI interaction visual contract

## Visual intents

- **Choosable pyramid.** A cyan ring on the table round a pyramid's base, over a dark band: a minion that can act now, a pyramid a chosen minion can target, or, when choosing the turn's option, a pyramid of the player's own that can be turned. Tapping it chooses it.
- **Chosen pyramid.** The ring turns amber: the minion acting (while several could), or the pyramid targeted.
- **Choosable space.** A cyan outline round a card or wasteland space, flattened with the table: a territory to activate, an empty space to place a first pyramid, a space a power targets, or where a moved pyramid or territory may go.
- **Chosen space.** The outline turns amber.
- **Facing picker.** Round the space of the pyramid being turned: four arrows lying on the table, an upright pyramid at the centre, and a tick when turning is optional (leave it as it points). Only the facings allowed are drawn. Each arrow points the way its facing will point on screen, so on a turned board the arrow away is east.
- **Hand card choosable.** A cyan outline: a card to bid, to play, or to discard before drawing. A card picked to discard or take back is raised and outlined in amber.

## Coexistence and precedence

- The board marks only the state at rest: while a move plays (the animator's drawn state, or the session updating the state shown) no ring, outline or facing picker shows.
- A pyramid's tap area covers the middle of the card under it. When choosing the turn's option, tapping a pyramid picks it to turn, and the prompt offers to activate the card it stands on instead. A card is also activated by tapping its uncovered parts.
- While a minion is still to be chosen, only minions are marked; once one is chosen, its targets are marked; once a target is chosen, only destinations are marked on the board and the other choices are listed in the prompt.
- **Shortcut halves.** The Chariot, Strength, Death and Sun are used one power at a time. A first power legal on its own is sent as it is. One that is legal only as the first half of a combined use (a rod stopping in the void or on a full space, a sword or disc needing a size or card nobody has) is held: its stop is marked amber, even off the board in the void, and only what finishes it is offered next: the minions able to use the second power (marked cyan when several), then the finishing uses as destinations or listed choices. The Sun's disc follows its cup at once. The pair is sent as one combined use.

## Shared visual state

- **Play selection** (session; stages minion, target, choice, partner, finish, facing; partner and finish only after a shortcut half). Produced by taps on pyramids, spaces, the prompt's choices and the facing picker; consumed by the board's marks, the facing picker and the prompt. Cleared whenever a new state is shown (`keepsLocalSelections` is false) and by tapping off the board's choices; Undo pops one stage at a time. Belongs to the player who made it (`selectionOwner`).
- **Picks** (session). Hand cards to discard, or bid cards to take back, one tap per Undo step. Cleared with every new state.
- **Draw panel open** (session). Opened by the prompt's Draw; cleared with every new state.
- **Drawn state and leaving pieces** (board animator). While a move plays, the board draws the incoming state and the pyramids and cards that left, fading at their old places. Both reset when the session shows a new state; History, Undo and replays play the same diff by piece and card id, within 0.18 s when there is no action.
- **Turning pyramids** (board animator). A pyramid whose facing changed in an action rolls from its old pose to its new one, alongside any slide. It is drawn as vectors only while it turns, then shown again as its pre-rendered look (`board/looks.ts`); every pyramid at rest is a look. A facing change with no action, as History steps back, swells a moment instead.
- **A card's pyramids** stand where `board/slots.ts` packs them by the room each takes as it lies or stands, inside the card and clear of one another: three large pyramids fit any card, however they lie. A pyramid turning on a shared card may move the others aside.
- **Turned board** (the turn-board toggle, a title preference). The table is seen a quarter round, north to the right: the spaces, the weave of the cards, every pyramid's facing, the facing picker's arrows and the history's "pointing right"-style words all turn with it; card coordinates and the rules do not.

## Regression checklist

- A pyramid on a card can be turned, and its card activated from the prompt.
- Every staged choice is taken back by one Undo, and Undo after the last stage undoes the action.
- No mark shows while a move plays; the marks of the next state appear once it lands.
- Reload shows the position unmoved (no replayed motion on `initial`).
