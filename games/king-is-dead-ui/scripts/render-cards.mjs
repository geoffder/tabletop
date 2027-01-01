// Paints the cards, src/lib/images/cards/*.webp: each a miniature on a leaf of vellum, showing what
// the card does. Run with `pnpm run render-cards` after changing it, a crest or a card's name.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { ActionCard, CunningCard, Faction } from '@tabletop/king-is-dead'
import {
    BANNER,
    BANNER_CHARGES,
    CHARGES,
    CREST,
    FLEUR_PATH,
    TINCTURES
} from '../src/lib/board/heraldry.ts'
import { CARD_NAMES } from '../src/lib/model/describe.ts'
import { castle, CROWN, hills, INK, paint, wood } from './drawing.mjs'

const WIDTH = 200
const HEIGHT = 264
const DENSITY = 1.4

const { Scottish, Welsh, English } = Faction
// Any follower, or any but one faction's, as a shield divided between those it may be.
const ANY = [Scottish, Welsh, English]
const not = (faction) => ANY.filter((each) => each !== faction)

// The ground behind each picture; cunning actions all have the night's.
const NIGHT = '#37415a'
const PIGMENTS = {
    [ActionCard.ScottishSupport]: '#3d6cae',
    [ActionCard.WelshSupport]: '#b0433a',
    [ActionCard.EnglishSupport]: '#c98f22',
    [ActionCard.Assemble]: '#4f7a5b',
    [ActionCard.Negotiate]: '#6b5089',
    [ActionCard.Manoeuvre]: '#9a683b',
    [ActionCard.Outmanoeuvre]: '#96566a'
}

let serial = 0

function ownField(faction) {
    const { field, deep, charge, chargeShade } = TINCTURES[faction]
    return `<path d="${CREST.field}" fill="${field}"/><path d="${CREST.shade}" fill="${deep}"/>
        <path d="${CHARGES[faction].whole}" fill="${charge}"/>
        <path d="${CHARGES[faction].shade}" fill="${chargeShade}"/>`
}

function dividedField(factions) {
    const id = `field${serial++}`
    const wide = 31.2 / factions.length
    const parts = factions.map((faction, index) => {
        const left = -15.6 + index * wide
        const line =
            index > 0 ? `<path d="M${left} -20V22" stroke="#fbf1d8" stroke-width="1.5"/>` : ''
        return `<rect x="${left}" y="-20" width="${wide + 0.2}" height="42" fill="${TINCTURES[faction].field}"/>${line}`
    })
    return `<clipPath id="${id}"><path d="${CREST.field}"/></clipPath>
        <g clip-path="url(#${id})">${parts.join('')}<path d="${CREST.shade}" fill="#1c1008" fill-opacity=".17"/></g>`
}

function crest(who, x, y, scale) {
    const divided = Array.isArray(who)
    return `<g transform="translate(${x} ${y}) scale(${scale})">
        <path d="${CREST.edge}" transform="translate(1.6 3)" fill="#1c1008" fill-opacity=".42"/>
        <path d="${CREST.edge}" fill="#fbf1d8" stroke="${divided ? '#3a2716' : TINCTURES[who].dark}" stroke-width="1.7" stroke-linejoin="round"/>
        ${divided ? dividedField(who) : ownField(who)}</g>`
}

function crests(figures, x, y, scale, step = 41) {
    return figures
        .map((who, index) =>
            crest(who, x + (index - (figures.length - 1) / 2) * step * scale, y, scale)
        )
        .join('')
}

