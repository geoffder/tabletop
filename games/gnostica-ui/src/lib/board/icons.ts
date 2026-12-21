import { PowerKind, type PowerStep, type SuitPower } from '@tabletop/gnostica'

// The suit colours the sticker sheet suggests pencilling in.
export const POWER_TINTS: Partial<Record<PowerKind, string>> = {
    [PowerKind.Cup]: '#2f6fd0',
    [PowerKind.Rod]: '#2e9a4a',
    [PowerKind.Disc]: '#d6a514',
    [PowerKind.Sword]: '#cc3a2c'
}

// What a coin shows: a power, or one of the sticker sheet's marked versions of a suit power on a
// major arcana, as the stickers draw them: the Empress's cup and the Emperor's rod among
// pyramids (no limit of three), the Wheel of Fortune's cup with a question (from the draw pile),
// and the Tower's sword and the Star's disc ringed by arrows (from the discards).
export type CoinFace =
    | PowerKind
    | 'cupUnlimited'
    | 'rodUnlimited'
    | 'cupFortune'
    | 'swordFromDiscard'
    | 'discFromDiscard'

export function coinFace(step: PowerStep): CoinFace {
    if (step.unlimited && step.kind === PowerKind.Cup) return 'cupUnlimited'
    if (step.unlimited && step.kind === PowerKind.Rod) return 'rodUnlimited'
    if (step.fortune) return 'cupFortune'
    if (step.fromDiscard && step.kind === PowerKind.Sword) return 'swordFromDiscard'
    if (step.fromDiscard && step.kind === PowerKind.Disc) return 'discFromDiscard'
    return step.kind
}

// The colour a coin's drawing is pencilled in: its suit's, for a suit power however marked.
export function faceTint(face: CoinFace): string | undefined {
    switch (face) {
        case 'cupUnlimited':
        case 'cupFortune':
            return POWER_TINTS[PowerKind.Cup]
        case 'rodUnlimited':
            return POWER_TINTS[PowerKind.Rod]
        case 'swordFromDiscard':
            return POWER_TINTS[PowerKind.Sword]
        case 'discFromDiscard':
            return POWER_TINTS[PowerKind.Disc]
        default:
            return POWER_TINTS[face]
    }
}

// A drawing in a 24-unit box centred on 12,12, reaching nearly to a coin's ring at radius 12, in
// the sticker sheet's black outline: each part filled and stroked with `tint` (the coin's
// colour), `ink`, `paper` or a colour of its own. A `transform` places a part, as a smaller
// drawing laid into a larger one.
export type Paint = 'tint' | 'ink' | 'paper' | 'none' | (string & {})
export type IconPart = {
    d: string
    fill?: Paint
    stroke?: Paint
    width?: number
    transform?: string
}
export type IconDrawing = IconPart[]

export const INK = '#2a1f14'
export const PAPER = '#fbf6e9'
// One weight of line throughout, as fine as the cards' in the hand and the Fool's.
export const LINE = 0.8
// Every line in a coin's drawing is drawn at three quarters of the weight given here, chosen
// against the rest at card size: fine enough that small parts keep their definition.
export const LINE_SCALE = 0.75

const round = (value: number) => Math.round(value * 100) / 100

// A point `radius` from `cx,cy` at `angle` degrees clockwise from straight up.
function at(cx: number, cy: number, radius: number, angle: number) {
    const radians = (angle * Math.PI) / 180
    return { x: round(cx + radius * Math.sin(radians)), y: round(cy - radius * Math.cos(radians)) }
}

function circle(cx: number, cy: number, radius: number): string {
    return `M${cx - radius} ${cy} A${radius} ${radius} 0 1 0 ${cx + radius} ${cy} A${radius} ${radius} 0 1 0 ${cx - radius} ${cy} Z`
}

function roundRect(x: number, y: number, width: number, height: number, corner: number) {
    return (
        `M${x + corner} ${y} H${x + width - corner} Q${x + width} ${y} ${x + width} ${y + corner} ` +
        `V${y + height - corner} Q${x + width} ${y + height} ${x + width - corner} ${y + height} ` +
        `H${x + corner} Q${x} ${y + height} ${x} ${y + height - corner} V${y + corner} ` +
        `Q${x} ${y} ${x + corner} ${y} Z`
    )
}

