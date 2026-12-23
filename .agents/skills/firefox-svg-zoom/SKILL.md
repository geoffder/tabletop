---
name: firefox-svg-zoom
description: Place SVG pictures and pieces so Firefox draws them on the same pixels as Chromium under the board's CSS zoom (`renderAtViewScale`). Use when writing an SVG `transform`, `matrix()` or stretched `<image>` in a zoomed board, or when something in Firefox sits a few pixels off, jumps as a motion ends, or shifts when the board repaints or a zoom settles.
---

# SVG under CSS zoom in Firefox

With `renderAtViewScale`, `ScalingWrapper` moves the board by a CSS transform while a zoom or
pan is under way, then lays it out again with CSS `zoom` once the view **settles**. Firefox
rounds SVG geometry where Chromium and WebKit draw it exactly, most of all under that zoom, and
the error comes and goes with each repaint. Three times so far it put part of a board a few
pixels off:

| Title                     | What the player saw                                                                                       | Cause                                                                                    | Fix                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| GIPF titles, Ponte        | moving pieces spread apart; board pictures off the grid                                                   | Firefox 140 leaves a `matrix()`'s offset (`e f`) out of the zoom                         | offsets in `translate()`, never in `matrix()`                           |
| Tak                       | the capstone shifted a fraction of a pixel as its bounce ended, perspective view only                     | per-row piece scale: moving frames drawn at fractional pixels, snapped at rest           | one piece scale for the whole board                                     |
| Ponte (2026-12-16)        | the near wall's face ended ~4 px short of the coping at the bottom-right corner, sliding in and out as tiles were placed; right while zooming, wrong once the zoom settled | each board picture laid out as a 1×1 `<image>` stretched ~700× by a `matrix()`           | lay each picture out at about its pixel size and divide the matrix by it |

The **signature**: right while moving, wrong at rest; shifts when something unrelated repaints
(a tile placed elsewhere, a zoom settling); seen only in Firefox.

## Rules for every transform in a zoomed board

Apply all three to each `transform`, `matrix()` and stretched `<image>` the board draws, and to
every node an animator moves.

1. **Offsets go in `translate()`.** Write `translate(x y) matrix(a b c d 0 0)`, never
   `matrix(a b c d e f)` with a non-zero offset. GSAP writes an SVG node's `x`, `y` and `scale` as
   `matrix()`, so animated nodes move through a pose object that writes `translate() scale()`
   itself: `new-game` skill, `references/animation-lessons.md`, *Move SVG through a pose*, and its
   `motion.spec.ts`, which fails on any `matrix(` with an offset.
2. **Lay pictures out near their natural size.** An `<image>` with `width="1" height="1"` and a
   matrix carrying the whole stretch turns any rounding Firefox applies in the image's own units
   into pixels times the stretch: a hundredth of a unit is 7 px at 700×. Give the image its pixel
   size (or its extent at the looks' pixels per square) and divide the matrix's columns by it, so
   the matrix scales by about 1 and a rounding stays under a pixel. Write the divided matrix with
   6 decimals; 3 decimals of a value near 1 is itself up to a pixel off across 1000 px. Ponte's
   `board/boardShapes.ts`, `placed()` (`LOOK_PX`), is the worked example.
3. **One scale for pieces that move.** A scale that varies with board position (perspective
   pieces shrinking row by row) makes Firefox draw moving frames at fractional pixels and snap
   them at rest. Tak tried per-row and stepped sizes; only one piece size for the whole board
   (board, positions, labels and road still in perspective) removed the settle jump.

Done when a search of the UI package finds no `width="1"` / `height="1"` stretched images, no
`matrix(` with a non-zero offset in markup or code, and no position-dependent scale on a node
that moves:

```bash
rg -n 'width="1"|height="1"|matrix\(' games/<slug>-ui/src
```

## Checking in Firefox

- **Headless Firefox can miss it.** Playwright's Firefox draws headless in software; players'
  Firefox draws with the GPU. Tak's settle jump showed headless: track the moving piece's
  darkness-weighted centroid over screenshots taken with GSAP slowed 5×, and print each change
  of position. Ponte's corner did not show headless at any window size, scale or placement, only
  in the user's Firefox at 100%. A clean headless run does not clear a report: apply the rules
  above to the code it points at, then ask the user to check in their browser.
- **Compare pixels, not boxes.** `getBoundingClientRect()` of a stretched `<image>` in Firefox
  came out ~5 px wider than Chromium's while drawing correctly, and matched while drawing wrongly.
  Crop the screenshot where the parts should meet (zoomed 3× with nearest-neighbour) and look.
- **Reproduce the user's path.** Place pieces and zoom in and out (the zoom buttons, then wait
  past the settle) between shots: the settle is when Firefox lays the board out again under the
  new zoom, and the error appears or changes there.
- **A minimal page settles a guess.** [`scripts/zoom-probe.html`](scripts/zoom-probe.html) puts
  squares under `zoom: 0.5` by five kinds of transform against a guide line;
  [`scripts/zoom-probe.mjs`](scripts/zoom-probe.mjs) shoots it (or a copy with the transform in
  question added) in Firefox and Chromium. Run it inside the devcontainer from a title's UI
  package, so Playwright resolves.
- **Older Firefox still matters.** The `matrix()` offset is fixed in Playwright's Firefox 157
  (2026-12-16) and was there in 140, the ESR many players keep. To probe an old release, install
  the Playwright version that shipped it in a scratch folder (`npm i playwright@1.54` gave Firefox
  140, then `npx playwright install firefox`) and run the probe from there.