// A gilt arrow along a path, its head at the end of it, turned so far from pointing right.
function arrow(d, x, y, turn, size = 1) {
    const head = `<path d="M-5-13L15 0L-5 13L-1 0Z" transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"`
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <g transform="translate(1.5 2.6)" opacity=".4"><path d="${d}" stroke="#1c1008" stroke-width="${10.5 * size}"/>${head} fill="#1c1008" stroke="#1c1008" stroke-width="5"/></g>
        <path d="${d}" stroke="#3a2312" stroke-width="${10.5 * size}"/>${head} stroke="#3a2312" stroke-width="5.5"/>
        <path d="${d}" stroke="#f0c65a" stroke-width="${5.8 * size}"/>${head} fill="#f0c65a" stroke="#f0c65a" stroke-width=".8"/>
        <path d="${d}" stroke="#fdeeb8" stroke-width="1.5" transform="translate(-.9 -1.1)"/>
    </g>`
}
const down = (x, y, length, size) => arrow(`M${x} ${y}V${y + length}`, x, y + length, 90, size)
const up = (x, y, length, size) => arrow(`M${x} ${y + length}V${y}`, x, y, -90, size)

// What a pen has drawn wavers a little; crests and arrows do not.
const penned = (drawing) => `<g filter="url(#pen)">${drawing}</g>`

// Land as on the map, with the lines of its shallows.
function land(d, inside = '') {
    return `<path d="${d}" fill="none" stroke="#4d7066" stroke-width="15"/>
        <path d="${d}" fill="none" stroke="#a9c5b5" stroke-width="12.4"/>
        <path d="${d}" fill="none" stroke="#4d7066" stroke-width="7.6"/>
        <path d="${d}" fill="none" stroke="#bcd2c0" stroke-width="5.4"/>
        <path d="${d}" fill="#f0e2c0"/>
        <path d="${d}" fill="none" stroke="#b98e4c" stroke-width="9" opacity=".38" filter="url(#soft)"/>
        <path d="${d}" fill="none" stroke="#33231a" stroke-width="2.2"/>
        <g stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round">${inside}</g>`
}
const sea = (top) => `<rect y="${top}" width="200" height="${220 - top}" fill="#8fb1a3"/>
    <path d="M0 ${top}H200" stroke="#33231a" stroke-width="2"/>`
// Where two regions of that land meet, no further than its coast.
function border(d, coast) {
    const id = `coast${serial++}`
    return `<clipPath id="${id}"><path d="${coast}"/></clipPath><path d="${d}" clip-path="url(#${id})" stroke="#33231a" stroke-width="2"/>`
}
const TWO_TREES = [
    [0, 0],
    [0.9, 0.2]
]

const ISLET = 'M-22 3C-23-8-13-13-2-13C9-15 22-10 22 1C23 12 11 16 0 16C-11 17-22 13-22 3Z'
const ISLETS = penned(
    sea(150) +
        [hills(-9, 8, 19, 2), castle(-12, 9, 24), wood(-6, 8, 15, TWO_TREES)]
            .map(
                (inside, index) =>
                    `<g transform="translate(${44 + index * 56} 180)">${land(ISLET, inside)}</g>`
            )
            .join('')
)
const STRIP =
    'M27 183C24 172 38 170 46 164C58 156 74 163 88 158C106 152 120 161 136 158C152 156 160 166 172 171C182 177 174 189 164 193C150 200 134 194 118 199C98 204 82 196 64 199C48 201 30 197 27 183Z'

// One region with room for who stands there, and the same of two regions that border, or do not.
const WIDE =
    'M18 160C15 138 22 122 40 117C62 110 84 118 104 114C126 109 146 116 162 114C180 114 188 130 186 150C188 176 184 194 164 199C140 205 118 198 92 202C64 206 44 203 30 197C18 190 19 176 18 160Z'
const TALL =
    'M18 146C14 116 20 96 38 90C60 82 84 90 102 87C126 82 146 89 164 87C182 89 188 108 186 138C189 170 184 190 164 196C140 203 118 195 92 199C64 203 44 200 30 194C18 186 20 166 18 146Z'
const WEST =
    'M17 144C14 114 18 95 34 90C50 83 66 88 78 90C92 93 92 114 90 142C93 172 91 191 77 196C60 202 44 197 32 195C16 191 19 167 17 144Z'
