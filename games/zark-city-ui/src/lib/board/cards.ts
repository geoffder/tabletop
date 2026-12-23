import { type DodgeCircle, setCardRules, type PileGroup } from '@tabletop/card-territory-ui'
import { cardName, suitName, suitOf, ZARK_SUITS } from '@tabletop/zark-city'
import ZarkFace from '$lib/components/ZarkFace.svelte'

// A pile's cards by suit, each ace to king; card ids run in that order within a suit.
function zarkPileGroups(cardIds: readonly number[]): PileGroup[] {
    const sorted = [...cardIds].sort((a, b) => a - b)
    return ZARK_SUITS.map((suit) => ({
        key: suit,
        label: suitName(suit),
        cards: sorted.filter((cardId) => suitOf(cardId) === suit)
    })).filter((group) => group.cards.length > 0)
}

// What a lone pyramid stands aside from on a minimal face (ZarkFace): the suit in its middle.
// The full faces' pips and figures fill the card, so it stands in the middle of them.
const MINIMAL_DODGE: readonly DodgeCircle[] = [[50, 50, 21, 3]]

// Tells the shared card drawing about the Zark City deck: its own faces, drawn in place of the
// tarot's; its names; no powers' coins, nor a name along the foot for the pyramids to keep
// clear of; on the minimal faces, the suit for them to dodge; its piles by suit; and, laid
// tall rather than square, a playing card's length.
export function useZarkCityCards() {
    setCardRules({
        face: ZarkFace,
        cardName,
        coinFaces: () => [],
        artUrl: () => undefined,
        dodge: (_cardId, plain) => (plain ? MINIMAL_DODGE : []),
        named: () => false,
        pileGroups: zarkPileGroups,
        tallLong: 196
    })
}
