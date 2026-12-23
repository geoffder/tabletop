# Minoa scenarios

The dev harness lists these under **Scenarios**. `scripts/build-scenarios.mjs` writes them (build the logic package first); `src/lib/model/scenarioFiles.spec.ts` plays each claim below through the engine.

## Closing off

Two players, Alice (red) to move. Black sticks run five sides of the way round D5, and one lies on A2–B2 in the near corner.

- The line that would close the ring, C4–C5, is marked in thin red and takes no stick: the ring would close off a region with no edge line.
- A black stick on A1–B2 closes off the corner triangle beside A2–B2, which has an edge line, so it is allowed and the board has two regions.

## Filling the edge

Two players, Alice (red) to move, with one coloured stick left; Bob has placed none of his. A black wall runs from E1 to E5.

- Alice places her last stick on F9–E9: Bob's twelve sticks fill every free edge line at once, one after another round the board, and play goes on.
- A black stick instead leaves the edge as it is.

## Last region

Two players, Alice (red) to move. Red holds the far three sides, blue the near three, and a black wall from E1 dips below the middle to E9 with one gap, D4–E4.

- Until then the board is one region sealed by red and blue gates, which stays dry.
- A black stick on D4–E4 closes the wall: every region is claimed and the game ends, Alice winning 55 to 41. The dry ground gives way, and each region floods in its gates' colour, red and blue.
- Any other black stick leaves the game going.

## Partners

Four players, partners facing each other: Alice (red) with Carol (yellow), Bob (blue) with Dave (green). Black walls divide the board into four regions, one for each colour; every region is decided but the far right one, which waits for Carol's last stick.

- Carol places it on F9–E9: red and yellow win together, each card showing the side's total.
- Placed elsewhere (a black stick), nothing yet ends.

## Shared region

Three players, Alice (red) to move, every edge line filled. Walls along row E and out from E5 to the far right and near left corners make four regions: red's, blue's and yellow's, and the near right one, sealed by blue and yellow gates, which stays dry and scores for no one.

- Black sticks from A5 to E5 split the shared region into a blue region and a yellow one, and the game ends.

## No move left

Three players, Bob (blue) to move. Carol (yellow) has placed all her coloured sticks, Alice and Bob two each still to place, and only one inner line still takes a black stick.

- Bob places a black stick there: Carol, next to move, has no stick she can place, and the game ends.
