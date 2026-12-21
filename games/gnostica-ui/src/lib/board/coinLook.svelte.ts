// Trial, in the dev harness's coin menu: the coins on the cards drawn larger, as a share of their
// settled size, and given an edge, as a coin's thickness, a share of their radius (none at 0).
export const COIN_SIZES = [1, 1.15, 1.3, 1.45] as const
export const COIN_THICKNESSES = [0, 0.1, 0.18, 0.28] as const
export const coinLook = $state({ size: 1, thickness: 0 })
