import { DefaultColorizer } from '@tabletop/frontend-components'

// A colour is the colour of a seat's pyramids on the board, and in the two-colour game a player
// has two, so a preferred colour would set a name badge apart from its pieces.
export class GnosticaGameColorizer extends DefaultColorizer {
    override allowPreferredPlayerColors(): boolean {
        return false
    }
}
