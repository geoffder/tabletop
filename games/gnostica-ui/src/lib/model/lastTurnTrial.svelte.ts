// TRIAL, to remove once decided: ways to mark the turns since your own on the board, switched
// from the view menu in development and remembered in this browser.
import type { LastTurnScope } from '$lib/board/lastTurns.js'

// outline: a solid loop round what arrived, a dashed one where things left.
// tinted: the same, filled with a light wash of the colour (as Volo marks its last move).
// fill: the wash alone, with no loops, the old places fainter.
export type LastTurnStyle = 'off' | 'outline' | 'tinted' | 'fill'
export const LAST_TURN_STYLES: readonly LastTurnStyle[] = ['off', 'outline', 'tinted', 'fill']
// since-faded: every turn since yours, the older ones paler.
export type LastTurnWindow = LastTurnScope | 'since-faded'
export const LAST_TURN_WINDOWS: readonly LastTurnWindow[] = ['latest', 'since', 'since-faded']

const KEY = 'gnostica.lastTurnTrial'

function stored(): { style: LastTurnStyle; window: LastTurnWindow } {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
        return {
            style: LAST_TURN_STYLES.includes(saved.style) ? saved.style : 'tinted',
            window: LAST_TURN_WINDOWS.includes(saved.window) ? saved.window : 'since'
        }
    } catch {
        return { style: 'tinted', window: 'since' }
    }
}

export const lastTurnTrial = $state(stored())

export function setLastTurnTrial(change: Partial<typeof lastTurnTrial>) {
    Object.assign(lastTurnTrial, change)
    try {
        localStorage.setItem(KEY, JSON.stringify(lastTurnTrial))
    } catch {
        // Not remembered.
    }
}

function next<T>(list: readonly T[], value: T): T {
    return list[(list.indexOf(value) + 1) % list.length] as T
}

export function cycleLastTurnStyle() {
    setLastTurnTrial({ style: next(LAST_TURN_STYLES, lastTurnTrial.style) })
}

export function cycleLastTurnWindow() {
    setLastTurnTrial({ window: next(LAST_TURN_WINDOWS, lastTurnTrial.window) })
}
