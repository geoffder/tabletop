# Gnostica rules interpretations

Rules base: the Looney Labs _Gnostica & Star Wheel_ rulebook (Gnostica by John Cooper, Kory Heath, Kristin Matherly and Jacob Davenport), the Gnostica FAQ at brightestbulb.net/games/gnostica/faq, and the Gnostica sticker sheet (GnosticaStickas.pdf, 2001), which shows each card's powers. The two-player variants come from Jacob Davenport. The readings are tested in `src/definition/*.spec.ts` and `src/model/*.spec.ts`.

## Table

- **No major arcana on the starting board** (a game option, off by default; the user's choice, 2026-12-18). The nine starting territories are the first nine minor cards from the top of the shuffled deck, after the hands are dealt; the rest of the deck, with the majors passed over, is then shuffled again, so they are not bunched near its top. Hands are dealt as usual and may hold majors.
- **Wasteland and void.** A space without a card is wasteland when one of its four orthogonal neighbours holds a territory, and void otherwise (the user's choice, 2026-12-14). Diagonal neighbours do not count.
- **Card orientation.** The rulebook lays cards in a basket weave and notes that a pushed territory may have to turn to fit. A card's orientation follows from its space (alternating like a chessboard), so the board does not store it.
- **Pyramids per space.** At most three pyramids of any colour may end a move in a space or be created there. The Empress and Emperor ignore the limit, and the Moon may enter a full space when its sword leaves three, so it stays out of a space already holding more. A pyramid the Chariot brings back to the space it left does not count against itself.
- **Void.** A pyramid left in the void returns to its owner's stash at once. Destroying, pushing or moving a territory can leave pyramids in the void.

## Turn

- **No pyramids on the board.** Placing a small pyramid in any orientation on an empty territory or wasteland is the only option. If every such space is taken, the turn has no option and the player can only end it (the user's choice, 2027-01-01; the FAQ does not cover it).
- **Pass.** Discarding no cards and drawing none passes the turn (FAQ #10).
- **Ending a turn.** After the turn's option, the player ends the turn, or ends it and calls a challenge.
- **Royalty.** Pages, knights, queens and kings have one power of their suit. The stickers give each one an icon and one blank.
- **Minions.** For a card played from the hand, every pyramid of the player's colour is a minion. For a card activated on the board, the minions are the player's pyramids on that card when it is activated, plus any of their pyramids that a minion affects during the turn: moved, pushed, created, grown, shrunk, replaced, relocated or oriented.
- **Targets.** A minion targets its own space when it points up and the next space in its direction otherwise, along with the pyramids in that space. It can always target itself. A cup reaches only the targeted space: a minion pointing sideways cannot create in its own space (the user's choice, 2026-12-14).
- **Using a power.** A power used at all must do something: a rod moves at least one space and a sword does at least one pip of damage (FAQ #7).
- **Played cards.** A card played from the hand goes to the discard pile before its powers are used, so the Star can grow a territory into itself and Judgement can draw itself back.

## Suit powers

- **Cups.** Adding a pyramid needs a small pyramid in the stash of the colour created. Creating a territory needs a spot card in the hand and a targeted wasteland with no other colour's pyramids. Your own pyramids stay on the new card.
- **Rods.** Only the end of a move counts: a pyramid may pass through the void or through spaces holding three or more pyramids (the user's choice, 2026-12-14, and FAQ #9). An upright minion cannot use a rod (FAQ #8). A pushed territory may pass through any space but must land on a wasteland ("an empty space next to a territory") with no other colour's pyramids (the rulebook). The landing space must be next to another territory, not just the space the pushed card leaves, so a card cannot be pushed out from the edge of the layout (the user's choice, 2026-12-18). A territory the Hermit sends lands by the same rule.
- **Coins.** The rulebook's Discs, named as Zarcana's sixth edition names them, as the two games share a deck (the user's choice, 2026-12-31). Coins cannot grow a wasteland into a spot card; only a cup creates territory. A major arcana cannot grow, and cannot be swapped for another one (FAQ #2).
- **Swords.** A sword can shrink a territory the player occupies (with no other colour's pyramids) as well as an empty one. A territory shrunk to nothing is removed; its space becomes wasteland or void. Destroying the last territory on the board ends the game at once and everyone loses, since nobody could play again (the user's choice, 2027-01-01; the FAQ does not cover it). As with exhausted bids, the result is recorded as a draw every player still in shares. A victim cannot be shrunk to one or two pips when its owner has no pyramid of that size to replace it (FAQ #6).

## Major arcana

- **Shortcuts.** The Chariot's two rods, Strength's two coins, Death's two swords and the Sun's cup then coin may act on one target as a single use, skipping the intermediate step. A pyramid the Chariot moves may turn where its first rod leaves it, as after any move, even where it could not stop (the void or a full space); when it moves itself with the second rod, it goes on the way it then points (the user's choice, 2026-12-19).
- **Fool.** Each card turned over is played as if from the hand: every pyramid of the player's colour is a minion, even when the Fool was activated on the board (the user's choice, 2026-12-14). Turned-over cards go to the discard pile. Each turn-over is the player's own action (TurnOverCard), as a draw is, and the only one open to them until they take it; the power of the card it finds may still be skipped. With no card left to turn over, the rest of the Fool is skipped.
- **Wheel of Fortune.** Its cup may create a territory from the top card of the draw pile, of any value, instead of a spot card from the hand.
- **Justice and the Hanged Man.** The hands are swapped only when the minion targets a pyramid of another colour. Otherwise the swap is skipped and the sword or rod can still be used.
- **Tower and Star.** The replacement territory may come from anywhere in the discard pile instead of the hand.
- **Moon.** Its rod may end in a space holding three pyramids only when its sword then destroys a pyramid there.
- **Judgement.** Draws as many cards from the discard pile as the minion has pips, up to the hand limit of six.
- **World.** Uses the powers of a different major arcana territory on the board, with the World's own minions.

## Draw pile

- Cards are drawn from the top of the draw pile. When it is empty, the discard pile is shuffled to make a new one, a card just played among it. Only a card in use as the Fool (itself, or the World copying it) stays out, until the cards it turned over are done with, or it could turn itself over without end (the user's choice, 2026-12-28). When both are empty, nothing is drawn.
- A draw of one card or more, a hand traded for and a card the Wheel of Fortune turns over show a player cards they did not know. Their actions must say they reveal information, so Undo cannot take them back; an action that leaves this out is refused.

## Winning

- **Challenge.** At the end of a turn, a player may call a challenge unless another challenge is still waiting for its last turn. If the challenger has the target score (8, 9 or 10, chosen when the game is created; 9 by default) at the end of their next turn, they win whatever anyone else scores (FAQ #11). Otherwise their colour is eliminated: its pyramids return to the stash and its hand is discarded.
- **Last left.** When every colour left belongs to one player or team, they win. In a plain two-player game, a failed challenge hands the game to the opponent.
- **Score.** A colour scores each territory where every pyramid is its own: 3 for a major arcana, 2 for royalty and 1 for a spot card. Wastelands score nothing.

## First player and seats

- **Bidding.** Every colour bids one card at once, in secret. The highest major arcana wins; with none, the highest minor arcana by rank (king, queen, knight, page, ten … ace). A tie sets the bids aside and everyone bids again. If the bidding ties until nobody has a card left, everyone loses (FAQ #15). The shared result model has no shared loss, so the game records a draw that every player shares, which tournaments score as a shared draw; the game's end still says that everyone lost.
- **Seats.** The tournament rule always applies (FAQ #13): seats are re-sorted by bid, and a tie among the losing bidders goes to whoever sits first to the winning bidder's left in the starting order.
- **Turn order (design).** The shared turn manager holds the order of the players, and nothing else stores it. The colours' seating follows from it: every player's first colour in that order, then, in the two-colour game, every player's second colour in the same order. The manager keys turns by player, and in the two-colour game one player's two colours take separate turns, so each colour records which of its player's seats it takes (`playerSeat`). That is the only seating kept outside the manager. The bids re-sort the seating freely, which no manager operation expresses, so revealing them sets the manager's order directly, as Kaivai's bidding does.
- **Refilling.** In reverse turn order, starting with the colour that will go last, each colour takes bid cards of its choice until it holds six.

## Starting positions

For tournaments, a game may be started with assigned starting positions (`docs/tournament-game-capabilities.md`).

- **Seating.** The assignment sets the clockwise seating: position zero takes seat one and the rest follow clockwise. It is the starting order the bidding uses to break ties among losing bids and to alternate the teams.
- **First turn.** The sealed bid still decides who takes the first turn and re-sorts the seats (FAQ #13): an assignment does not override the bidding, as with an auction in other titles.
- **Teams** follow the seats, alternating as the rules seat them: positions 0, 2 and 4 against 1, 3 and 5. In the two-colour game each player's colours sit alternately from their seat.
- **Colours and cards.** Each player's colours and hands, the deck and the board are those an unassigned game with the same seed deals. Only the seating and the teams change, so with assigned positions a team's colours need not share a temperature.

## Sides

- **Every colour for itself** is the standard game.
- **Two colours each** (two players, Jacob Davenport's first suggestion): each player plays two colours with two hands, seated alternately (A1, B1, A2, B2). Each colour is its own faction for every rule and scores on its own; a player wins when either of their colours wins a challenge.
- **Teams** (2 against 2 with four players, 3 against 3 with six): teammates sit alternately. As in the two-colour game, each colour is its own faction for every rule (the user's choice, 2026-12-14: friendly fire stays on), and a team wins when any of its colours wins a challenge. Whether two colours are enemies is decided in one place (`areEnemies`) so an allied variant can be added later.
- **Team bids.** Each team's bid cards are compared best card first, then the next best, and so on (the user's choice, 2026-12-14). Within a team, colours are seated by their own bids.
- **Hands.** A hand is seen only by the player who holds it. Teammates do not see each other's hands; a two-colour player sees both of theirs.

## Repetition

A position is the board (territories, pyramids and their orientations), the discard pile, the size of every hand and of the draw pile, the colour to move, the challenge and the Star Wheel. Hand contents are left out: other players cannot see them either. Cards moving from a hand to the discard pile make a new position. A position is recorded each time a turn ends.

- **Standard:** no repetition rule.
- **Refresh after a repeat** (Jacob Davenport's second suggestion): when a turn ends in a position that has occurred before, the next colour may discard and draw before taking its turn. No card is played with the refresh.
- **Draw on the third repetition:** the game is drawn when a position occurs for the third time. Every player still in the game shares the draw: in a team game, every player on a team that still has a colour in play.
- **No repeats (superko):** a turn may not end in a position that has occurred before. Calling a challenge makes a new position. A trade of hands cannot be undone, so it is refused outright when it would bring back an earlier position and no power left in the turn could change it, whether or not the player means to call a challenge (the user's choice, 2026-12-29).

## Star Wheel

- **Zodiac pyramid.** Each colour sets one small pyramid from its stash aside as its zodiac pyramid. On its first turn it places it on any segment; on later turns it moves it one to three segments clockwise, at the start of the turn.
- **Colour bonus.** At the end of the turn, a minion that used the power of its segment's colour (blue: cup, yellow: sword, green: coin, red: rod) may use it once more. When several did, the player chooses which. The extra sword and rod act as a one-pip minion.
- **Bonus roll.** At the end of the turn a twelve-sided die is rolled (protected randomness, public result). When it matches the zodiac pyramid's segment, the colour fills its hand to six without discarding.