const EAST =
    'M110 146C107 120 109 97 123 91C139 84 156 90 170 90C186 93 187 116 184 144C188 174 184 191 168 196C150 201 136 197 125 196C108 193 112 171 110 146Z'
const BETWEEN = {
    apart: penned(sea(70) + land(WEST) + land(EAST)),
    bordering: penned(sea(70) + land(TALL, border('M101 80Q93 108 101 132T99 206', TALL)))
}

// The banner over a region a faction holds, as it hangs on the map.
function banner(faction, x, y, scale) {
    const { field, deep, dark, charge } = TINCTURES[faction]
    const { d, stroke } = BANNER_CHARGES[faction]
    const id = `cloth${serial++}`
    return `<clipPath id="${id}"><path d="${BANNER.within}"/></clipPath>
        <g transform="translate(${x} ${y}) scale(${scale})">
        <path d="${BANNER.cloth}" transform="translate(4 6)" fill="#1c1008" fill-opacity=".42"/>
        <path d="${BANNER.cloth}" fill="#fbf1d8" stroke="${dark}" stroke-width="2.4" stroke-linejoin="round"/>
        <g clip-path="url(#${id})"><path d="${BANNER.within}" fill="${field}"/>
            <path d="${d}" fill="none" stroke="${charge}" stroke-width="${stroke}"/>
            <path d="${BANNER.folds}" fill="${deep}" fill-opacity=".34"/></g>
        <path d="M-35-38H35" stroke="#3a2312" stroke-width="7.4" stroke-linecap="round"/>
        <path d="M-35-38.6H35" stroke="#b98a55" stroke-width="3.4" stroke-linecap="round"/>
        ${[-37, 37].map((end) => `<circle cx="${end}" cy="-38" r="5" fill="#ecb431" stroke="#3a2312" stroke-width="2"/>`).join('')}</g>`
}

// A region in reach of a faction: the one beside it is in its colour, under its banner.
function reachOf(faction, scenery) {
    const { wash, deep } = TINCTURES[faction]
    const id = `held${serial++}`
    const edge = 'M130 108Q123 128 130 150T127 210'
    const held = `<clipPath id="${id}-land"><path d="${WIDE}"/></clipPath>
        <clipPath id="${id}" clip-path="url(#${id}-land)"><path d="${edge}V220H200V100H130Z"/></clipPath>
        <g clip-path="url(#${id})" stroke="none"><path d="${WIDE}" fill="${wash}" fill-opacity=".8"/>
            <path d="${WIDE}" fill="none" stroke="${deep}" stroke-width="12" stroke-opacity=".5"/></g>
        <path d="${WIDE}" stroke="#33231a" stroke-width="2.2"/>${border(edge, WIDE)}`
    return penned(sea(100) + land(WIDE, scenery + held)) + banner(faction, 157, 147, 0.62)
}

// Who leaves a region and who comes to it. Those who leave stand there, each with an arrow out of
// the land; those who come are over it, out of the supply, each with an arrow into it.
function visit(steps, faction) {
    const empty = steps.every(({ out }) => out === undefined)
    const scenery = empty ? castle(36, 190, 21) + wood(88, 189, 12, TWO_TREES) : ''
    const ground = faction ? reachOf(faction, scenery) : penned(sea(100) + land(WIDE))
    const crowded = faction !== undefined && steps.length > 2
    const places = crowded ? [41, 75, 109] : [46, 101, 154]
    const [size, slim] = crowded ? [0.84, 0.86] : [faction ? 1.3 : 1.2, 1]
    const foot = 64 + 25 * size
    const pictured = steps.map(({ out, into }, index) => {
        const x = places[index]
        if (out) return up(x, 80, 46, slim) + crest(out, x, 168, size)
        return crest(into, x, 56, size) + down(x, foot, 148 - foot, slim)
    })
    return ground + pictured.join('')
}
const out = (who) => ({ out: who })
const into = (who) => ({ into: who })

