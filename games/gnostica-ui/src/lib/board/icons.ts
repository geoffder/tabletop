import { PowerKind } from '@tabletop/gnostica'

// Each power as line drawings in a 24-unit box, stroked: `fill` paths are filled instead.
export type IconDrawing = { lines: string[]; fill?: string[] }

const STAR =
    'M12 3.6 L14.1 9.6 L20.4 9.7 L15.4 13.6 L17.2 19.6 L12 16 L6.8 19.6 L8.6 13.6 L3.6 9.7 L9.9 9.6 Z'

export const ICONS: Record<PowerKind, IconDrawing> = {
    // A chalice.
    [PowerKind.Cup]: {
        lines: [
            'M6.2 4.2 H17.8 C17.8 8.6 15.4 11.4 12 11.4 C8.6 11.4 6.2 8.6 6.2 4.2 Z',
            'M12 11.4 V17.2',
            'M9.4 17.2 H14.6 L16 19.8 H8 Z',
            'M7 6.6 H17'
        ]
    },
    // A budding staff.
    [PowerKind.Rod]: {
        lines: [
            'M6.4 20 L16.6 4.6',
            'M13.9 8.6 C15.4 8.1 16.8 8.6 17.4 9.8 C15.9 10.4 14.6 10 13.9 8.6 Z',
            'M10.9 13.1 C9.4 12.6 8 13.1 7.4 14.3 C8.9 14.9 10.2 14.5 10.9 13.1 Z',
            'M16.6 4.6 L17.8 3.4'
        ]
    },
    // A pentacle: a star in a ring.
    [PowerKind.Disc]: { lines: ['M12 2.6 A9.4 9.4 0 1 1 11.99 2.6 Z', STAR] },
    // A sword, point up.
    [PowerKind.Sword]: {
        lines: [
            'M12 2.8 L13.8 5.6 V15 H10.2 V5.6 Z',
            'M7.2 15 H16.8',
            'M12 15 V19.4',
            'M12 21.4 A1.2 1.2 0 1 1 12.01 21.4'
        ]
    },
    // The Magician's lemniscate.
    [PowerKind.Any]: {
        lines: [
            'M12 12 C9.8 8.4 4.4 8.2 4.4 12 C4.4 15.8 9.8 15.6 12 12 C14.2 8.4 19.6 8.2 19.6 12 C19.6 15.8 14.2 15.6 12 12 Z'
        ]
    },
    // A pyramid with a turning arrow.
    [PowerKind.OrientMinion]: {
        lines: [
            'M5 19.5 L10 9.5 L15 19.5 Z',
            'M14.6 5.2 A6.4 6.4 0 0 1 20.2 12.4',
            'M20.6 9.6 L20.2 12.6 L17.4 11.4'
        ]
    },
    // The Devil turns other pieces: a solid pyramid and the arrow.
    [PowerKind.OrientTarget]: {
        lines: ['M14.6 5.2 A6.4 6.4 0 0 1 20.2 12.4', 'M20.6 9.6 L20.2 12.6 L17.4 11.4'],
        fill: ['M5 19.5 L10 9.5 L15 19.5 Z']
    },
    // One pyramid for another.
    [PowerKind.Replace]: {
        lines: [
            'M14 19.5 L17.5 12 L21 19.5 Z',
            'M9.6 15.6 H13.4',
            'M11.8 13.8 L13.6 15.6 L11.8 17.4'
        ],
        fill: ['M3 19.5 L6.5 12 L10 19.5 Z']
    },
    // The Hermit's lantern.
    [PowerKind.Relocate]: {
        lines: [
            'M9 7.4 H15 V17.6 H9 Z',
            'M10.4 7.4 L12 4.6 L13.6 7.4',
            'M12 4.6 V3',
            'M8.2 17.6 H15.8',
            'M12 10.4 C13.1 11.6 13.1 13.2 12 14.6 C10.9 13.2 10.9 11.6 12 10.4 Z'
        ]
    },
    // Two hands crossing over.
    [PowerKind.Trade]: {
        lines: [
            'M4 8.6 H17.6',
            'M15 5.8 L17.8 8.6 L15 11.4',
            'M20 15.4 H6.4',
            'M9 12.6 L6.2 15.4 L9 18.2'
        ]
    },
    // A card coming back up from the pile.
    [PowerKind.Recall]: {
        lines: [
            'M4.4 15.6 H14.2 V20.4 H4.4 Z',
            'M9.8 3.6 H19.6 V12.8 H9.8 Z',
            'M17 16.6 V20.4',
            'M15.4 18 L17 16.4 L18.6 18'
        ]
    },
    // A fanned hand.
    [PowerKind.Refresh]: {
        lines: [
            'M5.2 7.4 L11.4 5.8 L14.6 17.8 L8.4 19.4 Z',
            'M10.6 5.2 H17 V17.6 H10.6',
            'M15.8 5.2 L21.4 7.6 L17.6 18'
        ]
    },
    // A card turned over, unknown.
    [PowerKind.Reveal]: {
        lines: [
            'M6.6 3.4 H17.4 V20.6 H6.6 Z',
            'M9.6 9.4 C9.6 7.6 10.8 6.6 12.2 6.6 C13.7 6.6 14.6 7.6 14.6 8.9 C14.6 10.9 12.2 11 12.2 13.4',
            'M12.2 16.4 V16.6'
        ]
    },
    // The World's wreath.
    [PowerKind.Copy]: {
        lines: [
            'M12 3 C17 3 20 7 20 12 C20 17 17 21 12 21 C7 21 4 17 4 12 C4 7 7 3 12 3 Z',
            'M9.2 6.2 L10.6 7.6 M14.8 6.2 L13.4 7.6 M9.2 17.8 L10.6 16.4 M14.8 17.8 L13.4 16.4',
            'M7.8 12 H9.6 M14.4 12 H16.2'
        ]
    }
}

export const POWER_NAMES: Record<PowerKind, string> = {
    [PowerKind.Cup]: 'cup',
    [PowerKind.Rod]: 'rod',
    [PowerKind.Disc]: 'disc',
    [PowerKind.Sword]: 'sword',
    [PowerKind.Any]: 'cup, rod, disc or sword',
    [PowerKind.OrientMinion]: 'orient a minion',
    [PowerKind.OrientTarget]: 'orient a target',
    [PowerKind.Replace]: 'replace',
    [PowerKind.Relocate]: 'send anywhere',
    [PowerKind.Trade]: 'trade hands',
    [PowerKind.Recall]: 'draw from the discards',
    [PowerKind.Refresh]: 'discard and draw',
    [PowerKind.Reveal]: 'turn over and play',
    [PowerKind.Copy]: "another major's powers"
}

// The suit colours the sticker sheet suggests pencilling in.
export const POWER_TINTS: Partial<Record<PowerKind, string>> = {
    [PowerKind.Cup]: '#2f6fd0',
    [PowerKind.Rod]: '#2e9a4a',
    [PowerKind.Disc]: '#d6a514',
    [PowerKind.Sword]: '#cc3a2c'
}
