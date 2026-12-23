# Zark City rules interpretations

Rules base: Andrew Looney's _Zark City_, version 2, as Looney Labs prints it for the Pyramid Arcade (`Rules.ZarkCity.pdf`) and as its two-page _How to Play_ sheet gives it (`ZarkCity.pdf`), both on looneylabs.com; the Looney Pyramids wiki's page on Zark City where the two are silent. The rule choices were settled with the user on 2026-12-23. Each reading has a test in `src/definition/rules.spec.ts`.

## Equipment

- **The Zark City deck** (the user's choice): 65 square cards, five suits — Stars, Spades, Hearts, Clubs, Diamonds — of ace, two to ten, jack, queen and king; no jokers.
- **Pyramids:** three of each size per player, 2 to 5 players.

## Setup

- Three cards each, seen only by their player. While any hand holds nothing but aces and face cards, every player draws one more card, until all hold a number card (the rules have the player show their hand to prove it; the game deals the extra cards itself).

## Who starts

- Everyone chooses a number card face down; once all have chosen, the cards are shown. The highest number goes first.
- **Ties** (the user's choice: the family's convention, never who chose first, since play is asynchronous): the tied players choose again, each from the number cards they have not yet shown. A tied player with none left drops out of the tie; if every tied player is out of number cards, the first player is drawn at random among them (our reading).
- The card a player last showed is their starting card; earlier ones stay in the hand.
- **First round:** the first player's starting card is laid in the middle of the table with a small pyramid on it. Then, in turn order, each other player lays theirs beside any card on the table with a small pyramid on it. Normal turns then begin with the first player.

## Turn

- Draw a card, then take one of the eight options, then discard down to six.
- **Draw:** three more cards. When the pile and the discards run out, a draw takes what is left (our reading, so a player is never left without an option).
- **Grow:** one of your pyramids for the next size up, from your stash.
- **Spawn:** a small pyramid on a card you occupy.
- **Build:** a number card from your hand on an empty space beside (side to side) a card you occupy.
- **Move:** one of your pyramids onto a card beside its own, side to side. There is no limit on pyramids per card.
- **Demolish or convert:** another colour's pyramid on or beside a card you occupy. Spend face cards and aces worth at least its size (king 3, queen 2, jack or ace 1); no card may be spent that the rest did not need. Points left over draw that many cards. Demolish returns the pyramid to its owner; convert also puts one of yours of its size or smaller in its place. Only other colours' pyramids may be targeted (the wiki's reading).
- **Fly:** spend an ace to move a card you occupy, with every pyramid on it, to an empty space beside (side to side) another card. The cards must stay in one group, though a corner-to-corner touch is enough to keep them joined.
- **Hatch:** with no pyramids on the board, build a number card from your hand beside any card and put a small pyramid on it.
- A new card is laid at right angles to its neighbours on a tall deck; the Zark City deck's cards are square, so the board is a plain grid. The board's shape is drawn, not stored.

## Winning

- A **power block** is three joined cards, in a line or bent, that are three of a kind or a run of one suit in any order. You win when you alone occupy all three.
- Blocks are checked at the end of every turn, after the discard. The player whose turn it was wins if they hold one; otherwise the first other player in turn order who does (the user's choice).