// A follower of each faction, each to a region of its own.
function assemble(figures) {
    return (
        ISLETS +
        figures
            .map((figure, index) => {
                const x = 44 + index * 56
                return crest(figure, x, 68, 1.28) + down(x, 110, 33)
            })
            .join('')
    )
}

// The supply counted out, a row for each faction, and two of the longest row going to a region.
function aid(rows) {
    const [size, across, apart] = [0.78, 33, 39]
    const last = rows.length - 1
    const yOf = (row) => 34 + row * apart + (row === last ? 4 : 0)
    const { count: most } = rows[last]
    // The two who go stand a little apart from the rest.
    const xOf = (place, row = last) =>
        50 + place * across + (row === last && place >= most - 2 ? 10 : 0)
    const ring = `x="${xOf(most - 2) - 20}" y="${yOf(last) - 22}" width="${across + 40}" height="44.5" rx="9"`
    return (
        penned(sea(158) + land(STRIP, castle(42, 190, 22) + wood(146, 187, 13, TWO_TREES))) +
        `<rect ${ring} fill="#fdeeb8" fill-opacity=".28" stroke="#3a2312" stroke-width="6.4"/>
        <rect ${ring} fill="none" stroke="#fdeeb8" stroke-width="3.4"/>` +
        rows
            .map(({ faction, count }, row) =>
                Array.from({ length: count }, (_, place) =>
                    crest(faction, xOf(place, row), yOf(row), size)
                ).join('')
            )
            .join('') +
        [most - 2, most - 1].map((place) => down(xOf(place), 145, 22, 0.86)).join('')
    )
}

// Followers of two regions, each where they stand, changing places.
function swap(left, right, ground) {
    const side = (figures, x) => crests(figures, x, 133, figures.length > 1 ? 0.84 : 1.28, 41)
    return (
        BETWEEN[ground] +
        side(left, 54) +
        side(right, 147) +
        arrow('M54 88Q100 26 142 76', 143, 77, 48) +
        arrow('M147 178Q102 206 63 184', 62, 183, 212)
    )
}

// Followers leaving the region they stand in for the next, where their places wait.
function march(figures) {
    const places = figures.map(
        (_, index) =>
            `<path d="${CREST.edge}" transform="translate(${130 + index * 34.5} 146) scale(.84)" fill="none" stroke="#33231a" stroke-opacity=".75" stroke-width="2.2" stroke-dasharray="4.5 3.5"/>`
    )
    return (
        BETWEEN.bordering +
        places.join('') +
        crests(figures, 54, 146, 0.84, 41) +
        arrow('M54 108Q100 46 142 96', 143, 97, 48)
    )
}

const WAX =
    'M0-21.5C6-22.5 9-19 14-16.5C20-13 21-8 21.5-1C22.5 6 19 10.5 15.5 15C11 20.5 6 20.5-1 21.5C-8 22-11.5 18-16 14.5C-21 9.5-20.5 5-21.5-1.5C-22-8.5-18-11.5-14.5-16C-10-21.5-6-20.5 0-21.5Z'
const seal = (x, y, place) => `<g transform="translate(${x} ${y}) scale(1.38)">
    <path d="${WAX}" transform="translate(1.4 2.8)" fill="#1c1008" fill-opacity=".4"/>
    <path d="${WAX}" fill="#48464b" stroke="#1e1d21" stroke-width="1.6"/>
    <circle r="15" fill="none" stroke="#1e1d21" stroke-width="1.6" stroke-opacity=".75"/>
    <path d="M-12.6-9.6A16 16 0 0 1 6-14.6" fill="none" stroke="#8d8a91" stroke-width="2"/>
    <text y="9" font-size="27" fill="#f0cf78">${place}</text></g>`
