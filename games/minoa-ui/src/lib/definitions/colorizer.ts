import { DefaultColorizer } from '@tabletop/frontend-components'

// Player colours are their sticks' own colours, so a player's preferred colour never replaces them.
export class MinoaGameColorizer extends DefaultColorizer {
    override allowPreferredPlayerColors(): boolean {
        return false
    }
}
