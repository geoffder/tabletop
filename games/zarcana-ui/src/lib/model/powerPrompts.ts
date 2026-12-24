import { GENERIC_PROMPTS, type PowerPrompts, SHARED_PROMPTS } from '@tabletop/card-territory-ui'
import { Power } from '@tabletop/zarcana'

// What the action panel asks at each stage of Zarcana's powers, in Gnostica's words for the same
// deeds (SHARED_PROMPTS), and in its voice for Zarcana's own.

// Cups: a pyramid grown, or one added beside it (Strength twice, the Empress without limits);
// no verb to name a territory with, as a territory is added to, not grown.
const { verb: _grow, ...GROW } = SHARED_PROMPTS.grow
const GROW_OR_CLONE: PowerPrompts = {
    ...GROW,
    minion: 'grow or clone with which minion?',
    target: 'grow a pyramid, or add one to a territory',
    pyramid: 'grow a pyramid',
    territory: 'add a pyramid to a territory',
    how: 'grow or add one?'
}

// Rods: the minion moving itself (the Chariot twice, the Hermit and the Gateway anywhere).
const MOVE: PowerPrompts = {
    ...SHARED_PROMPTS.move,
    target: 'move a minion',
    minionFirst: { target: SHARED_PROMPTS.move.where },
    how: 'choose what to do'
}

// Discs: a card laid where a minion targets.
const BUILD: PowerPrompts = {
    ...GENERIC_PROMPTS,
    minion: 'lay a card with which minion?',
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
const DRAW: PowerPrompts = { ...GENERIC_PROMPTS, minion: 'draw with which minion?', target: '' }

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
        target: 'shrink a pyramid, and demand cards',
        pyramid: 'shrink a pyramid, and demand cards',
        how: 'demand how many cards?'
    },
    [Power.Hierophant]: SHARED_PROMPTS.replace,
    [Power.Lovers]: {
        ...GENERIC_PROMPTS,
        minion: 'place with which minion?',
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
        minion: 'trade hands with which minion?',
        target: 'trade hands with another player'
    },
    [Power.HangedMan]: {
        ...GENERIC_PROMPTS,
        minion: 'destroy a space with which minion?',
        target: 'destroy the space a minion stands on',
        minionFirst: { target: 'destroy the space your minion stands on' }
    },
    [Power.Death]: ATTACK,
    [Power.Temperance]: {
        ...BUILD,
        target: 'lay a card anywhere a minion targets',
        minionFirst: { target: 'lay a card anywhere your minion targets' }
    },
    [Power.Devil]: {
        ...GENERIC_PROMPTS,
        minion: 'turn pyramids with which minion?',
        target: 'turn a pyramid by a minion',
        minionFirst: { target: 'turn a pyramid by your minion' }
    },
    [Power.Tower]: {
        ...ATTACK,
        target: 'shrink a pyramid, or destroy a territory',
        territory: 'destroy a territory'
    },
    [Power.Star]: DRAW,
    [Power.Moon]: {
        ...GENERIC_PROMPTS,
        minion: 'send a territory with which minion?',
        target: 'send the territory a minion targets, its pyramids with it',
        minionFirst: { target: 'send it where?' },
        where: 'send it where?'
    },
    [Power.Sun]: {
        ...BUILD,
        target: 'lay a card from your hand where a minion targets',
        minionFirst: { target: 'lay a card from your hand where your minion targets' }
    },
    [Power.Judgement]: SHARED_PROMPTS.recall,
    [Power.World]: SHARED_PROMPTS.copy,
    [Power.Gateway]: {
        ...MOVE,
        minion: 'send with which minion?',
        target: 'send a minion to any territory',
        minionFirst: { target: 'send it where?' },
        where: 'send it where?'
    },
    [Power.Doppelganger]: SHARED_PROMPTS.copy
}
