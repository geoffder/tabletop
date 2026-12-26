import { PowerKind, type PowerUse, UseKind } from '@tabletop/gnostica'
import {
    anySuitPrompt,
    GENERIC_PROMPTS as GENERIC,
    type PowerPrompts,
    SHARED_PROMPTS,
    withMinionFirst
} from '@tabletop/card-territory-ui'
import { suitOf } from './useChoices.js'

// What the action panel asks at each stage of Gnostica's powers: the shared words for deeds
// other titles share (SHARED_PROMPTS), and Gnostica's own in the same voice.
export const POWER_PROMPTS: Record<PowerKind, PowerPrompts> = {
    [PowerKind.Cup]: {
        minion: GENERIC.minion,
        target: 'add a pyramid, or lay a card on a wasteland',
        targetOrCard: 'add a pyramid',
        where: GENERIC.where,
        how: 'create what?'
    },
    [PowerKind.Rod]: SHARED_PROMPTS.move,
    [PowerKind.Disc]: SHARED_PROMPTS.grow,
    [PowerKind.Sword]: SHARED_PROMPTS.attack,
    [PowerKind.Any]: SHARED_PROMPTS.any,
    [PowerKind.OrientMinion]: { ...GENERIC, target: 'turn a minion' },
    // The Devil, Hierophant, Hermit, Justice and the Hanged Man: a minion only lends its reach,
    // so with every minion's targets offered at once they say what reaches them.
    [PowerKind.OrientTarget]: {
        ...GENERIC,
        target: 'turn a minion, or a pyramid a minion targets',
        reach: { self: 'turn', others: 'turn' }
    },
    [PowerKind.Replace]: SHARED_PROMPTS.replace,
    [PowerKind.Relocate]: {
        ...GENERIC,
        target: 'send a minion, or a pyramid or territory a minion targets',
        reach: { self: 'send', others: 'send' },
        where: 'send it where?'
    },
    [PowerKind.Trade]: {
        ...GENERIC,
        target: 'trade hands with the owner of a pyramid a minion targets',
        minionFirst: { target: 'trade hands with the owner of a pyramid your minion targets' }
    },
    [PowerKind.Recall]: SHARED_PROMPTS.recall,
    [PowerKind.Refresh]: GENERIC,
    [PowerKind.Reveal]: GENERIC,
    [PowerKind.Copy]: SHARED_PROMPTS.copy
}

const SUIT_NAMES: readonly (readonly [PowerKind, string])[] = [
    [PowerKind.Cup, 'cup'],
    [PowerKind.Rod, 'rod'],
    [PowerKind.Disc, 'disc'],
    [PowerKind.Sword, 'sword']
]

// The prompts for a power, for its targets offered at once or after the minion is chosen, asking
// only for what `uses` offers.
export function promptsFor(
    kind: PowerKind,
    minionFirst: boolean,
    uses: readonly PowerUse[]
): PowerPrompts {
    const prompts = withMinionFirst(POWER_PROMPTS[kind], minionFirst)
    if (kind === PowerKind.Any) {
        const suits = new Set(uses.map(suitOf))
        const named = SUIT_NAMES.filter(([suit]) => suits.has(suit)).map(([, name]) => name)
        return { ...prompts, target: anySuitPrompt(named) }
    }
    const lays = uses.some((use) => use.kind === UseKind.CreateTerritory)
    return kind === PowerKind.Cup && !lays ? { ...prompts, target: 'add a pyramid' } : prompts
}

// What is asked where a target tapped offers several uses: which it is to be, where a sword could
// strike the pyramid or the territory under it.
export function howPrompt(asks: PowerPrompts, uses: readonly PowerUse[]): string {
    const struck = new Set(uses.map((use) => use.kind))
    return struck.has(UseKind.AttackPyramid) && struck.has(UseKind.AttackTerritory)
        ? GENERIC.how
        : asks.how
}
