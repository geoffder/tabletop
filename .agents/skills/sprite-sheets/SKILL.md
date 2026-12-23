---
name: sprite-sheets
description: Pack a title's pre-rendered images (piece looks, shadows, icons) into one sprite sheet and load images so a piece never shows half-drawn. Use when a game UI shows more than a handful of pre-rendered images, when pieces, shadows or icons show blank, late or in part on the hosted site, or when deciding how a title's images are fetched.
---

# Sprite sheets

On the hosted site every image is a fetch of its own across the network, and an SVG `<image>` or
CSS background still on its way draws nothing. The dev harness serves images from disk, so a
title can look perfect there and open half-drawn for players. Volo opened with bare shadows
where its pebbles should be: each look was its own file, 54 in all; the board asked for 48 turning
looks it was not showing at the same moment as the 12 it was; the 6 small shadow files came back
first. A tap seemed to bring a piece back, so a phone also left a look that had arrived
unpainted until something redrew it.

A piece is **whole** when every image it shows (body, shadow, marks) is on screen together. The
work here is keeping every piece whole from the first frame, by how images are packed, asked
for and drawn.

## 1. Choose the packing

- **One sheet** when the looks a board can show at once are a modest set: Volo's 60 looks
  (pebbles in every direction, shadows, turning frames) packed to 2024×2864, 315 KB, against
  355 KB as separate files. One request, one decode, and every look ready at the same moment.
- **Separate files, asked for in order** when the set is large and most of it is rarely shown:
  Homeworlds has 192 looks, 3.4 MB. Its pieces ask for their own look at high priority, the rest
  are fetched at low priority after the table is drawn, the view on show first (`games/homeworlds-ui`,
  `board/lookImages.ts`).
- **Group by what shows together** in between: a sheet per piece kind or per view, each holding
  everything that kind needs (body and shadow on the same sheet).

A sheet decodes whole: its memory is width × height × 4 bytes however few looks show. Volo's
costs about 20 MB more at open on a 3× phone (WebKit, `tools/webkit-probe`), the same after a
flight. Keep each side at or under 4096 px, a common texture limit on phone GPUs; `pack-sheet.mjs`
refuses past that.

## 2. Build the sheet

Render each look as before (`new-game` skill, `references/performance.md`, *Pre-rendering piece
looks*), then pack them with [`scripts/pack-sheet.mjs`](scripts/pack-sheet.mjs):

- `packLooks(looks)` crops each look to its visible pixels, keeps 6 px clear round each so scaling
  bleeds nothing from a neighbour, and fills shelves tallest first up to 2048 px wide.
- `encodeWebp(page, sheet)` encodes it in a Playwright page as lossy WebP with alpha (quality 0.9).
- `lookTable(sheet, { scale })` writes the module the game imports: the sheet's URL imported by
  name (Rolldown leaves an `import.meta.glob` unresolved) and each look's anchor offset, size and
  place on the sheet in board units.

Volo's `scripts/render-looks.mjs` is the worked example. Delete the old per-look files, check the
bundle carries a single sheet asset (`new-game` skill, `scripts/bundle-check.mjs`), and judge
the sheet by the readiness review's image gate like any raster: lossy WebP, alpha used, sized by
the 2.5× rule.

## 3. Show a part

- **In the board's SVG**, a nested `<svg>` is the window: placed and sized as the look, its
  `viewBox` the look's rect on the sheet, `overflow: hidden`, holding one `<image>` of the whole
  sheet. Volo's `components/LookImage.svelte`.
- **A look that changes as it animates** (a piece turning through frames) keeps one window and
  moves it: the animator sets the window's `viewBox`, `x`, `y`, `width` and `height` when the frame
  changes, and puts transforms on a wrapping `<g>`. Volo's `components/TurningLook.svelte` and
  `animators/birdPose.ts`.
- **In HTML** (cards, history icons), a span with the sheet as `background-image`,
  `background-size` the sheet's size at the icon's scale and `background-position` the look's
  negated place. Volo's `components/BirdIcon.svelte`.
- **Bounding boxes include the whole sheet.** A nested `<svg>`'s parent reports the full image in
  `getBBox` and `getBoundingClientRect`, so anything measuring a piece's box, and a Playwright
  `click()` on the piece's centre, goes wrong. Measure and tap a piece's own hit shape
  (`path.hit` in Volo's specs).

## 4. Load so every piece is whole

- **Decode before drawing.** Fetch the sheet with `new Image()` and `decode()`, keep a `$state`
  flag that turns true when it settles, and render looks only under that flag. Turn it true on
  failure too, so a sheet that cannot decode ahead is still drawn as the browser manages. The
  pieces join the board with their pixels already decoded, so adding them is the redraw and no
  late image waits on one. Volo's `board/lookSheet.svelte.ts`; start the load from the board's
  `{@attach}` and from any icon that can show first.
- **Parts that show together come together**: body and shadow in one file, one sheet, or one gate
  that waits for both.
- **Ask for what is on show first.** Preload the rest only after the shown looks are decoded, at
  low priority. A preload fired as the board mounts competes with the looks it needs (Volo's
  turning looks did). Raising `fetchPriority` on an image already queued does not move it in
  Chromium; asking for it again at high priority does (Homeworlds: the 30th of 40 queued looks in
  2.8 s rather than 8.8 s).
- **Stand-ins are the user's call.** Homeworlds draws a piece as vectors until its look arrives,
  which the user accepted; for Volo the user ruled stand-ins (flat or vector) "absolutely
  unacceptable" and wanted the sheet. Ask before adding one, with the sheet as the default.
- **Cache-busting stays the bundle's job**: import the sheet so its URL is hashed, and a new sheet
  is a new URL.

## 5. Check it as players load it

- **Hold the image in the harness.** Route the sheet in a Playwright spec, letting only
  `resourceType() === 'image'` requests wait (the dev server also serves an imported `.webp` as
  a JS module, and holding that breaks the page). Hold it behind a promise the test resolves,
  never a timer, which races a slow open:
  1. open the scenario and wait for the sheet's request;
  2. expect every piece's group and no looks;
  3. resolve the promise and expect every look;
  4. expect one request for the sheet.

  Volo's `tests/looks.spec.ts`.
- **Count requests in every engine**: Chromium, WebKit and Firefox each make one request for the
  sheet.
- **Compare pixels** with the per-file version at desktop and 3× phone: the board should match.
- **Measure memory and frames** with `tools/webkit-probe` before and after, at open and after a
  move, and report the difference.
- **Reproduce hosted** when a player reports blank or partial pieces: the `local-hosted-game`
  skill with production cache headers and a delay on images, as Homeworlds did, shows what the
  harness hides.
