# Rules interpretations

_Alexandros_ is by Leo Colovini (Winning Moves, 2003), who has permitted this edition (see `PERMISSIONS.md`). Its rules were read from the German rules sheet and checked against the English rules as published by Rio Grande Games. This page records what the title does where those rules leave room, or where online play needs a firm rule. The specs in `src/definition/` cover each reading.

## What is this title's own

- **The map.** The published board is its publisher's artwork, so this title has a map of its own: 201 triangles, 75 of them with an emblem, fifteen of each kind, no two side by side. Its outline and its emblems are in `src/model/map.ts` and nothing else depends on them, so another layout can take its place by changing that file. Lines and spaces are numbered by their place in the grid.
- **The numbers** are the published game's: 55 cards (eleven of each emblem), 65 dark walls and 10 red ones, four guards a player, 100 points.

## Alexander's march

- **Distance** is counted in lines along the map from the point where he stands to the nearest corner of a space. Walls neither help nor hinder.
- **He stands on every space around his point.** A space is free when no wall is on a side of it and no figure stands on it. Alexander only ever stands on points, so the spaces that meet at his are taken to have him on them. Every march therefore covers at least one line; he never marches to where he already is.
- **Any corner, any shortest route.** He may stop at any of the three corners of the space, and the walls follow one of the shortest routes to that corner, whichever the player likes. The edge of the map can be walled like any other line, and a wall is never doubled.
- **The card from beside the map is replaced at once**, so the new one can be taken as an action in the same turn. That turns up a hidden card, so Undo cannot take the march back. A march with a card from the hand can be undone.
- **A face-up card whose emblem has no free space stands for any emblem.** The player names one, and Alexander goes to the nearest free space of it. A card played from the hand never stands for another emblem.
- **Too few walls.** A corner is offered only if some shortest route to it can be built with the walls left, red ones included. If no space of an emblem can be reached so, it counts as having none free.
- **Nowhere to go.** If no card could move him at all, the game ends before that turn. The rules do not foresee it, and it takes nearly every emblem space to be shut.

## Two actions

- **They may be given up.** The rules say a player _may_ take two actions, so a turn can be ended early.
- **Face-up cards taken as actions** leave their place empty until the turn ends, when both are filled again. When red walls have been used the game is over at that point and no card is turned up.
- **The discards become the new deck** when a card is needed and the deck is empty.
- **The land not yet closed off is a province too**, since the edge of the map counts as a boundary. Nobody could pay for it early on, but late in the game it may be occupied.
- **Occupying** takes at least one guard on an emblem space, a card for each other emblem space, and more guards in place of cards if the player likes. A province without an emblem cannot be occupied, nor one the player already holds.
- **Taking over** costs two cards of its emblem for each guard turned out, on top of occupying the province as if it were empty. It is one action. With three or four players, the player turned out receives half of all the cards played, rounded up, of the taker's choosing; with two players they receive none.
- **Levying taxes** needs a card of the emblem under any of the player's guards, even one in a province that does not pay because two or more guards stand there. Every player is paid at once.
- **Recalling a guard** is one of the two actions, and needs no card.

## The end

- **Red walls**: the turn in which one is first built is the last. Its player still takes both actions, and the game is over: the round is not played out, so some players may have had a turn more than others. Using the last dark wall exactly does not end the game.
- **A hundred points** end the game at once, after everybody has been paid for the same levy. The English rules say 100 or more and the German _more than_ 100; this title follows the English.
- **Ties** are not broken by the rules, so players level at the top share the win.
