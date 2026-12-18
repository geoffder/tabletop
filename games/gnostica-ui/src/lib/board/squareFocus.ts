// Where each card's square tile is cut from its art (board drawn with square tiles): the tile's
// centre, as a fraction of the art's height from its top, by card id. Chosen by eye to keep
// each card's figure and its head in the square: a lower number shows more of the top.
export const SQUARE_FOCUS: readonly number[] = [
    // Major arcana, 0 to XXI
    0.42, 0.4, 0.42, 0.4, 0.42, 0.42, 0.38, 0.44, 0.42, 0.34, 0.44, 0.42, 0.52, 0.31, 0.4, 0.38,
    0.38, 0.42, 0.42, 0.4, 0.34, 0.46,
    // Cups, ace to king
    0.4, 0.44, 0.42, 0.5, 0.46, 0.46, 0.4, 0.46, 0.44, 0.5, 0.4, 0.34, 0.4, 0.4,
    // Discs, ace to king
    0.38, 0.4, 0.42, 0.52, 0.52, 0.46, 0.46, 0.66, 0.44, 0.5, 0.42, 0.4, 0.44, 0.4,
    // Swords, ace to king
    0.34, 0.48, 0.4, 0.44, 0.44, 0.46, 0.44, 0.46, 0.48, 0.5, 0.42, 0.38, 0.42, 0.37,
    // Rods, ace to king
    0.4, 0.44, 0.46, 0.46, 0.5, 0.44, 0.46, 0.44, 0.5, 0.5, 0.38, 0.36, 0.4, 0.38
]
