---
name: game-performance
description: Find and fix what makes a game UI slow on a phone without chasing a misdiagnosis — known culprits swept first, whole layers knocked out in a fair A/B, a fix tried in the page before it is built. Use when a title stutters, opens slowly or lags on a move, when a readiness review's phone-rendering gate fails, or before claiming a performance change helped.
---

# Game performance

A slow game is nearly always one of a handful of known costs. Time goes to waste in guessing at
exotic causes, reading a profile that blames whoever touched the page first, or comparing runs
that differ in more than the one thing under test. Tak lost most of a session that way: hours on
a "first frame" theory that came from comparing pages with and without an injected style tag,
while the cost was its coordinate labels all along, and the blurs left on its cards were a known
WebKit cost already written down in `new-game`.

The measuring tools live in the `new-game` skill: [`perf.mjs`](../new-game/scripts/perf.mjs)
(frame timings and profiles on a phone stand-in) and the lessons in
[`references/performance.md`](../new-game/references/performance.md). Gate 16 of the readiness
review uses `tools/webkit-probe` (memory and repaint) and the rules in `docs/phone-rendering.md`.
[`scripts/ab.sh`](scripts/ab.sh) runs the A/B below.

## Steps

1. **Pin down what was slow.** Ask, or find from the user's words: which device and browser,
   which action (opening, a placement, a move landing, an Undo, a view switch), which position.
   Reach that position in a harness scenario; add one if none fits (`add-harness-scenario`). Done
   when one command reproduces the slow action, in WebKit when the user's device is an iPhone.

2. **Sweep the known culprits before measuring anything.** Read the title's components and CSS
   against this list, and note each hit with its file and line:
   - a blur drawn live: `filter: blur`, `drop-shadow()`, SVG `feGaussianBlur`, a `box-shadow` or
     `text-shadow` with a blur radius, `backdrop-filter`, on anything that moves or sits over what
     moves;
   - a mask, a clip or an opacity fade the size of the board rather than of one piece;
   - SVG images (`<image href="*.svg">`) or rich live drawings in motion;
   - text inside the zoomed board (SVG or HTML) that is redrawn whenever the board changes;
   - many elements per piece or per mark (count `svg *`), GSAP `matrix()` on moving nodes,
     sizes read in attachments.
   Done when every hit is listed. These are known costs: fix them by the known means
   (`performance.md`, `docs/phone-rendering.md`; a blur becomes a gradient shape, offset copies
   or a pre-rendered image) without first proving each one.

3. **Knock out whole layers in a fair A/B.** Hide one layer at a time with injected CSS
   (`display: none` on the labels, the shadows, the marks, the cards, the panel; `filter: none`
   and `box-shadow: none` everywhere) and time the slow action against a baseline that is the
   same page with a no-op rule injected. Every run, baseline included, gets one injected style
   tag: WebKit's first frame of a move changed with whether the page had one, and that alone
   produced Tak's false lead. Three runs or more per variant, worst frame per action. Done when
   one layer (or none) accounts for the cost: a gap larger than the spread between runs.

4. **Try the fix in the page before building it.** Swap the guilty layer for the cheaper drawing
   from an `eval` (text for paths, a blur for an image, many elements for one), measure it the same
   way, and keep it only if it wins. Tak replaced its labels' text by glyph paths from a page
   script first. Done when the swap's numbers beat the baseline and match the knock-out's.

5. **Build it, then measure against the same baseline.** Match the look by pixels, not by eye: a
   3× screenshot diff (`magick compare -metric AE -fuzz 1%`, or mean level difference) of old and
   new. Done when the numbers hold, the pixels match, and the user has seen any visible change.

## Stop rules

- Two hypotheses in a row that the numbers did not bear out: go back to step 3, do not form a
  third.
- Never act on a profile's blame alone: a forced style or layout pass is charged to whichever
  code first reads a size. Remove the suspect and time it (`performance.md`, *The profile blames
  the first reader*).
- A change smaller than the spread between runs is no change. Say so and leave it out (Tak's
  panel shadow measured no difference and stayed).
- Report what was measured, what was cut, what is left and whose code it is, with the numbers.

## Lessons

- **Text in the board costs every frame it changes.** Tak's coordinate labels (14 SVG `<text>`)
  cost WebKit 35–40 ms of every move's landing frame; HTML text in the zoomed wrapper cost the
  same. Drawn as paths from the font's outlines (a script with fontTools writes one path per
  character, `games/tak-ui/scripts/label-glyphs.py`), tall-stack landings, placements and Undo
  frames fell by a third to a half.
- **A pre-rendered shadow matches only with the right blur.** CSS `drop-shadow(x y r)` and an
  SVG `feGaussianBlur` take r as the standard deviation; `box-shadow` and `text-shadow` take a
  blur radius of twice it. Render the image with the matching σ and diff it against the live
  version (Tak: within a quarter of a level).
- **A pre-rendered nine-slice replaces a framed card's blurred shadow** (Tak's frames:
  `scripts/render-bands.mjs`, `.tak-frame::before`), WebKit landing frames 106–115 to 83–90 ms.
- **A generated module must survive prettier.** Write it as prettier would, so a rerun of the
  script reproduces the committed file byte for byte; check with a rerun and `diff`.
