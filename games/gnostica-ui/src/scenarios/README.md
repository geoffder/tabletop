# Gnostica harness scenarios

Written by `scripts/build-scenarios.mjs` (run it after building `@tabletop/gnostica`). Each opens with the first colour in its seats to choose its turn's option.

## Middle game

Two players on a 3×3 board grown to eleven territories, ten pyramids of every size and facing, three of them sharing the centre card.

- Tap Alice's large pyramid on the Lovers: the facing picker opens round it, and the prompt offers **Activate The Lovers**. Activate it and tap the wasteland beyond it (the pyramid, the only thing its rod can move, is chosen at once): it slides there, and the picker asks which way it points (the tick leaves it as it is). The Lovers' cup follows.
- Tap **Draw**, tap two cards in the hand, then **Draw 2**: the two go to the discards and two more come back.
- Toggle **Top-down view**, **Square tiles** and **Plain faces**: the same position in each look.

## Played card right, Played card middle, Played card left

The middle game with Alice's hand in another order, the King of Coins at the right of the hand, in the middle or at the left, and the Chariot and the Star beside it (on both sides of it in the middle).

- Play the King of Coins and tap Alice's pyramid on the Three of Rods (with **Auto-pick minions** on in the view menu, no minion is chosen first): the Chariot and the Star are offered at once to grow the Queen of Cups into, the only territory a minion targets that they fit. Where the King, rising over the hand, would cover them (a desktop window, or a short phone), they stay in view: the King slides along the strip and the hand parts round it, and any of them still under it are drawn over it.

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
- The prompt asks each colour to choose its sign; the pyramid drops onto it. Later moves hop sign by sign.
- On a phone the wheel opens by itself for the first tap and shrinks once the pyramid lands; tap it to open it again, tap off it to shrink it.
- End the turn (Draw, Pass, **End turn** … then roll Zodiac, marked can't be undone): the die is thrown into the hub, tumbles, bounces and lands with the roll face up; a roll on the roller's sign lights the segment.
- Play a cup (Five of Cups) and end the turn on a blue segment: the same minion may use a cup again before the turn ends.

## Challenge called

The middle game with Bob's challenge standing, Alice to play before his last turn.

- A banner in the board's bottom left corner reads **Bob's challenge | 9/9**; its tooltip gives the terms.
- Bob's player card burns orange at its edge and carries a **Challenge!** band with "9 to win next turn, or out".
- Tap **Draw**, **Pass**, then **End turn**: Bob's turn begins, and the banner (now **Last turn**) and Bob's card band turn deep red.

## Challenge last turn

The middle game on Alice's own challenge's last turn, Alice to play it.

- The banner in the board's bottom left corner reads **Last turn | 5/9**, in a deeper red.
- End the turn short of 9 points (Draw, Pass, **End turn**): Alice is out, and the banner and card band go. Bob is the last standing, so the game ends: the header reads **End of game**, and the action area reads **[blue pyramid] Bob won**, over "The last standing after Alice failed the challenge" (in a hosted game Bob reads **You won**, and Alice "after you failed"). The history's last line is "Alice failed the challenge and is out, leaving Bob the last standing".

## Challenge won

Alice on her own challenge's last turn, holding the Sun, the Moon and the Star: 9 of 9.

- Tap **Draw**, **Pass**, then **End turn**: the game ends. The action area reads **[red pyramid] Alice won**, over "Alice ended the challenge's last turn with 9 points, 9 to win" (in a hosted game Alice reads **You won** and "You ended …"). The history's last line is "Alice won the challenge and the game".

## Team challenge won

The challenge won in teams of three: red, Finn's colour, holds the Sun, the Moon and the Star on its challenge's last turn; Cleo (yellow) and Bob (purple) are on red's team.

- Tap **Draw**, **Pass**, then **End turn**: the action area reads **Finn, Cleo, and Bob won**, each name after their colour's pyramid, and "Finn ended the challenge's last turn with 9 points, 9 to win". In a hosted game Cleo's list starts with her: **You, Finn, and Bob won**. The history's last line is "Finn won the challenge and the game for their team".

## Repetition draw

Two players under **Draw on the third time**; the position Alice's turn leaves, if she changes nothing, has come round twice already.

- Tap **Draw**, **Pass**, then **End turn**: the game is drawn. The action area reads **Drawn**, over "The same position came round a third time", and the history's last line is "Alice ended the turn in a position seen twice before: the game is drawn".

## Last territory

One territory left, the King of Cups, with Alice's medium pyramid on it and Bob's small one beside it.

- Play the Three of Swords and tap the territory: it may be shrunk into the Four of Cups, or destroyed, which the choice warns loses the game for everyone.
- Destroy it: the game ends at once. The action area reads **Everyone was lost to the void**, over "The last territory was destroyed", and the history's last line says the same.

## Bids run out

The bidding for turn order with one card in each hand: Alice the King of Cups, Bob the King of Rods.

- Bid Alice's King, then Bob's (the harness hands the bid to Bob): the bids tie with both hands empty, so nobody can bid again. The action area reads **Nobody won**, over "The bids tied with a hand left empty", and the history reads "Bids tied (Alice King of Cups, Bob King of Rods) with a hand empty: nobody wins".

## A hand of major arcana

Alice holds the Fool, the Hermit, the Sun, the Chariot, the World and Justice; the board has Death, the Devil and Judgement, and the discards hold the Star.

- Play the Sun and target the space a pyramid points at: the choices offer a small pyramid or a medium one (cup and coin together).
- Play the Hermit: any pyramid targeted may be sent to any empty space, which the board marks.
- Play the World: the major arcana on the board are the targets; choosing Death gives its two swords.

## More major arcana

Alice holds the Hierophant, the Devil, the Empress, Judgement and the Hanged Man, with three pyramids on a 3×3 board: her large and medium both point at Bob's medium, her small at Bob's small. Twelve cards lie in the discard pile; Bob holds three.

- Play the Hierophant: Alice's pyramids are marked, asking for one to be chosen; turn on **Auto-pick minions** in the view menu and Bob's medium and small are marked at once instead, with no minion to choose ("replace an enemy pyramid a minion targets"). Tap the medium and pick a facing: his staff comes down behind it, light falls from its cross and Alice's medium takes its place in it, the large minion flashing (the largest of the two reaching it).
- Play the Devil with **Auto-pick minions** on: Alice's three pyramids and Bob's two are marked ("turn a minion, or a pyramid a minion targets"). Turn Bob's small: a chain runs from Alice's small to a shackle round it and fire circles its foot the way it turns. Turn one of Alice's own: the fire without the chain.
- Play the Empress: its first power turns a minion itself, which fire circles, without the chain.
- Play the Hanged Man, skip its rod and trade: a hand of cards edged in each colour crosses between the minion and Bob's pyramid, and the hands swap.
- Play Judgement with the large pyramid (picked for you with **Auto-pick minions** on) and take a card from the discard pile: it flies into the hand, and a trumpet sounds over the minion.

## Shortcuts

Alice holds the Chariot and Death. Her medium pyramid stands on the Four of Rods pointing towards a gap two spaces of void wide; her small one points at Bob's medium on the Eight of Cups, and all of Bob's small pyramids are on the board.

- Play the Chariot and tap the medium: one space on is the wasteland, two on is the void, marked as a stop. Choose the void: the stop turns amber and the second rod must move it on, to the Five of Rods or past it. With **Auto-pick minions** on, the medium is tapped as the target with no minion chosen first, and the second rod's ends are offered with none asked for.
- Play Death and tap Bob's medium: shrinking it to small is the only first choice, since Bob has no small left, and the second sword must destroy it. With **Auto-pick minions** on, the medium is tapped straight away and the destroy is offered with no minion asked for.

## Lone larges

Four players on a 5×4 board of twenty territories (majors, royalty and spot cards of every suit), a large pyramid alone on each: every colour's five, pointing every way in turn.

- Toggle **Minimal faces**: each pyramid stands aside from what tells its card's emblem apart.
- Toggle **Top-down view** and **Square tiles**: the same pyramids on the same faces in each look.

## Crowded cards

Four players on a 4×4 board of sixteen territories, mostly majors and royalty (the longest columns of coins), three pyramids on each in a mix of sizes and facings. Bob (red) to play.

- Drag the view menu's **Coin size** slider: the coins grow and the pyramids move to keep clear of them, crowding each other on the cards.
- The coins are thick: each shows its edge below it, towards the viewer, on cards lying across too, and the cyan marks round the pyramids Bob may choose, and round the cards, draw under the coins, the pyramids still over them. **Flat coins** draws them without it.
- Toggle **Minimal faces**, **Square tiles** and **Top-down view**: the same crowding in each look.

## Three larges

Four players on a 4×2 board of majors: three large pyramids on each of six (the Magician, the Hierophant, the Chariot, Justice, Temperance and the High Priestess, standing and lying across, all standing up, or pointing ways mixed), and a large one alone, standing up, on the Moon and the Wheel of Fortune, both lying across, their names up their right ends. Alice (red) to play.

- Pick **Minimal faces** (Light or Dark) and drag **Coin size** from ×1 to ×1.8: the coins grow and the pyramids keep clear of them. Up to ×1.45 the three larges on each card stand clear of the coins and of each other, covering a major's name where there is no other room; past ×1.5 a lying pyramid's tip reaches off the card before the pyramids hide one another (the Chariot at ×1.8: its two lying pyramids base to base, their tips over the cards either side).
- At every size the lone pyramids on the Moon and the Wheel of Fortune leave the names clear: from about ×1.6, where the coins leave too little room beside the name, each stands behind the coins, its peak over the card behind.
- Pick the tarot faces: the same pyramids keep off the art's name banners.

## Refit worst case

The Sun lying across holds Alice's small pyramid pointing away, her medium standing, and Bob's large pointing towards the viewer: laid out afresh, growing the medium would swap the small and the large end for end.

- Play the King of Coins, tap the medium (the minion), tap it again (the pyramid to grow) and tap the tick: the medium swells into a large where it stands, the small and Bob's large staying at their ends, nudged a little to make room.
- Undo: the card is laid out exactly as before.

## One for each power

`suit-…` and `major-…`: the card is in the middle with Alice's medium pyramid on it, turned as its power asks. Bob has a small pyramid east of it, a large one north and a medium one west, Alice a small one on the south-east corner, and nobody stands to the south. For the Empress, the Emperor and the Moon, Bob has three to the east. Tap the middle card's uncovered part, then:

| Scenario                  | What should happen                                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Suit cups                 | Add a small pyramid beside Bob's, one of Alice's or a copy of his.                                                               |
| Suit rods                 | The medium moves south one or two spaces, and may turn.                                                                          |
| Suit coins                | Grow the medium to large, or the Six of Cups to the south into a knight from the hand.                                           |
| Suit swords               | Destroy Bob's small pyramid.                                                                                                     |
| Major 00 fool             | Turn over two cards, the King then the Queen of Rods, using each or skipping its power; the turn-overs themselves offer no Skip. |
| Major 01 magician         | Choose a suit first; it then plays as that suit.                                                                                 |
| Major 02 high priestess   | Discard and draw, twice.                                                                                                         |
| Major 03 empress          | Turn the medium east, then add a fourth pyramid to Bob's three there.                                                            |
| Major 04 emperor          | Turn the medium east, then move it in with Bob's three there.                                                                    |
| Major 05 hierophant       | Replace Bob's large pyramid with one of Alice's.                                                                                 |
| Major 06 lovers           | Move the medium, then add a pyramid where it points.                                                                             |
| Major 07 chariot          | Move the medium twice, turning it between if wanted.                                                                             |
| Major 08 strength         | Grow the Six of Cups to the south, then the medium.                                                                              |
| Major 09 hermit           | Send Bob's large pyramid, or the medium, to any empty space.                                                                     |
| Major 10 wheel of fortune | Lay the deck's top card to the south, or the Five of Cups, or add a pyramid.                                                     |
| Major 11 justice          | Trade hands with Bob, then destroy his small pyramid.                                                                            |
| Major 12 hanged man       | Skip the rod, then trade hands with Bob; pushing his pyramid away first leaves nobody to trade with.                             |
| Major 13 death            | Shrink Bob's large pyramid by two, then destroy it with the second sword.                                                        |
| Major 14 temperance       | Lay the Five of Cups to the south, then add a pyramid on it.                                                                     |
| Major 15 devil            | Turn the medium, or whatever it points at, three times.                                                                          |
| Major 16 tower            | Turn the medium south, then shrink the Knight of Cups there into a card from the discards.                                       |
| Major 17 star             | Turn the medium south, then grow the Six of Cups there into the Page of Swords from the discards.                                |
| Major 18 moon             | Move the medium in with Bob's three to the east, then thin that space, with no Skip.                                             |
| Major 19 sun              | Add a small pyramid or a medium one to the south; after a small one, the coin grows the medium or the territory.                 |
| Major 20 judgement        | Take back up to two discards, one for each of the medium's pips.                                                                 |
| Major 21 world            | Copy the Hierophant in the far corner, then replace Bob's large pyramid.                                                         |
