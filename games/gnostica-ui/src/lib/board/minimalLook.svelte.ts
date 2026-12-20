import { MINIMAL_STYLE, type MinimalStyle } from './emblems.js'

// How the minimal faces are drawn in play: the settled style, which the dev harness's view menu
// may change to try the looks still being chosen between.
export const minimalLook: MinimalStyle = $state({ ...MINIMAL_STYLE })