// A five-pointed star drawn in one line, its points `radius` from the centre: filled, it is
// the star; stroked, its lines cross as the pentacle's do.
function pentagram(cx: number, cy: number, radius: number): string {
    const points = [0, 144, 288, 72, 216].map((angle) => at(cx, cy, radius, angle))
    return `M${points.map(({ x, y }) => `${x} ${y}`).join(' L')} Z`
}

// An arrow along a circle, clockwise from `from` to `to` degrees, with its head at `to`.
function arcArrow(
    cx: number,
    cy: number,
    radius: number,
    from: number,
    to: number,
    head = 2.6,
    weight = 1.2
) {
    const end = at(cx, cy, radius, to - (head * 0.35 * 180) / (Math.PI * radius))
    const start = at(cx, cy, radius, from)
    const large = (to - from + 360) % 360 > 180 ? 1 : 0
    const tip = at(cx, cy, radius, to + (head * 0.55 * 180) / (Math.PI * radius))
    const radians = (to * Math.PI) / 180
    // Out from the centre at the head, for the barbs either side.
    const out = { x: Math.sin(radians), y: -Math.cos(radians) }
    const base = at(cx, cy, radius, to - (head * 0.45 * 180) / (Math.PI * radius))
    const barb = head * 0.62
    return [
        {
            d: `M${start.x} ${start.y} A${radius} ${radius} 0 ${large} 1 ${end.x} ${end.y}`,
            stroke: 'ink',
            width: weight
        },
        {
            d:
                `M${tip.x} ${tip.y} L${round(base.x + out.x * barb)} ${round(base.y + out.y * barb)} ` +
                `L${round(base.x - out.x * barb)} ${round(base.y - out.y * barb)} Z`,
            fill: 'ink',
            stroke: 'ink',
            width: 0.6
        }
    ] satisfies IconPart[]
}

// A drawing made smaller and set elsewhere in another: scaled about the centre, then moved, its
// lines scaled with it so it keeps its definition.
function placed(drawing: IconDrawing, scale: number, dx = 0, dy = 0, tint?: string): IconDrawing {
    const transform = `translate(${round(12 + dx)} ${round(12 + dy)}) scale(${scale}) translate(-12 -12)`
    return drawing.map((part) => ({
        ...part,
        fill: part.fill === 'tint' && tint ? tint : part.fill,
        stroke: part.stroke === 'tint' && tint ? tint : part.stroke,
        width: part.width ?? LINE,
        transform: part.transform ? `${transform} ${part.transform}` : transform
    }))
}

const outlined = (d: string, fill: Paint = 'tint', width = LINE): IconPart => ({
    d,
    fill,
    stroke: 'ink',
    width
})

// A chalice: a deep bowl with a rim, a knotted stem and a foot flaring out to its edge.
const CUP_BOWL = 'M6 3.8 H18 V5.8 C18 10.8 15.4 13.6 12 13.6 C8.6 13.6 6 10.8 6 5.8 Z'
const CUP: IconDrawing = [
    outlined('M11 13.2 H13 V17.8 H11 Z'),
    outlined(
        'M11 16.6 C11.1 18.6 9.8 19.8 7.6 20.4 V21.2 H16.4 V20.4 C14.2 19.8 12.9 18.6 13 16.6 Z'
    ),
    outlined(circle(12, 15.5, 1.5)),
    outlined(CUP_BOWL),
    { d: 'M6 6 H18', stroke: 'ink', width: LINE },
    { d: 'M15.9 7.8 C15.7 9.6 15 10.8 13.8 11.7', stroke: 'paper', width: 0.9 }
]

// A pentacle: a star whose points reach nearly to the coin's ring, its lines crossing.
const DISC: IconDrawing = [
    { d: pentagram(12, 12.4, 9.9), fill: 'tint' },
    { d: pentagram(12, 12.4, 9.9), stroke: 'ink', width: LINE }
]

