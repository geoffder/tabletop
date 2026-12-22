// The dev server's end of the harness's /dodge page: a POST to /__dodge-zones with the circles a
// lone pyramid stands aside from rewrites src/lib/board/dodgeZones.ts. Served in development
// only.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as prettier from 'prettier'
import type { Plugin } from 'vite'

const target = fileURLToPath(new URL('../src/lib/board/dodgeZones.ts', import.meta.url))
const SUITS = ['cup', 'disc', 'sword', 'rod'] as const
const MAJOR_NAMES = [
    'Fool',
    'Magician',
    'High Priestess',
    'Empress',
    'Emperor',
    'Hierophant',
    'Lovers',
    'Chariot',
    'Strength',
    'Hermit',
    'Wheel of Fortune',
    'Justice',
    'Hanged Man',
    'Death',
    'Temperance',
    'Devil',
    'Tower',
    'Star',
    'Moon',
    'Sun',
    'Judgement',
    'World'
]
const SUIT_NAMES = ['Cups', 'Discs', 'Swords', 'Rods']
const RANKS = [
    'ace',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    '10',
    'page',
    'knight',
    'queen',
    'king'
]

type Circle = [number, number, number, number]
type Zones = {
    tarot: Circle[][]
    majors: Circle[][]
    suits: Record<(typeof SUITS)[number], Circle[]>
}

const isCircle = (value: unknown): value is Circle =>
    Array.isArray(value) &&
    value.length === 4 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n))
const isSet = (value: unknown): value is Circle[] => Array.isArray(value) && value.every(isCircle)

function isZones(value: unknown): value is Zones {
    if (typeof value !== 'object' || value === null) return false
    const { tarot, majors, suits } = value as Record<string, unknown>
    return (
        Array.isArray(tarot) &&
        tarot.length === 78 &&
        tarot.every(isSet) &&
        Array.isArray(majors) &&
        majors.length === 22 &&
        majors.every(isSet) &&
        typeof suits === 'object' &&
        suits !== null &&
        SUITS.every((suit) => isSet((suits as Record<string, unknown>)[suit]))
    )
}

// Shares of the art to a thousandth; the emblem's 100-unit box to a tenth; weights as given.
const circle =
    (places: number) =>
    ([x, y, r, weight]: Circle) => {
        const at = (n: number) => String(Math.round(n * 10 ** places) / 10 ** places)
        return `[${at(x)}, ${at(y)}, ${at(r)}, ${weight}]`
    }
const set = (circles: Circle[], places: number) => `[${circles.map(circle(places)).join(', ')}]`

function tarotName(cardId: number): string {
    if (cardId < 22) return MAJOR_NAMES[cardId] ?? String(cardId)
    const suit = Math.floor((cardId - 22) / 14)
    return `${RANKS[(cardId - 22) % 14]} of ${SUIT_NAMES[suit]}`
}

function source({ tarot, majors, suits }: Zones): string {
    return `// What a pyramid alone on a card stands aside from, as circles placed by eye on the dev harness's
// /dodge page, which writes this file. Each circle is its centre, its radius and its weight (how
// much it tells the card).
export type DodgeCircle = readonly [x: number, y: number, r: number, weight: number]
// The tarot art's, by card id: the centre as shares of the art's width and height from its top
// left, the radius as a share of its width.
export const TAROT_DODGE: readonly (readonly DodgeCircle[])[] = [
${tarot.map((circles, cardId) => `    // ${tarotName(cardId)}\n    ${set(circles, 3)}`).join(',\n')}
]
// The minimal faces' majors', by card id, in the emblem's 100-unit box as drawn.
export const MINIMAL_MAJOR_DODGE: readonly (readonly DodgeCircle[])[] = [
${majors.map((circles, cardId) => `    // ${MAJOR_NAMES[cardId]}\n    ${set(circles, 1)}`).join(',\n')}
]
// The minimal faces' suits', shared by every card of the suit, pip or royal.
export const MINIMAL_SUIT_DODGE: Readonly<
    Record<'cup' | 'disc' | 'sword' | 'rod', readonly DodgeCircle[]>
> = {
${SUITS.map((suit) => `    ${suit}: ${set(suits[suit], 1)}`).join(',\n')}
}
`
}

export function saveDodgeZones(): Plugin {
    return {
        name: 'gnostica-save-dodge-zones',
        apply: 'serve',
        configureServer(server) {
            server.middlewares.use('/__dodge-zones', (request, response) => {
                if (request.method !== 'POST') {
                    response.statusCode = 405
                    response.end()
                    return
                }
                let body = ''
                request.on('data', (chunk) => (body += chunk))
                request.on('end', async () => {
                    try {
                        const zones: unknown = JSON.parse(body)
                        if (!isZones(zones))
                            throw Error('Expected 78 tarot sets, 22 majors and the four suits')
                        const options = (await prettier.resolveConfig(target)) ?? {}
                        const text = await prettier.format(source(zones), {
                            ...options,
                            filepath: target
                        })
                        writeFileSync(target, text)
                        response.end('saved')
                    } catch (error) {
                        response.statusCode = 400
                        response.end(String(error))
                    }
                })
            })
        }
    }
}
