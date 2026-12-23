# Card territory UI

The drawing shared by the card-territory titles (Zarcana, Gnostica, Zark City); the titles keep
their own sessions, prompts and card powers.

- **Pyramids**: their geometry (`board/pyramid.ts`), the tilted and top-down views
  (`board/view.ts`), and every resting look pre-rendered in six colours (`images/looks`,
  `board/looks.ts`), drawn by `Pyramid.svelte` and, small for prompts, `PyramidGlyph.svelte`.
- **The card grid**: card shapes (tarot, playing card, square) laid in a basket weave or a plain
  grid, optionally turned a quarter (`board/geometry.ts`), and the pyramids laid out on each card
  clear of what it shows (`board/slots.ts`, `board/placement.ts`). Titles say what a card's
  pyramids keep off through `PlacementRules.keepOffOn`.
- **The tarot**: the 1909 Rider-Waite-Smith faces (public domain) with their square crops and
  corner numbers, `TarotFace.svelte`, and the shared card back.
- **Hands**: the fan's outline, dragging cards to reorder and the order kept per game.
- **Board fitting**: `board/boardFit.ts` eases the board to a new fit.

The pyramid looks are rendered by Gnostica's `scripts/render-looks.mjs`; rerun it after changing
how a pyramid is drawn.
