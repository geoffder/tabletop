# Fendo scenarios

The dev harness lists these under **Scenarios**. Alice plays White and Bob Orange; loading one again starts it over. Regenerate them with `node scripts/build-scenarios.mjs` after building `@tabletop/fendo`.

- **Midgame.** Fifty-four seeded random turns from the start: a busy board of fences, closed areas of both colours and pawns in play, for judging how sticks and pawns stand among each other. Alice to move.
- **Closing off.** Alice's pawn on B2 stands in a corner walled off but for the groove B2|C2. Choose it: B2|C2 is the only groove offered beside it, as A2|B2 or B1|B2 would close off an empty part of the corner. Fence B2|C2: the four squares A1–B2 close for White, tinted, and Alice's card counts 4.
- **No fence no stop.** D4 joins the A–C columns, the E–G columns and the empty D file above and below it. Choose Alice's pawn on A4: it reaches along row 4 to C4 but D4 is not offered, since no fence beside D4 would be legal there.
- **Last fence.** White on D4, Orange on G7 and F2; the board is parted along the D/E line but for D4|E4. Alice fences D4|E4: the A–D half (28 squares) closes for White and Orange plays on. Bob moves F2–F4 and fences F4|F5, closing the last open area: the game ends, White 28 to Orange 21. A fence elsewhere plays on.
- **Majority.** On 9×9: Alice's pawn on E5, the E/F line fenced but for E5|F5. Fencing E5|F5 gives White the A–E half, 45 of 81 squares, and White wins at once although Orange still has pawns in play. Any other fence plays on.
- **Passing.** Orange's pawns in play are closed in round A7 and G7 and Orange has five pawns, so Bob can neither build nor place. After each of Alice's turns the banner says Bob must pass, and Alice moves again.
