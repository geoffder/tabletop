# Alien City scenarios

The dev harness lists these under **Scenarios**. Alice plays Black and Bob White; loading one again starts it over. Each is the first position of a seeded random game that shows what it is named for. Regenerate them with `node scripts/build-scenarios.mjs` after building `@tabletop/alien-city`; the script prints what each one holds, as quoted here.

- **Midgame.** A busy city halfway through (20 structures, caps of both colours), Alice to build. Choose a structure and point at the lots: the ghost stands there, the badges show each tower's value after the build with what it gains or loses, and a tower being built shows its customers ringed and the walk to its nearest rival. Point at any tower to see the same for it.
- **Last build.** Alice can end the game: a green dome on G9 leaves neither builder a build, so the game ends at once, with no chance to cap, and the result shows the totals. A green dome on H10 does not end it.
- **Passed over.** Bob is to build and Alice can build nothing. After Bob's turn (a build, then a cap or Skip), Bob builds again; the history line and the banner say Alice could not build.
- **Green bonus.** The uncapped green tower on E2 pays White 6, as White capped the nearest red or blue tower. Bob is to build. Point at the green tower: the walk to the tower it pays for is drawn in green, and Bob's card (White) shows a +6 chip. Capping the green tower ends the bonus.
- **Emblem lot open.** Alice is to build, and the emblem lot H5 is open: every other empty lot of its tile would cut the streets. Choose a dome of the tile's guild and H5 has a ring.
- **Dome off its colour.** No black lot is open, so Alice's black dome may go on any open lot: choose it and the rings stand on other guilds' tiles.
