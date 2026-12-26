import {
    anySuitPrompt,
    GENERIC_PROMPTS,
    type PowerPrompts,
    SHARED_PROMPTS,
    withMinionFirst
} from '@tabletop/card-territory-ui'
import {
    Power,
    type PowerUse,
    SUIT_POWERS,
    type SuitPower,
    UseKind,
    usedPower
} from '@tabletop/zarcana'

// What the action panel asks at each stage of Zarcana's powers, in Gnostica's words for the same
// deeds (SHARED_PROMPTS), and in its voice for Zarcana's own.

// Cups: a pyramid grown, or one added beside it (Strength twice, the Empress without limits);
// no verb to name a territory with, as a territory is added to, not grown.
const { verb: _grow, ...GROW } = SHARED_PROMPTS.grow
const GROW_OR_CLONE: PowerPrompts = {
    ...GROW,
    target: 'grow a pyramid, or add one',
    pyramid: 'grow a pyramid',
    territory: 'add a pyramid',
    // The buttons say it: [Grow to medium] Add a [Small] [Medium].
    how: ''
}

// Rods: the minion moving itself (the Chariot twice, the Hermit and the Gateway anywhere).
const { reach: _push, ...SHARED_MOVE } = SHARED_PROMPTS.move
const MOVE: PowerPrompts = {
    ...SHARED_MOVE,
    target: 'move a minion',
    minionFirst: { target: SHARED_PROMPTS.move.where },
    // Only where more than one minion could end on the space chosen.
    how: GENERIC_PROMPTS.minion
}

// Discs: a card laid where a minion targets.
const BUILD: PowerPrompts = {
    ...GENERIC_PROMPTS,
    target: 'lay a card where a minion targets',
    minionFirst: { target: 'lay a card where your minion targets' },
    how: 'lay which card?'
}

// Swords: a pyramid shrunk or destroyed, or an empty territory destroyed.
const ATTACK: PowerPrompts = {
    ...SHARED_PROMPTS.attack,
    target: 'shrink a pyramid, or destroy an empty territory',
    territory: 'destroy an empty territory'
}

// Nothing to aim at: the Draw button says it all.
const DRAW: PowerPrompts = { ...GENERIC_PROMPTS, target: '' }

export const POWER_PROMPTS: Record<Power, PowerPrompts> = {
    [Power.Cup]: GROW_OR_CLONE,
    [Power.Rod]: MOVE,
    [Power.Disc]: BUILD,
    [Power.Sword]: ATTACK,
    [Power.Wild]: SHARED_PROMPTS.any,
    [Power.Fool]: GENERIC_PROMPTS,
    [Power.HighPriestess]: DRAW,
    [Power.Empress]: GROW_OR_CLONE,
    [Power.Emperor]: {
        ...ATTACK,
        pyramid: 'shrink a pyramid and demand cards',
        how: 'demand how many cards?'
    },
    [Power.Hierophant]: { ...SHARED_PROMPTS.replace, how: 'replace it with which size?' },
    [Power.Lovers]: {
        ...GENERIC_PROMPTS,
        target: 'add a pyramid in the wasteland',
        how: 'add which pyramid?'
    },
    [Power.Chariot]: MOVE,
    [Power.Strength]: GROW_OR_CLONE,
    [Power.Hermit]: MOVE,
    [Power.WheelOfFortune]: {
        ...BUILD,
        target: 'lay a card face down where a minion targets',
        minionFirst: { target: 'lay a card face down where your minion targets' }
    },
    [Power.Justice]: {
        ...GENERIC_PROMPTS,
        target: 'trade hands with another player'
    },
    [Power.HangedMan]: {
        ...GENERIC_PROMPTS,
        target: 'destroy the territory a minion stands on',
        minionFirst: { target: 'destroy the territory your minion stands on' }
    },
    [Power.Death]: ATTACK,
    [Power.Temperance]: {
        ...BUILD,
        target: 'lay a card anywhere a minion targets',
        minionFirst: { target: 'lay a card anywhere your minion targets' }
    },
    [Power.Devil]: {
        ...GENERIC_PROMPTS,
        target: 'turn any pyramids near a minion',
        minionFirst: { target: 'turn any pyramids near your minion' }
    },
    [Power.Tower]: {
        ...ATTACK,
        target: 'shrink a pyramid, or destroy a territory',
        territory: 'destroy a territory'
    },
    [Power.Star]: DRAW,
    // The territory under a minion, not one it targets; then where.
    [Power.Moon]: {
        ...GENERIC_PROMPTS,
        target: 'send the territory a minion stands on',
        where: 'send it where?'
    },
    [Power.Sun]: BUILD,
    [Power.Judgement]: SHARED_PROMPTS.recall,
    [Power.World]: SHARED_PROMPTS.copy,
    [Power.Gateway]: {
        ...MOVE,
        target: 'send a minion to any territory',
        minionFirst: { target: 'send it where?' },
        where: 'send it where?'
    },
    [Power.Doppelganger]: SHARED_PROMPTS.copy
}

// The prompts for a power, for its targets offered at once or after the minion is chosen: a wild
// power's naming only the suits it could be used as now.
export function promptsFor(
    power: Power,
    minionFirst: boolean,
    uses: readonly PowerUse[]
): PowerPrompts {
    const prompts = withMinionFirst(POWER_PROMPTS[power], minionFirst)
    return power === Power.Wild ? { ...prompts, target: anySuitPrompt(suitsOf(uses)) } : prompts
}

const SUIT_NAMES: Record<SuitPower, string> = {
    [Power.Cup]: 'cup',
    [Power.Rod]: 'rod',
    [Power.Disc]: 'disc',
    [Power.Sword]: 'sword'
}

function suitsOf(uses: readonly PowerUse[]): string[] {
    const suits = new Set(uses.map((use) => usedPower(Power.Wild, use.kind)))
    return SUIT_POWERS.filter((suit) => suits.has(suit)).map((suit) => SUIT_NAMES[suit])
}

// What is asked where a target tapped offers several uses: how far an attack shrinks a pyramid,
// or, where it would strike a territory instead, which it is to be.
export function howPrompt(asks: PowerPrompts, uses: readonly PowerUse[]): string {
    if (uses.every((use) => use.kind === UseKind.Attack)) return SHARED_PROMPTS.attack.how
    if (uses.some((use) => use.kind === UseKind.AttackCard)) return GENERIC_PROMPTS.how
    return asks.how
}
