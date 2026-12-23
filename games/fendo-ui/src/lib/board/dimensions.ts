// The wooden edition's measures in squares, as scripts/looks/dimensions.mjs renders them; see
// there for what each is. dimensions.spec.ts checks the two agree.
export const DIMENSIONS = {
    tilt: 0.75,
    groove: 0.16,
    grooveDepth: 0.1,
    chamfer: 0.03,
    frame: 0.42,
    frameRound: 0.06,
    depth: 0.28,
    stick: { length: 0.9, width: 0.11, height: 0.15, round: 0.018 },
    pawn: { foot: 0.26, height: 0.92 }
}

// How far the board reaches beyond its outer grooves' centre lines.
export const RIM = DIMENSIONS.groove / 2 + DIMENSIONS.frame
