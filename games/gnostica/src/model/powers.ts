import { assertExists } from '@tabletop/common'
import { Major, majorOf, Suit, suitOf } from './cards.js'

export enum PowerKind {
    Cup = 'cup',
    Rod = 'rod',
    Disc = 'disc',
    Sword = 'sword',
    // The Magician: a cup, rod, disc or sword, chosen as it is used.
    Any = 'any',
    // Orient one of your minions.
    OrientMinion = 'orientMinion',
    // The Devil: orient any pyramid the minion targets.
    OrientTarget = 'orientTarget',
    Replace = 'replace',
    Relocate = 'relocate',
    Trade = 'trade',
    Recall = 'recall',
    Refresh = 'refresh',
    Reveal = 'reveal',
    Copy = 'copy'
}

export type SuitPower = PowerKind.Cup | PowerKind.Rod | PowerKind.Disc | PowerKind.Sword

export const SUIT_POWERS = [PowerKind.Cup, PowerKind.Rod, PowerKind.Disc, PowerKind.Sword] as const

export type PowerStep = {
    kind: PowerKind
    // The Empress's cup and the Emperor's rod ignore the three-pyramid limit.
    unlimited?: boolean
    // The Wheel of Fortune's cup may create a territory from the top of the draw pile.
    fortune?: boolean
    // The Tower's sword and the Star's disc may take the new territory from the discard pile.
    fromDiscard?: boolean
    // The Moon's rod may enter a full space its sword then thins.
    moon?: boolean
}

const SUIT_POWER: Record<Suit, SuitPower> = {
    [Suit.Cups]: PowerKind.Cup,
    [Suit.Discs]: PowerKind.Disc,
    [Suit.Swords]: PowerKind.Sword,
    [Suit.Rods]: PowerKind.Rod
}

export function suitPower(suit: Suit): SuitPower {
    return SUIT_POWER[suit]
}

const cup: PowerStep = { kind: PowerKind.Cup }
const rod: PowerStep = { kind: PowerKind.Rod }
const disc: PowerStep = { kind: PowerKind.Disc }
const sword: PowerStep = { kind: PowerKind.Sword }
const orientMinion: PowerStep = { kind: PowerKind.OrientMinion }

const MAJOR_POWERS: Record<Major, PowerStep[]> = {
    [Major.Fool]: [{ kind: PowerKind.Reveal }, { kind: PowerKind.Reveal }],
    [Major.Magician]: [{ kind: PowerKind.Any }],
    [Major.HighPriestess]: [{ kind: PowerKind.Refresh }, { kind: PowerKind.Refresh }],
    [Major.Empress]: [orientMinion, { kind: PowerKind.Cup, unlimited: true }],
    [Major.Emperor]: [orientMinion, { kind: PowerKind.Rod, unlimited: true }],
    [Major.Hierophant]: [{ kind: PowerKind.Replace }],
    [Major.Lovers]: [rod, cup],
    [Major.Chariot]: [rod, rod],
    [Major.Strength]: [disc, disc],
    [Major.Hermit]: [{ kind: PowerKind.Relocate }],
    [Major.WheelOfFortune]: [{ kind: PowerKind.Cup, fortune: true }],
    [Major.Justice]: [{ kind: PowerKind.Trade }, sword],
    [Major.HangedMan]: [rod, { kind: PowerKind.Trade }],
    [Major.Death]: [sword, sword],
    [Major.Temperance]: [cup, cup],
    [Major.Devil]: [
        { kind: PowerKind.OrientTarget },
        { kind: PowerKind.OrientTarget },
        { kind: PowerKind.OrientTarget }
    ],
    [Major.Tower]: [orientMinion, { kind: PowerKind.Sword, fromDiscard: true }],
    [Major.Star]: [orientMinion, { kind: PowerKind.Disc, fromDiscard: true }],
    [Major.Moon]: [{ kind: PowerKind.Rod, moon: true }, sword],
    [Major.Sun]: [cup, disc],
    [Major.Judgement]: [{ kind: PowerKind.Recall }],
    [Major.World]: [{ kind: PowerKind.Copy }]
}

export function cardPowers(cardId: number): PowerStep[] {
    const suit = suitOf(cardId)
    if (suit !== undefined) return [{ kind: suitPower(suit) }]
    const major = majorOf(cardId)
    assertExists(major, `Card ${cardId} is a major arcana`)
    return MAJOR_POWERS[major]
}

// The cards whose first two powers may act on one target as a single use, skipping the step
// between: the Chariot's rods, Strength's discs, Death's swords and the Sun's cup then disc.
export function hasShortcut(cardId: number): boolean {
    const major = majorOf(cardId)
    return (
        major !== undefined &&
        [Major.Chariot, Major.Strength, Major.Death, Major.Sun].includes(major)
    )
}

export function isSuitPower(kind: PowerKind): kind is SuitPower {
    return SUIT_POWERS.some((power) => power === kind)
}

// Whether a step lets a minion use the given suit power: its own kind, or the Magician's.
export function allowsSuit(step: PowerStep, power: SuitPower): boolean {
    return step.kind === power || step.kind === PowerKind.Any
}