// A sword as the stickers draw it: a leaf-shaped blade, a crossguard, a short grip and a round
// pommel. Upright, as within a ring of arrows; slanting up to the right on its own.
const SWORD_UPRIGHT: IconDrawing = [
    outlined('M11 15.4 H13 V19 H11 Z', 'ink'),
    outlined(circle(12, 20.4, 1.7), 'tint'),
    outlined('M12 2.4 C14 4.2 14.8 6.2 14.8 8.4 V15 H9.2 V8.4 C9.2 6.2 10 4.2 12 2.4 Z'),
    { d: 'M12 5.6 V14', stroke: 'ink', width: 0.6 },
    outlined(roundRect(6.9, 14.4, 10.2, 2.4, 1.1))
]
const SWORD: IconDrawing = SWORD_UPRIGHT.map((part) => ({
    ...part,
    transform: 'rotate(42 12 12)'
}))

// A gnarled stick of wood leaning back, its cut end showing at the top and one side in shade,
// as the sticker draws it, a sprig of three leaves off its side.
const ROD_EDGE =
    'M10.6 4.2 C10.9 6.2 10.2 8 10.6 10 C11 12 10.3 13.8 10.7 15.8 C11 17.6 10.5 19.4 10.8 21 ' +
    'C11.4 21.8 12.8 21.8 13.4 21 C13.1 19.2 13.7 17.4 13.3 16.2 C13.9 15.8 14.1 15.2 13.7 14.8 ' +
    'C13.3 14.6 13.1 14.2 13.3 13.4 C13.6 12 13.4 10.8 13.2 9.6 C12.9 7.8 13.5 6 13.4 4.2 Z'
// The sprig's twig, a share of the sticker's, its leaves drawn in along it to its end.
const TWIG = 0.6
const twig = (x: number, y: number) => `${round(13.2 + x * TWIG)} ${round(9.4 + y * TWIG)}`
const DRAWN_IN = `translate(${round(2.7 * (TWIG - 1))} ${round(2.8 * (1 - TWIG))})`
const ROD_SPRIG: IconDrawing = [
    {
        d: `M13.2 9.4 C${twig(1.2, -0.6)} ${twig(2.2, -1.6)} ${twig(2.7, -2.8)}`,
        stroke: 'ink',
        width: LINE
    },
    {
        ...outlined('M15.9 6.6 C15.1 5.4 15.3 3.8 16.4 2.9 C17.3 4 17.1 5.6 15.9 6.6 Z'),
        transform: DRAWN_IN
    },
    {
        ...outlined('M15.9 6.6 C16.9 5.5 18.6 5.2 19.7 5.8 C18.9 7.1 17.2 7.4 15.9 6.6 Z'),
        transform: DRAWN_IN
    },
    {
        d: 'M15.9 6.6 L16.4 4.2 M15.9 6.6 L18.2 5.9',
        stroke: 'ink',
        width: 0.5,
        transform: DRAWN_IN
    }
]
// How many of the rod's parts, drawn first, are its sprig.
export const ROD_SPRIG_PARTS = 4
const ROD_STICK: IconDrawing = [
    outlined(ROD_EDGE),
    // The grain running down the stick, as the sticker rounds it.
    {
        d: 'M11.6 5.4 C11.9 7.4 11.4 9.2 11.8 11.2 C12.1 13 11.6 14.8 11.9 16.8 C12.1 18 11.8 19.2 11.9 20',
        stroke: 'ink',
        width: 0.6
    },
    outlined('M10.6 4.2 A1.4 0.7 0 1 1 13.4 4.2 A1.4 0.7 0 1 1 10.6 4.2 Z'),
    { d: 'M11.4 4.2 A0.6 0.3 0 1 1 12.6 4.2 A0.6 0.3 0 1 1 11.4 4.2 Z', stroke: 'ink', width: 0.5 }
]

// The rod leaning back, its sprig `apart` further from its stick, centred on its stick, its
// twig aside.
const ROD_SHIFT = 'translate(-0.263 -0.486) rotate(-22 12 12)'
function rod(apart = 0): IconDrawing {
    return [
        ...ROD_SPRIG.map((part) => ({
            ...part,
            transform: `${ROD_SHIFT} translate(${apart} 0) ${part.transform ?? ''}`.trim()
        })),
        ...ROD_STICK.map((part) => ({ ...part, transform: ROD_SHIFT }))
    ]
}
const ROD = rod()
// The minimal faces' rod: its outline drawn heavier, outward, its sprig set further off to keep
// clear of it.
const ROD_PIP = rod(0.58)

