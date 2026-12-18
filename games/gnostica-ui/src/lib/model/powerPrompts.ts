import { PowerKind } from '@tabletop/gnostica'

// What the action panel asks at each stage of a power. The coin before it shows only which power
// it is, so each prompt says what the power does.
export interface PowerPrompts {
    // Which of your pyramids acts, when more than one can.
    minion: string
    // What it acts on: what the power does, in short.
    target: string
    // The same, when a card in the hand or discards may be tapped instead, which the panel adds:
    // whatever that card does goes unsaid here.
    targetOrCard?: string
    // The space a moved or sent pyramid ends on.
    where: string
    // Several ways to act on the target, offered as buttons; a single one goes unprompted.
    how: string
}

const GENERIC: PowerPrompts = {
    minion: 'which minion?',
    target: 'choose a target',
    where: 'choose where it goes',
    how: 'choose what to do'
}

export const POWER_PROMPTS: Record<PowerKind, PowerPrompts> = {
    [PowerKind.Cup]: {
        minion: 'create with which minion?',
        target: 'add a pyramid, or lay a card on a wasteland',
        targetOrCard: 'add a pyramid',
        where: GENERIC.where,
        how: 'create what?'
    },
    [PowerKind.Rod]: {
        minion: 'move with which minion?',
        target: 'move your minion, or push what it targets',
        where: 'move it where?',
        how: 'move how far?'
    },
    [PowerKind.Disc]: {
        minion: 'grow with which minion?',
        target: 'grow a pyramid or territory',
        where: GENERIC.where,
        how: 'grow how?'
    },
    [PowerKind.Sword]: {
        minion: 'attack with which minion?',
        target: 'shrink a pyramid or territory',
        where: GENERIC.where,
        how: 'attack how?'
    },
    [PowerKind.Any]: {
        ...GENERIC,
        minion: 'use any suit with which minion?',
        target: 'use a cup, rod, disc or sword on a target',
        how: 'use which power?'
    },
    [PowerKind.OrientMinion]: { ...GENERIC, minion: 'turn which minion?', target: 'turn a minion' },
    [PowerKind.OrientTarget]: {
        ...GENERIC,
        minion: 'turn a target with which minion?',
        target: 'turn a pyramid your minion targets'
    },
    [PowerKind.Replace]: {
        ...GENERIC,
        minion: 'replace a target with which minion?',
        target: 'replace a pyramid with one of yours'
    },
    [PowerKind.Relocate]: {
        ...GENERIC,
        minion: 'send anywhere with which minion?',
        target: 'send a pyramid or territory anywhere',
        where: 'send it where?'
    },
    [PowerKind.Trade]: {
        ...GENERIC,
        minion: 'trade hands with which minion?',
        target: "trade hands with a pyramid's owner"
    },
    [PowerKind.Recall]: GENERIC,
    [PowerKind.Refresh]: GENERIC,
    [PowerKind.Reveal]: GENERIC,
    [PowerKind.Copy]: { ...GENERIC, target: "copy another major's powers" }
}
