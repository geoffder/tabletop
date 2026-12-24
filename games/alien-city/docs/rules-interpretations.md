# Rules interpretations

Choices made where the rules leave room, or where online play needs a firm rule. The rules are Michael Schoessow's Alien City, version 2.2 (2004), as Looney Labs publishes them for pyramids ([AlienCity22.pdf](https://www.looneylabs.com/sites/default/files/pyramid_rules/AlienCity22.pdf)), checked against version 1.2 (2002), the piecepack edition ([acity.pdf](https://superdupergames.org/rules/acity.pdf)). Where the two differ, version 2.2 is followed unless said otherwise. Tests in `src/definition/game.spec.ts` and `src/definition/competition.spec.ts` cover each reading.

## The city

- **Twenty tiles, five of each guild** (red energy, blue synthesis, green control, black builders), shuffled and laid in four columns of five rows, each turned at random, so its guild icon lies on any one of its four lots. The city is dealt before the order of play is drawn, so who sits where never changes it.
- **Lots are named as the rulebook names them**: columns A–H and rows 1–10, A1 at the lower left. Each tile is the 2 × 2 lots it covers.
- **Each builder's supply**: Black has 2 red, 3 blue and 2 green towers, White 3 red, 2 blue and 2 green, and each has 3 domes of each guild and 3 caps of their own colour.

## A turn

- **Black builds first**, then the builders alternate. A turn is one build, then the choice of capping any uncapped tower in the city, the one just built included, or not. Each is its own action, so Undo takes back the cap before the build. With no cap left or no tower in the city, the turn ends after the build.
- **No cap after the last build.** A build after which neither builder can build ends the game, and its builder may not cap (the rules: the very last action of the game may not be a cap). The game knows this as the build is made, so it never offers the cap.
- **A builder who cannot build is passed over** while the other still can, and the action that ended the turn records it (`passedPlayerId`). The game ends once neither can build: the city has no lot left, or no structure left in either supply fits any lot left.

## Where a structure may go

- **The street rule.** Empty lots are the streets. After a build, the empty lots must still be one network, joined north–south and east–west, and every structure, the new one included, must still face at least one empty lot.
- **The icon lot is built last.** A tile's icon lot opens only once every other empty lot of the tile would break the street rule if built. Whether the structure in hand fits another lot by colour does not count: the rulebook's own example (D5 and E4) turns on the street rule alone, and so the icon lot is open or shut the same for both builders and every structure.
- **The colour rules.** A dome goes on a tile of its own guild. A tower goes on a tile of its own guild, on any black tile, or on any tile already holding two structures.
- **Off-colour domes.** A dome may go on another guild's tile only when no lot of its own guild is open. Version 1.2 says the dome rule takes precedence over the rule that a tile's first two structures match it, so such a dome may go on any open lot, even one on a tile holding fewer than two structures. The street rule and the icon lot still apply.

## Scoring

- **Distance** is the number of empty lots crossed between two structures, stepping north–south and east–west. Two structures side by side on one street are 2 apart (version 1.2's example); the walk can never pass straight from one structure to the next.
- **Customer base**: the structures within 2 of the tower whose guild differs from the tower's. Black domes are always customers.
- **Distance to the competition**: to the nearest other tower of the tower's guild, capped or not. **With no other tower of its guild in the city**, which happens only when the game ends with that guild's towers unbuilt, the rules give no distance; the distance counts to the farthest structure in the city, as far as any rival could have stood.
- **Points** for each capped tower are its customer base times its distance to the competition.
- **Green bonus.** For each uncapped green tower, the nearest red tower and the nearest blue tower each pay 10 less twice their distance to the builder who capped them; towers more than 4 away pay nothing, as does a nearest tower nobody capped. **Towers tied for nearest** pay only if one builder capped every one of them, and then a single bonus (version 2.2; version 1.2 pays nothing on a tie).
- **The higher total wins; equal totals are a draw.** Neither version breaks a tie. The final scores are the totals.

## Who plays Black

- **The Black option** chooses at game creation: Random (the default), the game creator, or the opponent. The creator is the seat whose user created the game; in a local game, where every seat belongs to that user, it is the first seat. If the creator does not play, Black is drawn by lot.
- **Tournaments** seat players in order: seat one plays Black whatever the option says; the tournament and league forms show the option as "Seat one".
