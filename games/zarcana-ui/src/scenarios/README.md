# Zarcana harness scenarios

Written by `scripts/build-scenarios.mjs` (build `@tabletop/zarcana` first). Each opens on the first
player's option.

## Middle game

Two players, nine cards with the Chariot, the Moon, the Lovers and the Tower among them, and the Sun
stacked on the Eight of Rods. Alice holds the Fool, the Emperor, the Queen of Swords, the Two of Cups
and Judgement.

- Tap the Chariot (it holds Bob's medium pyramid): the panel asks which pyramid uses it, the medium
  marked. Tap it: its two moves are offered. Move to a marked space, then again, or Done.
- Turn on **Auto-pick minions** in the view menu and play the Emperor: the Three of Rods and Alice's
  large on the Seven of Swords are marked at once, with no pyramid to choose; tap one and the
  pyramid that reaches it attacks.
- Tap the 2 on the Sun's corner: the stack opens beside it, the Sun first, then the Eight of Rods; a
  tap anywhere else puts it away.
- Play the Fool: turn over two cards, each played if any pyramid can.
- Play the Emperor with a pyramid lying towards Bob's: attack and demand cards; Bob chooses which.
- Play the Queen of Swords: royalty from the hand is wild, any suit's power.

## Gateway and Doppelganger

The extra cards in play: the Gateway on the board, the Doppelganger in hand with the Devil last
discarded, the Wheel of Fortune and the World on the board.

- Play the Doppelganger: it is the Devil. Choose the minion, then turn as many pyramids on its space
  and the four beside it as you like, then Done; Undo takes back one turn at a time.
- Use the Gateway: teleport to any other territory.
- Use the World: copy the Wheel of Fortune, and build face down.

## Ready to call the end

Three players, the deck already reshuffled.

- Call the end: everyone takes one more turn, the caller last; then the territories are scored.