const LOCK = `<g transform="translate(166 82) scale(1.3)">
    <circle r="11.5" fill="#fbf1d8" stroke="#2b1c10" stroke-width="1.8"/>
    <path d="M-3.4-1.4v-2.2a3.4 3.4 0 0 1 6.8 0v2.2" fill="none" stroke="#2b1c10" stroke-width="1.9"/>
    <rect x="-5" y="-1.6" width="10" height="7.6" rx="1.3" fill="#2b1c10"/></g>`
// Two places on the roll of the order, one of them fixed.
const NEGOTIATE = `<path d="M18 66H182V156H18z" transform="translate(2 5)" fill="#1c1008" opacity=".35"/>
    <path d="M18 64H182V154H18z" fill="#f0e2c0"/>
    <path d="M18 64H182V154H18z" fill="none" stroke="#b98e4c" stroke-width="12" opacity=".4" filter="url(#soft)"/>
    <path d="M18 64H182M18 154H182" stroke="${INK}" stroke-width="2"/>
    ${[21, 179].map((x) => `<rect x="${x - 6}" y="58" width="12" height="102" rx="6" fill="#dcc591" stroke="${INK}" stroke-width="1.8"/><path d="M${x - 2.5} 64V154" stroke="#fbf3dc" stroke-width="2.4"/>`).join('')}
    ${seal(62, 109, 2)}${seal(138, 109, 5)}${LOCK}
    ${arrow('M62 50Q100 20 134 42', 135, 43, 38)}${arrow('M138 168Q100 198 66 176', 65, 175, 218)}`

// Somebody hooded before the moon, with another's card.
const SPY = `<circle cx="100" cy="88" r="62" fill="#f0e2c0"/>
    <circle cx="100" cy="88" r="62" fill="none" stroke="#b98e4c" stroke-width="10" opacity=".4" filter="url(#soft)"/>
    <g fill="#dcc79c"><circle cx="58" cy="62" r="7"/><circle cx="146" cy="74" r="5"/><circle cx="134" cy="48" r="8"/></g>
    <g stroke="#14121a" stroke-width="2.4" stroke-linejoin="round">
        <path d="M102 38C70 42 58 78 60 112C40 132 26 166 22 214H178C174 166 160 132 140 112C142 78 132 42 102 38Z" fill="#3d3a50"/>
        <path d="M102 38C132 42 142 78 140 112C160 132 174 166 178 214H124C126 176 122 146 118 128C128 108 126 74 102 60Z" fill="#2a2838" stroke="none"/>
        <path d="M100 60C80 64 74 88 78 110C84 128 116 128 122 110C126 88 120 64 100 60Z" fill="#100e15"/>
        <path d="M76 126Q56 160 52 212M92 134Q86 170 88 212" fill="none" stroke-opacity=".7"/>
    </g>
    <path d="M83 92Q91 87 96 95Q88 98 83 92ZM117 92Q109 87 104 95Q112 98 117 92Z" fill="#f7e6a8"/>
    <circle cx="100" cy="130" r="6.5" fill="#f0c65a" stroke="#3a2312" stroke-width="2"/>
    <g transform="translate(138 166) rotate(13)">
        <rect x="-20" y="-26" width="44" height="58" rx="5" fill="#1c1008" opacity=".4"/>
        <rect x="-23" y="-30" width="44" height="58" rx="5" fill="#f5e9cb" stroke="#2b1c10" stroke-width="2.2"/>
        <rect x="-18" y="-25" width="34" height="48" rx="2" fill="none" stroke="#c79a3a" stroke-width="2"/>
        <text x="-1" y="11" font-size="37" fill="#8f241b">?</text>
    </g>`

