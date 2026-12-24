import { type Prng, shuffle } from '@tabletop/common'
import type { Tile } from './board.js'
import { CORNERS, TILE_COUNT } from './lots.js'
import { GUILDS } from './pieces.js'

// Five tiles of each guild, shuffled face down and turned up where they lie, each turned as
// chance leaves it.
export function dealTiles(prng: Prng): Tile[] {
    const guilds = Array.from({ length: TILE_COUNT }, (_, index) => GUILDS[index % GUILDS.length])
    shuffle(guilds, prng.random)
    return guilds.map((guild) => ({ guild, icon: CORNERS[prng.randInt(CORNERS.length)] }))
}
