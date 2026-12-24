import { DefaultColorizer } from '@tabletop/frontend-components'

export class AlienCityGameColorizer extends DefaultColorizer {
    // The players are the white and black caps, whatever colour they prefer.
    override allowPreferredPlayerColors(): boolean {
        return false
    }
}
