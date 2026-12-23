import { PowerKind } from '@tabletop/gnostica'
import {
    GENERIC_PROMPTS as GENERIC,
    type PowerPrompts,
    SHARED_PROMPTS,
    withMinionFirst
} from '@tabletop/card-territory-ui'

// What the action panel asks at each stage of Gnostica's powers: the shared words for deeds
// other titles share (SHARED_PROMPTS), and Gnostica's own in the same voice.
export const POWER_PROMPTS: Record<PowerKind, PowerPrompts> = {
    [PowerKind.Cup]: {
        minion: 'create with which minion?',
        target: 'add a pyramid, or lay a card on a wasteland',
        targetOrCard: 'add a pyramid',
        where: GENERIC.where,
        how: 'create what?'
    },
    [PowerKind.Rod]: SHARED_PROMPTS.move,
    [PowerKind.Disc]: SHARED_PROMPTS.grow,
    [PowerKind.Sword]: SHARED_PROMPTS.attack,
    [PowerKind.Any]: SHARED_PROMPTS.any,
    [PowerKind.OrientMinion]: { ...GENERIC, minion: 'turn which minion?', target: 'turn a minion' },
    // The Devil, Hierophant, Hermit, Justice and the Hanged Man: a minion only lends its reach,
    // so with every minion's targets offered at once they say what reaches them.
    [PowerKind.OrientTarget]: {
        ...GENERIC,
        minion: 'turn a target with which minion?',
        target: 'turn a minion, or a pyramid a minion targets',
        minionFirst: { target: 'turn your minion, or a pyramid it targets' }
    },
    [PowerKind.Replace]: SHARED_PROMPTS.replace,
    [PowerKind.Relocate]: {
        ...GENERIC,
        minion: 'send anywhere with which minion?',
        target: 'send a minion, or a pyramid or territory a minion targets',
        pyramid: 'send a minion, or a pyramid a minion targets',
        territory: 'send a territory a minion targets',
        minionFirst: {
            target: 'send your minion, or a pyramid or territory it targets',
            pyramid: 'send your minion, or a pyramid it targets',
            territory: 'send the territory your minion targets'
        },
        where: 'send it where?'
    },
    [PowerKind.Trade]: {
        ...GENERIC,
        minion: 'trade hands with which minion?',
        target: 'trade hands with the owner of a pyramid a minion targets',
        minionFirst: { target: 'trade hands with the owner of a pyramid your minion targets' }
    },
    [PowerKind.Recall]: SHARED_PROMPTS.recall,
    [PowerKind.Refresh]: GENERIC,
    [PowerKind.Reveal]: GENERIC,
    [PowerKind.Copy]: SHARED_PROMPTS.copy
}

// The prompts for a power, for its targets offered at once or after the minion is chosen.
export function promptsFor(kind: PowerKind, minionFirst: boolean): PowerPrompts {
    return withMinionFirst(POWER_PROMPTS[kind], minionFirst)
}