// A dagger through whichever shield it turns out to be, and the crown it may win.
const PLOT = `${crest(ANY, 94, 144, 2.3)}
    <g transform="translate(95 64) scale(.31)">${CROWN}</g>
    <g transform="translate(130 116) rotate(40) scale(.86)" stroke="#2b1c10" stroke-width="2.4" stroke-linejoin="round">
        <path d="M-9 6V82L0 102L9 82V6Z" transform="translate(4 5)" fill="#1c1008" stroke="none" opacity=".35"/>
        <path d="M-8.5 0V78L0 98L8.5 78V0Z" fill="#e6e8ea"/>
        <path d="M0 0V98L8.5 78V0Z" fill="#b6bcc2" stroke="none"/>
        <path d="M0 4V86" stroke-width="1.2" stroke-opacity=".5"/>
        <path d="M-27-7Q0 3 27-7L25 5Q0 12-25 5Z" fill="#f0c65a"/>
        <path d="M-5.5-3V-40H5.5V-3Z" fill="#7a2620"/>
        <path d="M-5.5-12L5.5-18M-5.5-22L5.5-28M-5.5-32L5.5-38" stroke="#f0c65a" stroke-width="2"/>
        <circle cy="-47" r="9" fill="#f0c65a"/>
    </g>`

const PICTURES = {
    [ActionCard.ScottishSupport]: visit([into(Scottish), into(Scottish)], Scottish),
    [ActionCard.WelshSupport]: visit([into(Welsh), into(Welsh)], Welsh),
    [ActionCard.EnglishSupport]: visit([into(English), into(English)], English),
    [ActionCard.Assemble]: assemble([Scottish, Welsh, English]),
    [ActionCard.Negotiate]: NEGOTIATE,
    [ActionCard.Manoeuvre]: swap([ANY], [ANY], 'apart'),
    [ActionCard.Outmanoeuvre]: swap([ANY], [ANY, ANY], 'bordering'),
    [CunningCard.Spy]: SPY,
    [CunningCard.Ambush]: visit([into(Scottish), into(Scottish), out(ANY)]),
    [CunningCard.March]: march([ANY, ANY]),
    [CunningCard.Plot]: PLOT,
    [CunningCard.Aid]: aid([
        { faction: Welsh, count: 1 },
        { faction: Scottish, count: 2 },
        { faction: English, count: 3 }
    ]),
    [CunningCard.Influence]: swap([English], [not(English), not(English)], 'apart'),
    [CunningCard.Dispute]: swap([Welsh], [not(Welsh)], 'apart'),
    [CunningCard.Edict]: swap([Scottish, Scottish], [not(Scottish), not(Scottish)], 'bordering'),
    [CunningCard.Resist]: visit([into(not(Scottish)), into(not(Scottish))], Scottish),
    [CunningCard.Quell]: visit([out(Welsh), into(ANY), into(ANY)], Welsh),
    [CunningCard.Muster]: visit([out(Scottish), into(ANY), into(ANY)], Scottish),
    [CunningCard.Suppress]: visit([out(English), out(ANY), into(ANY)], English)
}
const BACK = `<path d="M100 22L180 132L100 242L20 132Z" fill="#1c1f30" fill-opacity=".45" stroke="url(#gold)" stroke-width="3"/>
    <g transform="translate(100 136) scale(.4)">${CROWN}</g>`

const gothic = await readFile(
    new URL('../src/lib/fonts/GrenzeGotisch-600.woff2', import.meta.url),
    'base64'
)

// A lily either side of a cunning action's name.
const lilies = [17, 183]
    .map(
        (x) => `<path d="${FLEUR_PATH}" transform="translate(${x} 236) scale(.56)" fill="#a9782a"/>`
    )
    .join('')

