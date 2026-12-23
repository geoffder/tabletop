// Checks a culled field against the field it replaces, bit for bit, and times them. Copy into
// /workspace/tmp/<game>/culling/ next to `ref/` (the art folder as it was before culling) and
// fill in the four marked lines for the title. Run with bench.sh.
//
//   1. Random points through the piece's box: distance and material must match exactly.
//   2. Every point a render evaluates (marching, normals, shadows, occlusion), in each view and
//      heading: these crowd round the surface, where a wrong bound shows. A brooch whose bound
//      came out NaN passed 2,000,000 random points and failed here.
//   3. One render with each field: the rasters must match byte for byte; the times give the
//      speed-up.
import * as ref from './ref/amazonDesigns.ts' // FILL: the piece module as it was
import * as cur from '/workspace/.worktrees/amazons/games/amazons-ui/src/lib/board/art/amazonDesigns.ts' // FILL: as it is
import { renderPiece, type Field, type Material } from './ref/pieceLight.ts' // FILL: the renderer

// FILL: the piece's field facing each heading, its reach and height in the renderer's units.
const fieldOf = (lib: typeof ref, heading: number): Field =>
    lib.facing(lib.ARCHER, (heading * Math.PI) / 4).field
const HEADINGS = 8
const { radius, top } = ref.ARCHER

const material: Material = {
    albedo: [0.5, 0.5, 0.5],
    wrap: 0.2,
    specular: 0.2,
    shininess: 20,
    reflect: 0.1,
    metal: false,
    mottle: 0.1
}
const materials = [material, material, material, material]
let differences = 0
const same = (where: string, a: ReturnType<Field>, b: ReturnType<Field>, p: unknown) => {
    if (a.distance === b.distance && a.material === b.material) return
    if (differences++ < 10) console.log('DIFFERENT', where, p, a, b)
}

let seed = 12345
const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
const RANDOM = Number(process.env.N ?? 2_000_000)
for (let i = 0; i < RANDOM; i++) {
    const heading = i % HEADINGS
    const p = { x: (random() - 0.5) * 2 * radius, y: (random() - 0.5) * 2 * radius, z: random() * top }
    same(`random, heading ${heading}`, fieldOf(ref, heading)(p), fieldOf(cur, heading)(p), p)
}
console.log(`random points: ${RANDOM}, differences: ${differences}`)

let evaluated = 0
for (let heading = 0; heading < HEADINGS; heading++) {
    const a = fieldOf(ref, heading)
    const b = fieldOf(cur, heading)
    for (const tilt of [0.8, 1]) {
        const field: Field = (p) => {
            evaluated++
            const hit = a(p)
            same(`render, heading ${heading} tilt ${tilt}`, hit, b(p), p)
            return hit
        }
        renderPiece({ field, materials, camera: { tilt }, pixels: 40, radius, top, supersample: 1 })
    }
}
console.log(`render points: ${evaluated}, differences: ${differences}`)

const PIXELS = Number(process.env.PX ?? 60)
const timed = (lib: typeof ref) => {
    const start = performance.now()
    const raster = renderPiece({
        field: fieldOf(lib, 1),
        materials,
        camera: { tilt: 0.8 },
        pixels: PIXELS,
        radius,
        top,
        supersample: 2
    })
    return { ms: performance.now() - start, rgba: raster.rgba }
}
const before = timed(ref)
const after = timed(cur)
const bytes = before.rgba.filter((value, i) => value !== after.rgba[i]).length
console.log(
    `render: ${before.ms.toFixed(0)} ms before, ${after.ms.toFixed(0)} ms after ` +
        `(${(before.ms / after.ms).toFixed(2)}x), differing bytes ${bytes} of ${before.rgba.length}`
)
process.exitCode = differences === 0 && bytes === 0 ? 0 : 1
