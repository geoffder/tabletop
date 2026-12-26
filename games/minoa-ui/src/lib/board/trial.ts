import limestone from '$lib/images/boards/limestone.webp'
import sandstone from '$lib/images/boards/sandstone.webp'
import granite from '$lib/images/boards/granite.webp'
import cracked from '$lib/images/boards/dry-cracked.webp'
import paving from '$lib/images/boards/dry-paving.webp'
import smooth from '$lib/images/boards/dry-smooth.webp'

// A trial of the stone walls-and-water design, chosen from the page's address:
// ?board=earth|limestone|sandstone|granite&gate=notch|weir|culvert|spout&water=plain|line
// &dry=cracked|paving|smooth, and how strongly each texture shows, 0 to 1:
// &dryLevel=0.3&boardLevel=0.3, and the cracked earth's colour:
// &earth=clay|pale|terracotta|ochre|grey, and the grit a wall pushes out as it seats in its slot:
// &grit=dust|ring|none, the cards' border: &rim=raised|flat, the table under the board:
// &table=earth|cracked|columns|mosaiko|grove|forest|hillside, where the cracked table is drawn:
// &ground=page|board, how strongly it shows: &tableLevel=0.3, and where the pipes lie:
// &pipes=apart|close. To be removed once one is chosen.

const BOARDS = ['earth', 'limestone', 'sandstone', 'granite'] as const
type Board = (typeof BOARDS)[number]
const GATES = ['notch', 'weir', 'culvert', 'spout'] as const
const WATERS = ['plain', 'line'] as const
const DRIES = ['cracked', 'paving', 'smooth'] as const
const GRITS = ['dust', 'ring', 'none'] as const
const RIMS = ['raised', 'flat'] as const
const GROUNDS = ['page', 'board'] as const
const PIPE_LAYOUTS = ['apart', 'close'] as const
const TABLES = ['earth', 'cracked', 'columns', 'mosaiko', 'grove', 'forest', 'hillside'] as const

function pick<T extends string>(value: string | null, options: readonly T[], fallback: T): T {
    return options.find((option) => option === value) ?? fallback
}

const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)
const board: Board = pick(params.get('board'), BOARDS, 'earth')
const gate = pick(params.get('gate'), GATES, 'notch')
const water = pick(params.get('water'), WATERS, 'line')
const dry = pick(params.get('dry'), DRIES, 'cracked')
const DRY_TEXTURE: Record<(typeof DRIES)[number], string> = { cracked, paving, smooth }
// Each dry ground's own colour, the average of its texture, under its figure.
const EARTH_NAMES = ['clay', 'pale', 'terracotta', 'ochre', 'grey'] as const
const EARTHS: Record<(typeof EARTH_NAMES)[number], string> = {
    clay: '#d3bf9b',
    pale: '#ddd6c7',
    terracotta: '#d0a284',
    ochre: '#d8ba80',
    grey: '#c3bbae'
}
const earth = pick(params.get('earth'), EARTH_NAMES, 'pale')
const DRY_BASE: Record<(typeof DRIES)[number], string> = {
    cracked: EARTHS[earth],
    paving: '#d0c8ba',
    smooth: '#d9d1c2'
}

function seconds(name: string): number | undefined {
    const value = Number(params.get(name) ?? Number.NaN)
    return Number.isFinite(value) && value > 0 ? value : undefined
}

function level(name: string, fallback: number): number {
    const value = Number(params.get(name) ?? Number.NaN)
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback
}
const GATE_SHAPE: Record<(typeof GATES)[number], string> = {
    notch: 'gate',
    weir: 'gateWeir',
    culvert: 'gateCulvert',
    spout: 'gateSpout'
}

const TEXTURE: Record<Board, string> = { earth: cracked, limestone, sandstone, granite }

export const TRIAL = {
    board,
    texture: TEXTURE[board],
    // A gate's look: its shape, and whether it faces out of one of the board's six sides rather
    // than lying one of three ways.
    gateShape: GATE_SHAPE[gate],
    gateFaces: gate === 'spout',
    water,
    dry: DRY_TEXTURE[dry],
    dryBase: DRY_BASE[dry],
    dryLevel: level('dryLevel', 0.3),
    // The earth board is the dry ground itself: its cracks as strong as a dry region's.
    boardLevel: level('boardLevel', board === 'earth' ? level('dryLevel', 0.3) : 0.35),
    // On the earth board a region its gates share is left as the bare ground it already is.
    drawDry: board !== 'earth',
    grit: pick(params.get('grit'), GRITS, 'dust'),
    // The player's colour round the card: standing up round the plate as a rim ('raised'), or
    // flat ('flat').
    rim: pick(params.get('rim'), RIMS, 'raised'),
    // The stone table under the board: the board's own pale earth ('earth'), or what lies
    // round it: the cracked basin running on, columnar basalt, a Minoan mosaiko floor, an olive
    // grove, a forest, or a hillside mapped in contours.
    table: pick(params.get('table'), TABLES, 'cracked'),
    // The cracked table behind the whole page, scrolling with the board ('page'), or drawn round
    // the board itself, zooming with it and fading into the plain table ('board').
    ground: pick(params.get('ground'), GROUNDS, 'page'),
    // The pipes round the board: on the table round the mat's foot, a feed climbing the mat's
    // margin to each gate ('apart'), or a slimmer main lying on the mat just behind the edge's
    // hubs, a short level stub into each notch ('close').
    pipes: pick(params.get('pipes'), PIPE_LAYOUTS, 'apart'),
    // How strongly the cracked table's figure shows over its colour, 0 to 1: &tableLevel=0.3.
    tableLevel: level('tableLevel', 0.3),
    // How long a region takes to fill once its last stick lands, in seconds: &fill=1.25.
    fill: seconds('fill')
}