function page({ pigment, picture, name, cunning }) {
    const panel = `x="11" y="11" width="178" height="${name === undefined ? 242 : 199}" rx="5"`
    return `<!doctype html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg"
        width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
    <style>@font-face { font-family: Gothic; src: url(data:font/woff2;base64,${gothic}); }
        text { font-family: Gothic; text-anchor: middle; }</style>
    <defs>
        <clipPath id="panel"><rect ${panel}/></clipPath>
        <pattern id="diaper" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="translate(1 0)">
            <path d="M11 0L22 11L11 22L0 11z" fill="none" stroke="#f6d98c" stroke-opacity=".34" stroke-width="1.1"/>
            <path d="M11 8.2l2.8 2.8-2.8 2.8-2.8-2.8zM0-2.8L2.8 0 0 2.8-2.8 0zM22-2.8L24.8 0 22 2.8 19.2 0zM0 19.2L2.8 22 0 24.8-2.8 22zM22 19.2l2.8 2.8-2.8 2.8-2.8-2.8z" fill="#f6d98c" fill-opacity=".5"/>
        </pattern>
        <radialGradient id="glow" cx=".5" cy=".36" r=".75">
            <stop stop-color="#fff3cf" stop-opacity=".3"/><stop offset=".55" stop-color="#fff3cf" stop-opacity="0"/><stop offset="1" stop-color="#140a04" stop-opacity=".42"/>
        </radialGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
            <stop stop-color="#fbe59c"/><stop offset=".35" stop-color="#dba93a"/><stop offset=".55" stop-color="#fbe8a8"/><stop offset="1" stop-color="#bd8526"/>
        </linearGradient>
        <filter id="soft"><feGaussianBlur stdDeviation="3"/></filter>
        <filter id="bloom" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="4" seed="11"/>
            <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .37  0 0 0 0 .16  1.3 0 0 0 -.52"/>
        </filter>
        <filter id="grain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="2"/>
            <feColorMatrix values="0 0 0 0 .2  0 0 0 0 .13  0 0 0 0 .07  0 0 0 .9 -.42"/>
        </filter>
        <filter id="pen" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="9"/>
            <feDisplacementMap in="SourceGraphic" scale="1.8" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
    </defs>
    <rect width="200" height="264" fill="#f3e6c6"/>
    <rect width="200" height="264" filter="url(#bloom)" opacity=".4"/>
    <g clip-path="url(#panel)">
        <rect width="200" height="264" fill="${pigment}"/>
        <rect width="200" height="264" fill="url(#diaper)"/>
        <rect width="200" height="264" fill="url(#glow)"/>
        ${picture}
    </g>
    <rect ${panel} fill="none" stroke="#3a2312" stroke-width="6.6"/>
    <rect ${panel} fill="none" stroke="url(#gold)" stroke-width="3.8"/>
    <rect width="200" height="264" filter="url(#grain)" opacity=".5"/>
    ${
        name === undefined
            ? ''
            : `<text id="name" x="100" y="247" font-size="38" fill="#2b1c10"><tspan fill="${pigment}">${name[0]}</tspan>${name.slice(1)}</text>${cunning ? lilies : ''}`
    }
    </svg>
    <script>document.fonts.ready.then(() => {
        const name = document.querySelector('#name')
        const room = ${cunning ? 142 : 178}
        const wide = name ? name.getBBox().width : 0
        if (wide <= room) return
        name.setAttribute('font-size', Math.max((38 * room) / wide, 32))
        if (name.getBBox().width <= room) return
        name.setAttribute('textLength', room)
        name.setAttribute('lengthAdjust', 'spacingAndGlyphs')
    })</script>`
}

const folder = new URL('../src/lib/images/cards/', import.meta.url)
await mkdir(folder, { recursive: true })
const browser = await chromium.launch()
try {
    const secret = Object.values(CunningCard)
    const pages = Object.entries(PICTURES).map(([card, picture]) => ({
        file: card,
        html: page({
            pigment: PIGMENTS[card] ?? NIGHT,
            picture,
            name: CARD_NAMES[card].replace(/ Support$/, ''),
            cunning: secret.includes(card)
        })
    }))
    pages.push({ file: 'back', html: page({ pigment: NIGHT, picture: BACK }) })
    for (const { file, html } of pages) {
        const size = { width: WIDTH, height: HEIGHT, density: DENSITY, quality: 0.86 }
        const url = await paint(browser, { ...size, html })
        await writeFile(new URL(`${file}.webp`, folder), Buffer.from(url.split(',')[1], 'base64'))
    }
} finally {
    await browser.close()
}
