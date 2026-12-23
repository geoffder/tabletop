---
name: sdf-culling
description: Speed up a ray-marched (signed distance field) look render without changing a pixel, by bounding its costly parts and leaving out any that cannot be nearest. Use when a title's render-looks run takes minutes, when a piece's field grows costly with detail, or before trading render quality for speed.
---

# SDF culling

A lit piece drawn by ray marching (`new-game` skill, `references/tilted-view.md`, *Lit pieces*)
evaluates its whole field at every step of every ray, and again for each normal, shadow and
occlusion sample. A figure built from many parts (body, hands, bow, quiver, cords) pays for
every part at every point, though nearly all of them lie far from it. Amazons' archer cost
5.6 µs a point this way, and her looks took 10 minutes to render.

**Exact culling** leaves a part out only where it cannot be the nearest. Each costly part gets a
cheap lower bound, and the field skips the part when that bound already lies beyond the nearest
distance found so far. The field then returns the very same numbers, bit for bit. Checking that
takes seconds, not a re-render judged by eye. The archer's field went 3.3× faster with not one
pixel changed.
Her full `render-looks` run went from about 10 minutes to 4, and every image file came out
byte-identical.

## 1. Snapshot the field

Before you edit anything, copy the art folder as it is to `/workspace/tmp/<game>/culling/ref/`.
This copy is the reference every check compares against.

## 2. Profile on the points a render evaluates

Random points mostly fall far from the piece. The cost lies in the points a render actually
asks for, which crowd round the surface. To see what those points cost:

- Wrap the field so it records every few points during a small render (40 px a square,
  supersample 1). Then time each part over the recorded points. To call the parts, export them
  from a copy of the module.
- Or take a CPU profile of a small render. Bundle the bench with [`scripts/bench.sh`](scripts/bench.sh)
  and run `node --cpu-prof` on the bundle.
- Run every timing through `bench.sh`. It compiles with plain esbuild, as Vite does for the
  `/looks` page. Under tsx, keepNames wraps each closure in a naming call, which inflated the
  archer's times by 8%.

Rank the parts by their cost times how often they are evaluated. For the archer, the quiver,
its cord and the hands were each about 1.7 µs, and the bow's 20 limb segments were costlier than
they looked. The bow's own bounding box covered her face, so they ran at every point near her
head.

## 3. Bound each costly part

A **bound** is a number that the part's function never goes below. Compare it with what the
function returns, not with the true distance. Many parts return less than the true distance:
folds scaled by 0.55, curls by 0.7, blades taken as the max of two slabs.

- **A capsule round the part, halved.** Make it with `boundOf(a, b, balls)`, where `balls` are
  the part's own points, each with how far the part reaches round it. Add room for blends
  (0.005 squares). The bound is half the distance to the capsule. The half covers every
  distance-shortening factor the archer used.
- **Build the balls from the constants the part draws with.** Move literals out into named
  constants first, such as `BOW_PALM`, `BOW_FINGERS` and `BOW_THUMB`. The part and its bound then
  read the same numbers, and the bound moves when the design changes.
- **Derive an exact bound where the shape gives one.**
  - A turned (lathe) part ends at its top, so it returns at least `p.z − top`.
  - A layer laid over a body at offset `c`, whose folds go no deeper than `F`, returns at least
    `min(0.55 · (body − c − F), body − hem)`.

  Such bounds need no halving.
- **Make the segment-distance helper handle a segment of length zero.** Otherwise a ball's bound
  divides 0 by 0. The bound becomes NaN, every comparison with it is false, and the part is
  always skipped. The archer's brooch went missing this way.
- **Write bound checks as plain arithmetic, without allocating vectors.** Allocations sent 10% of
  the archer's time to the garbage collector.

## 4. Cull only where the result cannot change

Keep a running **nearest**: the least of the terms already computed. Any computed term of the
field's final `min` is an upper bound on the field's result, and so is a `smin` term, which is
never above the plain `min`. Test the cheap parts that are usually near first, so that nearest
is small by the time the costly parts are tested. The allowed cases:

| The part `X` sits in | Leave `X` out when | Why it is exact |
| --- | --- | --- |
| `min(a, X)` | bound(X) > a | `min` returns `a` exactly. |
| the final `min` (any material) | bound(X) > nearest | `X` cannot be the least, so the material chosen does not change either. |
| `smin(X, b, k)`, with `X` first | bound(X) > b + k + 1e-9 | The blend weight `h` is exactly 0, so `smin` returns `b`. |
| `smin(a, X, k)`, with `X` second | never `X` alone. Leave out the whole term when min(a, bound(X)) − k/4 > nearest | With `h` = 1, `smin` computes `X + (a − X)`, which rounding can move off `a`. `smin` is at least the `min` less k/4. |

- **A part that branches inside**, such as the bow's limbs, string and arrow, takes `nearest` as
  an argument and bounds each branch on its own.
- **An early return already in a part is part of the field.** The bow's box returns `outside` as
  the distance, so it keeps doing that.
- **Leave out only what the table allows.** Looser march steps, fewer shadow steps or a coarser
  normal change pixels. That is a quality trade, and the user decides it.

## 5. Verify, bit for bit

1. Copy [`scripts/compare-fields.ts`](scripts/compare-fields.ts) next to `ref/`. Fill in its four
   marked lines and run it with `bench.sh`. It checks:
   - 2,000,000 random points;
   - every point that small renders in each heading and view evaluate;
   - one raster rendered with each field.

   Distances, materials and raster bytes must all match exactly, and it exits non-zero
   otherwise. The random points alone are not enough: the archer's missing brooch passed them
   and failed on the render points.
2. Rerun `pnpm run render-looks` against the harness. `git status` must show no image or look
   table changed: identical pixels encode to identical WebP bytes in the same Chromium. Report
   the run's time beside the time before.
