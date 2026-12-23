import { DefaultColorizer } from '@tabletop/frontend-components'

// A colour is the colour of a player's pyramids on the board, so a preferred colour would set a
// name badge apart from its pieces.
export class ZarkCityGameColorizer extends DefaultColorizer {
    override allowPreferredPlayerColors(): boolean {
        return false
    }
}