// The rod on its coin: drawn larger, centred on its stick, so it comes as near the coin's edge
// as the sword, its lines kept as fine.
const ROD_GROWN = 1.107
const ROD_COIN: IconDrawing = ROD.map((part) => ({
    ...part,
    width: (part.width ?? LINE) / ROD_GROWN,
    transform: `translate(12 12) scale(${ROD_GROWN}) translate(-12 -12) ${part.transform ?? ''}`
}))

// A card standing for one dealt: paper, outlined, its corners rounded.
// A small card's or pyramid's outline is finer, in proportion to its size, so it keeps its
// definition.
const lineFor = (size: number) => round(Math.min(LINE, size * 0.12))

const card = (x: number, y: number, width: number, height: number, transform?: string) => ({
    d: roundRect(x, y, width, height, Math.min(0.9, width * 0.2)),
    fill: 'paper',
    stroke: 'ink',
    width: lineFor(width * 1.4),
    transform
})

// A hand of cards fanned as the stickers draw them, measured from the High Priestess's: the
// front card, its centre at `x,y`, tipped 3 degrees to the left; `behind` cards each turned `step`
// degrees further on the front card's foot's far corner (8.4 there, 42 degrees from first to
// last) and moved over and up `shift` of the card's width (0.07 and 0.023 there; the smaller
// hands of Justice and Judgement step further and turn less), so their tops climb up and over to
// the right; the whole hand turned `turn` degrees.
const TIP = 3
const SMALL_HAND = { over: 0.17, up: 0.1 }

const fan = (
    x: number,
    y: number,
    width: number,
    height: number,
    behind: number,
    step: number,
    turn = 0,
    shift = { over: 0.07, up: 0.023 }
): IconPart[] => {
    const left = round(x - width / 2)
    const top = round(y - height / 2)
    const pivot = `${round(x + width / 2)} ${round(y + height / 2)}`
    const hand = turn ? `rotate(${turn} ${x} ${y}) ` : ''
    return Array.from({ length: behind + 1 }, (_, index) => behind - index).map((back) =>
        card(
            left,
            top,
            width,
            height,
            `${hand}translate(${round(back * width * shift.over)} ${round(-back * width * shift.up)}) ` +
                `rotate(${round(back * step - TIP)} ${pivot})`
        )
    )
}

// A pyramid as the stickers draw one: standing, or knocked over pointing right; open or solid.
const standing = (x: number, base: number, height: number, solid = false): IconPart => ({
    d: `M${round(x - height * 0.36)} ${base} L${x} ${round(base - height)} L${round(x + height * 0.36)} ${base} Z`,
    fill: solid ? 'ink' : 'paper',
    stroke: 'ink',
    width: lineFor(height)
})
// The same pyramid knocked over onto a face: its tip on the ground to the right, its base
// standing up at the left, no smaller than it stood.
const lying = (x: number, base: number, height: number, solid = false): IconPart => {
    const length = height * 1.063
    return {
        d: `M${x} ${base} L${round(x + length)} ${base} L${round(x + height * 0.244)} ${round(base - height * 0.677)} Z`,
        fill: solid ? 'ink' : 'paper',
        stroke: 'ink',
        width: lineFor(height)
    }
}

// A pyramid standing and the same knocked over beside it, a tight arrow from the one's tip
// over to the other's: turned over.
const orient = (solid: boolean): IconDrawing => [
    standing(6.6, 17.6, 8, solid),
    lying(11.3, 17.6, 8, solid),
    ...arcArrow(12.6, 10.4, 5.4, -55, 100, 2.8)
]

// An arrow bulging out from the coin's centre at `angle`: an arc of a circle smaller than the
// coin, `out` from its centre, so the arrow's ends curl in, as the stickers draw their arrows.
function bulgingArrow(angle: number, out: number, radius: number, span: number, head = 3) {
    const centre = at(12, 12, out, angle)
    return arcArrow(centre.x, centre.y, radius, angle - span / 2, angle + span / 2, head, 1.4)
}

// Three arrows chasing round, at the top and either side below, like the recycling sign: back
// from the discards, as the stickers draw it.
// Measured from the stickers' Tower, Star and Judgement: arcs of radius about 5.2 set 4.3 out,
// each in a band from 7.5 to 10 out from the centre; the bodies stand at about -3, 106 and 238
// degrees, so that with their heads carried on round the three stand upright.
const DISCARD_RING: IconPart[] = [-3, 106, 238].flatMap((angle) =>
    bulgingArrow(angle, 4.3, 5.2, 120)
)

