# Gnostica harness scenarios

Written by `scripts/build-scenarios.mjs` (run it after building `@tabletop/gnostica`). Each opens with the first colour in its seats to choose its turn's option.

## Middle game

Two players on a 3×3 board grown to eleven territories, ten pyramids of every size and facing, three of them sharing the centre card.

- Tap Alice's large pyramid on the Lovers: the facing picker opens round it, and the prompt offers **Activate The Lovers**. Activate it, tap the pyramid again and tap the wasteland beyond it: it slides there, and the picker asks which way it points (the tick leaves it as it is). The Lovers' cup follows.
- Tap **Draw**, tap two cards in the hand, then **Draw 2**: the two go to the discards and two more come back.
- Toggle **Top-down view**, **Square tiles** and **Plain faces**: the same position in each look.

## Played card right, Played card middle, Played card left

The middle game with Alice's hand in another order, the King of Discs at the right of the hand, in the middle or at the left, and the Chariot and the Star beside it (on both sides of it in the middle).

- Play the King of Discs and tap Alice's medium pyramid pointing at the Queen of Cups: the Chariot and the Star are offered to grow the Queen into. Where the King, rising over the hand, would cover them (a desktop window, or a short phone), they stay in view by the harness's **Offered** trial.

## Two colours each

Two players with two colours each (Alice red and yellow, Bob blue and green), a Temperance and an Empress on the board.

- The prompt names the colour to play ("Alice (red): …") and the hand along the bottom is that colour's.
- End the turn: the next colour is Bob's blue, and his blue hand shows.

## Teams of three

Six players in two teams of three, seated alternately, two pyramids each round a board with the World, the Hermit and Justice.

- The player cards show **Team 1** and **Team 2**; every colour scores on its own.

## Star Wheel

Three players with the Star Wheel on; nobody has placed a zodiac pyramid yet.

- The wheel in the board's top left takes the first tap: any segment. The player card shows the sign chosen.
- Play a cup (Five of Cups) and end the turn on a blue segment: the same minion may use a cup again before the turn ends.

## Challenge called

The middle game with Bob's challenge standing, Alice to play before his last turn.

- A banner in the board's bottom left corner reads **Bob's challenge | 9/9**; its tooltip gives the terms.
- Bob's player card burns orange at its edge and carries a **Challenge!** band with "9 to win next turn, or out".
- Tap **Draw**, **Pass**, then **End turn**: Bob's turn begins, and the banner (now **Your last turn**, Bob being the viewer) and Bob's card band turn deep red.

## Challenge last turn

The middle game on Alice's own challenge's last turn, Alice to play it.

- The banner in the board's bottom left corner reads **Your last turn | 5/9**, deep red and breathing.
- End the turn short of 9 points: Alice is out, and the banner and card band go.

## A hand of major arcana

Alice holds the Fool, the Hermit, the Sun, the Chariot, the World and Justice; the board has Death, the Devil and Judgement, and the discards hold the Star.

- Play the Sun and target the space a pyramid points at: the choices offer a small pyramid or a medium one (cup and disc together).
- Play the Hermit: any pyramid targeted may be sent to any empty space, which the board marks.
- Play the World: the major arcana on the board are the targets; choosing Death gives its two swords.

## Shortcuts

Alice holds the Chariot and Death. Her medium pyramid stands on the Four of Rods pointing towards a gap two spaces of void wide; her small one points at Bob's medium on the Eight of Cups, and all of Bob's small pyramids are on the board.

- Play the Chariot and tap the medium: one space on is the wasteland, two on is the void, marked as a stop. Choose the void: the stop turns amber and the second rod must move it on, to the Five of Rods or past it.
- Play Death and tap Bob's medium: shrinking it to small is the only first choice, since Bob has no small left, and the second sword must destroy it.
