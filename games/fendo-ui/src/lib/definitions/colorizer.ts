import { DefaultColorizer } from '@tabletop/frontend-components'

export class FendoGameColorizer extends DefaultColorizer {
    // The players are the white and orange pawns, whatever colour they prefer.
    override allowPreferredPlayerColors(): boolean {
        return false
    }
}