const QUESTION: IconPart[] = [
    {
        d: 'M9.5 9.2 C9.5 7 10.7 5.8 12.3 5.8 C14 5.8 15.1 7 15.1 8.5 C15.1 10.8 12.3 11 12.3 13.8',
        stroke: 'ink',
        width: 2.2
    },
    { d: circle(12.3, 17, 1.35), fill: 'ink' }
]

// Four small pyramids round a suit power: two open, two solid, as the Empress's and Emperor's
// stickers have them.
const AMONG_PYRAMIDS: IconPart[] = [
    standing(5.8, 10, 4.8),
    standing(18.2, 10, 4.8, true),
    standing(6.4, 18.2, 4.8, true),
    standing(17.6, 18.2, 4.8)
]

// A pair of wings, the left one; the right is its mirror.
const WING =
    'M10.6 10.6 C8.8 7.6 5.6 6.2 2.4 6.8 C2 7.6 2.6 8.4 3.6 8.6 C2.6 9 2.4 10 3.2 10.6 ' +
    'C4 10.8 4.8 10.6 5.2 10.4 C4.4 11 4.4 12 5.2 12.4 C5.8 12.6 6.6 12.4 7 12.2 ' +
    'C6.6 12.8 6.8 13.6 7.6 13.8 C8.6 13.9 9.8 13.6 10.8 13.4 Z'

// The suits' drawings as the minimal faces draw them, the rod's sprig set off its stick.
export const SUIT_ICONS: Record<SuitPower, IconDrawing> = {
    [PowerKind.Cup]: CUP,
    [PowerKind.Rod]: ROD_PIP,
    [PowerKind.Disc]: DISC,
    [PowerKind.Sword]: SWORD
}

