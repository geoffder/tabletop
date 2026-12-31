import backEmblem from '$lib/images/back-emblem.webp'
import { cardPowers, isMajor, PowerKind, type PowerStep, rankOf } from '@tabletop/gnostica'
import {
    addLooks,
    type BackDesign,
    type CoinFace,
    faceTint,
    setCardRules
} from '@tabletop/card-territory-ui'
import { BLACK_LOOKS } from '@tabletop/card-territory-ui/black'
import { LYING_LOOKS } from '@tabletop/card-territory-ui/lying'
import { TAROT_ART } from '@tabletop/card-territory-ui/tarot'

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
// limit of three), the Wheel of Fortune's cup with a question (from the deck), and the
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

// The cards' minimal backs, in the colours of Gnostica's badge: its gold and the darker gold of its
// blades slashed across the card, the ring in the two the other way round, inked round the ring
// and, more heavily, the card.
const SLASHED_GOLD_BACK: BackDesign = {
    fill: ['#f8c808', '#f8a000'],
    ring: { colors: ['#f8a000', '#f8c808'], inner: 0.73 },
    ringLine: true,
    edgeLine: 5
}

// Tells the shared drawing about Gnostica's cards: the tarot's art, and the coins they show; and
// gives it the pictures of its pyramids lying down.
export function useGnosticaCards() {
    addLooks(BLACK_LOOKS)
    addLooks(LYING_LOOKS)
    setCardRules({
        ...TAROT_ART,
        coinFaces: gnosticaCoinFaces,
        backEmblem,
        backDesign: SLASHED_GOLD_BACK
    })
}
