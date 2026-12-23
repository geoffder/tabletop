import { type HydratedGnosticaGameState, pieceFaction, type Pyramid } from '@tabletop/gnostica'
import {
    asPyramidColor,
    type PlacedPiece as LibraryPlacedPiece,
    type PyramidColor
} from '@tabletop/card-territory-ui'

export {
    asPyramidColor,
    dodgeZones,
    cardBox,
    footprintOf,
    LayoutMemory,
    poseOfFacing,
    type Remembered,
    screenCentre,
    spaceKey
} from '@tabletop/card-territory-ui'

export type PlacedPiece = LibraryPlacedPiece<Pyramid>

export function pyramidColor(state: HydratedGnosticaGameState, pieceId: number): PyramidColor {
    return asPyramidColor(state.faction(pieceFaction(pieceId)).color)
}
