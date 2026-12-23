import {
    type Board,
    type HydratedGnosticaGameState,
    isMajor,
    pieceFaction,
    pieceSize,
    type Pyramid
} from '@tabletop/gnostica'
import {
    asPyramidColor,
    type BoardView,
    type CardLayout,
    type DodgeCircle,
    faceZone,
    type Footprint,
    nameZone,
    type PlacedPiece as LibraryPlacedPiece,
    placeOnBoard as placeOnLibraryBoard,
    type PyramidColor,
    type Remembered
} from '@tabletop/card-territory-ui'
import { coinEdge, coinSlots, coinZone } from '@tabletop/card-territory-ui'
import { coinLook } from '@tabletop/card-territory-ui'
import { faceDodgeBoxes } from '@tabletop/card-territory-ui'

export {
    asPyramidColor,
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

// Every pyramid where the board draws it, far ones first.
export function placePieces(
    state: HydratedGnosticaGameState,
    layout: CardLayout,
    view: BoardView,
    remembered?: Remembered
): PlacedPiece[] {
    return placeOnBoard(
        state.board,
        (pieceId) => pyramidColor(state, pieceId),
        layout,
        view,
        remembered
    )
}

// The same for any board, such as one from before a turn, with the colours given. Pyramids keep
// clear of a card's coins and, where they can, its name; a lone one stands aside from what
// tells its face.
export function placeOnBoard(
    board: Board,
    colorOf: (pieceId: number) => PyramidColor,
    layout: CardLayout,
    view: BoardView,
    remembered?: Remembered
): PlacedPiece[] {
    return placeOnLibraryBoard(
        board.pyramids,
        {
            colorOf,
            sizeOf: pieceSize,
            keepOffOn: (space, card) => {
                const territory = board.territories.find(
                    (candidate) => candidate.x === space.x && candidate.y === space.y
                )
                if (!territory) return undefined
                return {
                    clear: coinZone(
                        card,
                        coinSlots(territory.cardId).length,
                        coinEdge(view.tilt, coinLook.placedSize)
                    ),
                    // A minimal face names only the majors.
                    ...(!layout.plain || isMajor(territory.cardId)
                        ? { spare: nameZone(card) }
                        : {}),
                    ...(layout.dodge
                        ? {
                              dodge: dodgeZones(card, territory.cardId, layout.plain ?? false),
                              reach: layout.dodge
                          }
                        : {})
                }
            }
        },
        layout,
        view,
        remembered
    )
}

// What a lone pyramid stands aside from on a card's face (board/dodge.ts), where it lies on the
// card, each with its weight.
export function dodgeZones(
    card: Footprint,
    cardId: number,
    plain: boolean,
    circles?: readonly DodgeCircle[]
) {
    const upright = liesAcrossFootprint(card)
        ? { width: card.deep, height: card.across }
        : { width: card.across, height: card.deep }
    return faceDodgeBoxes(cardId, upright.width, upright.height, plain, circles).map(
        ({ weight, ...box }) => ({ ...faceZone(card, box), weight })
    )
}

function liesAcrossFootprint(card: Footprint): boolean {
    return card.across > card.deep
}
