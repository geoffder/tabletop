// The wooden edition's measures, in squares (a square's pitch, groove to groove, is 1), from the
// photographs of Gerhards' beech board: raised square tiles parted by grooves, a plain frame round
// them, black sticks lying in the grooves, turned pawns. The board's plan runs x along the rows
// and y up the columns from the corner of the outer grooves; heights z run up from the tiles' tops.
// src/lib/board/dimensions.ts holds the same numbers for the board view (view.spec.ts checks).
export const DIMENSIONS = {
    // The view from the near side of the table: a square's depth shows at this share of its width.
    tilt: 0.75,
    // A groove, wall to wall, its floor's depth, and the radius each tile's top edge is rounded to.
    groove: 0.16,
    grooveDepth: 0.1,
    tileRound: 0.045,
    // The frame beyond the outer grooves, how far its outer edge is rounded, and how thick the
    // board stands above the table.
    frame: 0.42,
    frameRound: 0.06,
    depth: 0.28,
    // A stick: a dowel a little longer than a tile's side, resting on the rounded edges of the
    // tiles either side of its groove with its axis this high, its ends' edges rounded.
    stick: { length: 0.92, radius: 0.09, axis: 0.008, round: 0.02 },
    // A pawn: its foot's radius and its whole height.
    pawn: { foot: 0.29, height: 0.87 }
}

// How far the board reaches beyond its outer grooves' centre lines.
export const RIM = DIMENSIONS.groove / 2 + DIMENSIONS.frame
