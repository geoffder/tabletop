# Gnostica phone measurements

Measured with `tools/webkit-probe` (Playwright WebKit, 390×664 at 3x, the dev harness) on 2026-12-19. Memory is the web process over a blank page; the dev harness alone adds about 270 MB.

| Scenario and step                           | Memory at rest | Peak    | Board repaint | Longest frame               |
| ------------------------------------------- | -------------- | ------- | ------------- | --------------------------- |
| Middle game, open                           | +495 MB        | +508 MB | 32 ms         |                             |
| Middle game, discard two and draw two       | +496 MB        | +549 MB | 32 ms         | 123 ms (was 376 ms), 3 > 50 |
| Shortcuts, open                             | +452 MB        | +457 MB | 32 ms         |                             |
| Shortcuts, Death's sword destroys a pyramid | +472 MB        | +489 MB | 32 ms         | 68 ms (was 159 ms), 1 > 50  |

A repaint of two frames (about 33 ms) is the floor: the board draws nothing extra at rest.

- **Card art decodes off the frame.** A card's art, a 400×686 WebP, was decoded in the frame that first painted it, so a draw stalled for 0.4 s as the drawn cards flew in. `CardDrawing` gives its image `decoding="async"`; a card's face fills in a moment after it appears instead.
- **Nothing loops.** No animation runs while the table is at rest: a looping animation repaints its area every frame. The challenge's card and banner are still.
- The draw's remaining long frame is the state change's own render, not the card flights or the player cards (hiding either changes nothing).
