import { PowerKind } from '@tabletop/gnostica'

// What the action panel asks at each stage of a power. The coin before it shows only which power
// it is, so each prompt says what the power does.
export interface PowerPrompts {
    // Which of your pyramids acts, when more than one can.
    minion: string
    // What it acts on: what the power does, in short.
    target: string
    // The same, when a card in the hand or discards may be tapped instead, which the panel adds
    // with what that card does.
    targetOrCard?: string
    // The same, when only pyramids are marked on the board, or only territories; the verb to
    // name the one territory marked with, and the verb for what is already at its lowest level
    // (a small pyramid, a pip card), which a sword destroys rather than shrinks.
    pyramid?: string
    territory?: string
    verb?: string
    lowest?: string
    // The space a moved or sent pyramid ends on.
    where: string
    // Several ways to act on the target, offered as buttons; a single one goes unprompted.
    how: string
    // The target prompts once the minion is chosen first (Auto-pick minions off), where they
    // differ from those for every minion's targets at once.
    minionFirst?: Partial<Pick<PowerPrompts, 'target' | 'pyramid' | 'territory'>>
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
        target: 'move a minion, or push what a minion targets',
        minionFirst: { target: 'move your minion, or push what it targets' },
        where: 'move it where?',
        how: 'move how far?'
    },
    [PowerKind.Disc]: {
        minion: 'grow with which minion?',
        target: 'grow a pyramid or territory',
        pyramid: 'grow a pyramid',
        territory: 'grow a territory',
        verb: 'grow',
        where: GENERIC.where,
        how: 'grow how?'
    },
    [PowerKind.Sword]: {
        minion: 'attack with which minion?',
        target: 'shrink a pyramid or territory',
        pyramid: 'shrink a pyramid',
        territory: 'shrink a territory',
        verb: 'shrink',
        lowest: 'destroy',
        where: GENERIC.where,
        how: 'shrink how far?'
    },
    [PowerKind.Any]: {
        ...GENERIC,
        minion: 'use any suit with which minion?',
        target: 'use a cup, rod, disc or sword on a target',
        how: 'use which power?'
    },
    [PowerKind.OrientMinion]: { ...GENERIC, minion: 'turn which minion?', target: 'turn a minion' },
    // The Devil, Hierophant, Hermit, Justice and the Hanged Man: a minion only lends its reach,
    // so with every minion's targets offered at once they say what reaches them.
    [PowerKind.OrientTarget]: {
        ...GENERIC,
        minion: 'turn a target with which minion?',
        target: 'turn a minion, or a pyramid a minion targets',
        minionFirst: { target: 'turn your minion, or a pyramid it targets' }
    },
    [PowerKind.Replace]: {
        ...GENERIC,
        minion: 'replace a target with which minion?',
        target: 'replace an enemy pyramid a minion targets',
        minionFirst: { target: 'replace an enemy pyramid your minion targets' }
    },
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
    [PowerKind.Recall]: { ...GENERIC, minion: 'draw from the discards with which minion?' },
    [PowerKind.Refresh]: GENERIC,
    [PowerKind.Reveal]: GENERIC,
    [PowerKind.Copy]: { ...GENERIC, target: "copy another major's powers" }
}

// The prompts for a power, for its targets offered at once or after the minion is chosen.
export function promptsFor(kind: PowerKind, minionFirst: boolean): PowerPrompts {
    const prompts = POWER_PROMPTS[kind]
    return minionFirst && prompts.minionFirst ? { ...prompts, ...prompts.minionFirst } : prompts
}

// What the board marks: pyramids and territories, whether every pyramid marked is at its lowest
// level (small), and the one territory marked, named ("the Ten of Swords"), and whether it is
// (a pip card).
export type Marked = {
    pyramids: boolean
    territories: boolean
    lowestPyramids?: boolean
    named?: string
    lowestTerritory?: boolean
}

// What the board's marks ask: a power's target, said of pyramids or territories alone where only
// those are marked, naming the territory where one is marked, and a sword's blow on what is at
// its lowest level said as destroying it.
export function boardPrompt(asks: PowerPrompts, marked: Marked): string {
    const { pyramids, territories, named } = marked
    const verbOf = (lowest?: boolean) => (lowest && asks.lowest) || asks.verb
    const onPyramid = verbOf(marked.lowestPyramids)
    const onTerritory = verbOf(marked.lowestTerritory)
    if (territories && named && onTerritory) {
        if (!pyramids) return `${onTerritory} ${named}`
        return onPyramid === onTerritory
            ? `${onPyramid} a pyramid or ${named}`
            : `${onPyramid} a pyramid or ${onTerritory} ${named}`
    }
    if (pyramids && !territories) {
        return onPyramid && asks.pyramid ? `${onPyramid} a pyramid` : (asks.pyramid ?? asks.target)
    }
    if (territories && !pyramids) return asks.territory ?? asks.target
    return asks.target
}

// A prompt for the board's targets and a card's use together, the card's verb left out where
// both share it: "shrink a pyramid, or the Queen of Cups into a card from hand".
export function orCard(board: string, card: string): string {
    const [verb, ...rest] = card.split(' ')
    const shared = verb !== undefined && rest.length > 0 && board.startsWith(`${verb} `)
    return `${board}, or ${shared ? rest.join(' ') : card}`
}
