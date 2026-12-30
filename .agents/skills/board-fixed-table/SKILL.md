---
name: board-fixed-table
description: Lay a game's table (a texture or scene under the board, such as a plain, felt or wood) fixed to the board, so it keeps its spot under the board through zoom, pan, full screen and page scroll. Use when a table should move with the board, or a table slides, trails or jiggles against the board.
---

# A table fixed to the board

A **fixed table** keeps every spot of its texture under the same spot of the board: it scales with the board's zoom, follows its pans, and rides along when the page scrolls, as if the board were set on it. Alien City lays one: `games/alien-city-ui/src/lib/components/tableView.ts`, attached to the board's `<svg>` in `Board.svelte` (on the `alien-city` branch until Alien City merges). Start from it.

## Where the table is drawn

The table is a **backdrop**: a `div` at the back of the columns' scroller (`.table-scroller`), scrolling with the columns.

- Prepend it to the scroller, `position: absolute; left: 0; top: 0; z-index: -1; pointer-events: none`, and give the scroller `isolation: isolate` so the backdrop stays behind the columns but inside the scroller's own painting.
- Size it to everything the scroller scrolls, measured with the backdrop collapsed: set its width and height to 0, read `scroller.scrollWidth` and `scrollHeight`, set them. Refit only when the scroller or its columns resize; measuring forces a layout.
- Draw the table as the backdrop's background images: the texture tile, then any light or shade gradients over it.

The scroller's own background, even with `background-attachment: local`, trails the board on an iPhone. Every iPhone browser scrolls ahead of the page's script and reports the scroll afterwards, so a table laid again after each scroll catches up a frame late: the user sees it jiggle at a delay. The backdrop moves in the scroll itself.

Keep the backdrop an ordinary element. Promoting it (`will-change`, a 3D transform) adds a full-board bitmap, which `docs/phone-rendering.md` rules out. Unpromoted, it paints with the content it scrolls with, at the same cost as the scroller's background.

## Laying it under the board

Each time the table is laid, read the board's place and set the backdrop's background to match:

- Read the board's rect with `visualClientRect(svg)` from `@tabletop/frontend-components`; old WebKit leaves the wrapper's CSS zoom out of `getBoundingClientRect`.
- The board's scale on screen is `k = rect.width / viewBox width`. Size the tile `k` times its size in board units, and squash its height by the view's tilt for a tilted board.
- Anchor the tile on a fixed board point, the board's middle: place a corner so that point lies over the same spot of the tile at every scale. Positions are relative to the backdrop's own rect; it already carries the scroll.
- Key the laid values (anchor, tile size, gradient reach) and skip the write when they are unchanged; every write restyles a board-sized background.

## When to lay it again

Lay the table in a microtask, so it lands in the same frame as whatever moved the board:

- a `MutationObserver` on the `style` attribute of every element between the `<svg>` and the scroller, since `ScalingWrapper` zooms and pans by writing a transform every frame; also the `<svg>`'s `viewBox`, for a new view;
- a `ResizeObserver` on the `<svg>`, the scroller and its columns, which also refits the backdrop;
- `resize` on the window;
- `scroll` caught on the scroller in the capture phase, for a column scrolling inside it, skipping the scroller's own scroll, which already carries the backdrop.

Make it one attachment for the board's whole life, reading the current view each time it lays the table: tearing it down for a new view leaves the table bare for a frame. On teardown remove the backdrop and the scroller's `isolation`.

Full screen lifts the board into a modal dialog over the page, out of the scroller's sight. Draw an element in `ScalingWrapper`'s `toolbar` snippet while `expanded` (Alien City's `.full-screen-table` in `GameTable.svelte`), and lay the table on it instead of the backdrop, the same way.

## Checking it is fixed

The table is fixed when the board's anchor, read from the backdrop's background, holds still while the board moves. Sample it between frames (a `setTimeout(0)` from each `requestAnimationFrame`): `(tileX + tileWidth / 2 - (svgRect.left - backdropRect.left)) / svgRect.width`, and the same down. Drive zoom in and out with the buttons and the wheel, a drag pan, a scroll across the columns at phone width, full screen, and the board shifting as the prompt above it changes; the anchor holds to four decimals throughout, in Chromium and WebKit. A video of a pan (Playwright `recordVideo`) checks what was painted: phase-correlate a patch of the board and a patch of the table between frames, and they shift alike.

Playwright's WebKit does not scroll ahead of the script as an iPhone does, so it cannot show the delayed jiggle. The user's iPhone confirms the fix. Measure memory and repaint with `tools/webkit-probe` (`docs/phone-rendering.md`) before and after.
