import backEmblem from '$lib/images/back-emblem.webp'
import { cardPowers, isMajor, PowerKind, type PowerStep, rankOf } from '@tabletop/gnostica'
import { type BackDesign, type CoinFace, faceTint, setCardRules } from '@tabletop/card-territory-ui'

const POWER_FACES: Record<PowerKind, CoinFace> = {
    [PowerKind.Cup]: 'cup',
    [PowerKind.Rod]: 'rod',
    [PowerKind.Disc]: 'disc',
    [PowerKind.Sword]: 'sword',
    [PowerKind.Any]: 'any',
    [PowerKind.OrientMinion]: 'orientMinion',
    [PowerKind.OrientTarget]: 'orientTarget',
    [PowerKind.Replace]: 'replace',
    [PowerKind.Relocate]: 'relocate',
    [PowerKind.Trade]: 'trade',
    [PowerKind.Recall]: 'recall',
    [PowerKind.Refresh]: 'refresh',
    [PowerKind.Reveal]: 'reveal',
    [PowerKind.Copy]: 'copy'
}

// The colour a power's drawing is pencilled in: its suit's.
export function powerTint(kind: PowerKind): string | undefined {
    return faceTint(POWER_FACES[kind])
}

// A power as its sticker draws it: the Empress's cup and the Emperor's rod among pyramids (no
// limit of three), the Wheel of Fortune's cup with a question (from the draw pile), and the
// Tower's sword and the Star's disc ringed by arrows (from the discards).
export function coinFace(step: PowerStep): CoinFace {
    if (step.unlimited && step.kind === PowerKind.Cup) return 'cupUnlimited'
    if (step.unlimited && step.kind === PowerKind.Rod) return 'rodUnlimited'
    if (step.fortune) return 'cupFortune'
    if (step.fromDiscard && step.kind === PowerKind.Sword) return 'swordFromDiscard'
    if (step.fromDiscard && step.kind === PowerKind.Disc) return 'discFromDiscard'
    return POWER_FACES[step.kind]
}

// The coins a card shows, as the stickers go: as many as the card's value, three on a major
// arcana, two on royalty and one on the pips, blanks filling out those with fewer powers.
export function gnosticaCoinFaces(cardId: number): (CoinFace | undefined)[] {
    const faces = cardPowers(cardId).map(coinFace)
    if (isMajor(cardId)) return [0, 1, 2].map((index) => faces[index])
    return (rankOf(cardId) ?? 0) > 10 ? [faces[0], undefined] : [faces[0]]
}

// Tells the shared card drawing which coins Gnostica's cards show.
// The light backs in the emblem's golds: its swords' darker gold all over, round the emblem's
// own lighter ring, an ink line round the ring and one as wide round the card.
const BACK_DESIGN: BackDesign = { fill: '#f8a000', ringLine: true, edgeLine: 2.2 }

export function useGnosticaCards() {
    setCardRules({ coinFaces: gnosticaCoinFaces, backEmblem, backDesign: BACK_DESIGN })
}
