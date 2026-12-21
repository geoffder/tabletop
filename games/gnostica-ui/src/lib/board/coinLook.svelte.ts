// How the coins on the cards are drawn, as the table sets it from the player's view menu: their
// size, a share of their settled size (COIN_SIZE_RANGE), and their thickness, the edge that shows
// below each as a share of its radius: the settled edge, or none for flat coins. `placedSize` is
// the size the pyramids keep clear of: it follows `size` once the menu's slider is let go, as
// placing every pyramid again is too slow to keep up with the slider while it is dragged.
export const COIN_THICKNESS = 0.28
export const coinLook = $state({ size: 1, placedSize: 1, thickness: COIN_THICKNESS })