export const ICONS: Record<CoinFace, IconDrawing> = {
    [PowerKind.Cup]: CUP,
    [PowerKind.Rod]: ROD_COIN,
    [PowerKind.Disc]: DISC,
    [PowerKind.Sword]: SWORD,
    // The Magician: the four suits in the quarters of a cross.
    [PowerKind.Any]: [
        { d: 'M4.6 4.6 L19.4 19.4 M19.4 4.6 L4.6 19.4', stroke: 'ink', width: LINE },
        ...placed(CUP, 0.36, 0, -6.4, POWER_TINTS[PowerKind.Cup]),
        ...placed(ROD, 0.36, 6.4, 0, POWER_TINTS[PowerKind.Rod]),
        ...placed(DISC, 0.36, 0, 6.4, POWER_TINTS[PowerKind.Disc]),
        ...placed(SWORD, 0.36, -6.4, 0, POWER_TINTS[PowerKind.Sword])
    ],
    [PowerKind.OrientMinion]: orient(false),
    // The Devil turns other pieces: the pyramids solid.
    [PowerKind.OrientTarget]: orient(true),
    // The Hierophant: a solid pyramid for an open one.
    [PowerKind.Replace]: [
        standing(6.8, 16.8, 9.6, true),
        standing(17.2, 16.8, 9.6),
        { d: 'M10.2 10.4 H12.8', stroke: 'ink', width: 1.3 },
        { d: 'M12.4 8.4 L14.4 10.4 L12.4 12.4 Z', fill: 'ink', stroke: 'ink', width: 0.6 }
    ],
    // The Hermit: a pyramid flying off on feathered wings, sent anywhere, tipped forward as it
    // goes.
    [PowerKind.Relocate]: [
        { ...outlined(WING, 'paper'), transform: 'rotate(16 12 12)' },
        {
            ...outlined(WING, 'paper'),
            transform: 'rotate(16 12 12) translate(24 0) scale(-1 1)'
        },
        {
            ...outlined('M12.4 3.6 L16.6 18.2 L13.6 19.4 Z', '#cfc4b0'),
            transform: 'rotate(16 12 12)'
        },
        { ...outlined('M12.4 3.6 L13.6 19.4 L7.6 18.4 Z', 'paper'), transform: 'rotate(16 12 12)' },
        { d: 'M2.8 17.6 H6 M4.2 20.2 H7.4', stroke: 'ink', width: LINE }
    ],
    // Justice and the Hanged Man: two hands of cards changing places.
    [PowerKind.Trade]: [
        ...fan(6.2, 10.4, 4, 5.6, 2, 5, -6, SMALL_HAND),
        ...fan(16.4, 15.6, 4, 5.6, 2, 5, 8, SMALL_HAND),
        ...bulgingArrow(18, 4.3, 5.2, 120),
        ...bulgingArrow(198, 4.3, 5.2, 120)
    ],
    // Judgement: as many cards back from the discards as a minion has pips, the arrows round.
    [PowerKind.Recall]: [
        ...fan(9.2, 13.6, 4.2, 5.8, 2, 5, 0, SMALL_HAND),
        standing(16.2, 15.2, 5.2),
        ...DISCARD_RING
    ],
    // The High Priestess: a hand fanned out, to discard and draw again.
    [PowerKind.Refresh]: fan(8.4, 12.8, 7.9, 11.4, 5, 8.4),
    // The Fool: a card turned over, unknown.
    [PowerKind.Reveal]: [
        card(7, 4, 10, 16),
        ...QUESTION.map((part) => ({
            ...part,
            transform: 'translate(12 12) scale(0.78) translate(-12.3 -11.4)'
        }))
    ],
    // The World's chameleon, taking on another's powers: a high arched back, a casqued head and
    // bulging eye, its tail curled under the branch it grips.
    [PowerKind.Copy]: [
        { d: 'M2.8 16.4 H15.4', stroke: 'ink', width: 1 },
        {
            d:
                'M16.6 12.6 C19.2 12.8 21 14.6 20.6 17 C20.2 19.2 17.8 19.8 16.8 18.6 C16 17.6 16.6 16.2 ' +
                '17.8 16.4 C18.6 16.6 18.8 17.6 18.2 18',
            stroke: 'ink',
            width: 1.1
        },
        { d: 'M7.4 13.6 L6.8 16.4 M13.8 14.8 L14.4 16.4', stroke: 'ink', width: 1 },
        outlined(
            'M3 11.8 L5.2 7.8 C5.8 6.8 7.2 6.6 8 7.4 C10 5.4 13.6 5.2 15.8 7.4 C17.4 9 17.8 11.6 ' +
                '16.8 13.4 C15.6 15 13 15.4 10.6 15 C8.6 14.6 7 13.8 6 12.8 C5 12.8 3.8 12.6 3 11.8 Z',
            '#b9d58c'
        ),
        { d: 'M9.6 8.4 C11.4 7.6 13.4 7.8 14.8 9', stroke: 'ink', width: 0.6 },
        { d: circle(6.4, 10.2, 1.45), fill: 'paper', stroke: 'ink', width: LINE },
        { d: circle(6.5, 10.2, 0.55), fill: 'ink' },
        { d: 'M3.4 11.9 C4.2 12.4 5 12.4 5.8 12.1', stroke: 'ink', width: 0.6 }
    ],
    cupUnlimited: [...placed(CUP, 0.54), ...AMONG_PYRAMIDS],
    rodUnlimited: [...placed(ROD, 0.56), ...AMONG_PYRAMIDS],
    // The Wheel of Fortune: a cup with a question, the new territory from the top of the pile.
    cupFortune: [
        ...CUP.filter((part) => part.stroke !== 'paper' && part.d !== 'M6 6 H18'),
        // The question in paper, outlined in ink: drawn first wide in ink, then narrower over it.
        ...[QUESTION, QUESTION].flatMap((question, layer) =>
            question.map((part) => ({
                d: part.stroke ? part.d : circle(12.3, 17, layer === 0 ? 1.95 : 1.35),
                stroke: part.stroke ? (layer === 0 ? 'ink' : 'paper') : undefined,
                fill: part.fill ? (layer === 0 ? 'ink' : 'paper') : undefined,
                width: part.stroke ? (layer === 0 ? 3.9 : 2.4) : undefined,
                transform: 'translate(12 8.6) scale(0.5) translate(-12.3 -11.4)'
            }))
        )
    ],
    swordFromDiscard: [...placed(SWORD_UPRIGHT, 0.64), ...DISCARD_RING],
    discFromDiscard: [...placed(DISC, 0.6), ...DISCARD_RING]
}
