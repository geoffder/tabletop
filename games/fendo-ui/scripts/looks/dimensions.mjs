// The wooden edition's measures, in squares (a square's pitch, groove to groove, is 1), from the
// photographs of Gerhards' beech board: raised square tiles parted by grooves, a plain frame round
// them, black sticks lying in the grooves, turned pawns. The board's plan runs x along the rows
// and y up the columns from the corner of the outer grooves; heights z run up from the tiles' tops.
// src/lib/board/dimensions.ts holds the same numbers for the board view (view.spec.ts checks).
export const DIMENSIONS = {
    // The view from the near side of the table: a square's depth shows at this share of its width.
    tilt: 0.75,
    // A groove, wall to wall, its floor's depth, and the chamfer round each tile's top.
    groove: 0.16,
    grooveDepth: 0.1,
    chamfer: 0.03,
    // The frame beyond the outer grooves, how far its outer edge is rounded, and how thick the
    // board stands above the table.
    frame: 0.42,
    frameRound: 0.06,
    depth: 0.28,
    // A stick: as long as a tile's side and a little more, square in section, standing on the
    // groove's floor and proud of the tiles.
    stick: { length: 0.9, width: 0.11, height: 0.15, round: 0.018 },
    // A pawn: its foot's radius and its whole height.
    pawn: { foot: 0.26, height: 0.92 }
}

// How far the board reaches beyond its outer grooves' centre lines.
export const RIM = DIMENSIONS.groove / 2 + DIMENSIONS.frame
