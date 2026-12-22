import type { LayoutStore } from '$lib/board/placement.js'

// Where the viewer's latest layouts of the board's crowded cards are kept between visits
// (board/placement.ts LayoutMemory): in this browser only, for each game.
export function layoutsKey(gameId: string): string {
    return `gnostica:${gameId}:layouts`
}

// A server render has no storage, and a browser blocking site data throws on reaching it or on
// reading and writing it; the board then lays its cards out afresh on each visit.
export function browserLayouts(gameId: string): LayoutStore {
    const storage = () => {
        try {
            return typeof localStorage === 'undefined' ? undefined : localStorage
        } catch {
            return undefined
        }
    }
    return {
        load: () => {
            try {
                return storage()?.getItem(layoutsKey(gameId))
            } catch {
                return undefined
            }
        },
        save: (text) => {
            try {
                storage()?.setItem(layoutsKey(gameId), text)
            } catch {
                return
            }
        }
    }
}
