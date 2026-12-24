import { GENERIC_PROMPTS, type PowerPrompts, SHARED_PROMPTS } from '@tabletop/card-territory-ui'
import { Power } from '@tabletop/zarcana'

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
const MOVE: PowerPrompts = {
    ...SHARED_PROMPTS.move,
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
        target: 'shrink a pyramid and demand cards',
        pyramid: 'shrink a pyramid and demand cards',
        how: 'demand how many cards?'
    },
    [Power.Hierophant]: SHARED_PROMPTS.replace,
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
        target: 'turn any pyramids by a minion',
        minionFirst: { target: 'turn any pyramids by your minion' }
    },
    [Power.Tower]: {
        ...ATTACK,
        target: 'shrink a pyramid, or destroy a territory',
        territory: 'destroy a territory'
    },
    [Power.Star]: DRAW,
    [Power.Moon]: {
        ...GENERIC_PROMPTS,
        target: 'send a territory a minion targets',
        minionFirst: { target: 'send it where?' },
        where: 'send it where?'
    },
    [Power.Sun]: {
        ...BUILD,
        target: 'lay a card from your hand'
    },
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
