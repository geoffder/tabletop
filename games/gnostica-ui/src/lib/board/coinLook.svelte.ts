// How the coins on the cards are drawn. Their thickness is the edge that shows below each, a share
// of its radius: the settled edge, or none where the player picks flat coins (the view menu), as
// the table sets it. Their size, a share of their settled size, is a trial in the dev harness's
// coin menu.
export const COIN_THICKNESS = 0.28
export const COIN_SIZES = [1, 1.15, 1.3, 1.45] as const
export const coinLook = $state({ size: 1, thickness: COIN_THICKNESS })
