# Archer skirt: shadow streaks

Working notes for the `amazons` branch. They are not for the pull request.

## What shows

Design B, the Mattei archer, has an artefact on her skirt. At heading 4, in large close-ups on the looks page (`?headings=B15&close=600&color=white&turns=4`), wood-grain streaks and a dark dot show in one back-left skirt pleat, just below the overfold.

- **When seen:** 2026-12-15, at e74d5dddf.
- **Not new:** the streaks are also in renders from earlier drape rounds, so the drape work did not cause them.

The streaks are deliberately left unfixed. At board size the patch is a few pixels and the grain is finer than a pixel. Revisit only if it shows in play.

## Cause

The streaks come from `softShadow` in `src/lib/board/art/pieceLight.ts`:

- With shadows disabled (`softShadow` returning 1), the streaks vanish.
- Changing the shadow step size changes the pattern.

So the streaks are banding where the fixed steps of a shadow ray fall, on a ray that grazes some occluder.

## Tried, failed and reverted

| Change                                                                                          | Result                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Smaller minimum step: `clamp(h * 0.6, 0.003, 0.1)` with 64 iterations                           | Finer hatching, not gone                                                                                                                                    |
| Minimum step 0.0015 with 80 iterations                                                          | Barely better; a three-heading render took 17 minutes                                                                                                       |
| Ray start jittered per point by a position hash (`0.01 + 0.008 * hash`)                         | The grain became speckle                                                                                                                                    |
| Ray start 0.01 → 0.025                                                                          | No change                                                                                                                                                   |
| Iterations 28 → 96                                                                              | No change                                                                                                                                                   |
| Quilez "improved" soft shadow (closest approach estimated between samples)                      | Grain over the whole skirt and overfold. It assumes exact distances; the fold and pleat fields are not exact (lathe folds scaled 0.55, the drape's squash). |
| Hair curls faded out just off the hair's surface                                                | No change                                                                                                                                                   |
| `matteiArcher` bounding pillar widened from radius 0.34, margin 0.05 to radius 0.42, margin 0.1 | No change                                                                                                                                                   |

The hair and pillar changes came from a vitest probe that traced shadow rays from skirt points and reported where each passed nearest the figure. The probe sampled skirt points away from the streaks. It named the hair, then the bow tip; both were false leads.

## Where to start next time

The grazed occluder is probably the overfold's pleated hem (`chitonFold`, at world z ≈ 0.47), which hangs directly above the patch. This is not confirmed. The steps:

1. **Confirm the occluder.** Map the streak pixels back to their own surface points: the camera ray for those pixels at heading 4, not a scan around the skirt. Trace shadow rays from those points to find what they graze.
2. **Fix that part's distance.** Make it accurate, or leave it out of shadow rays. Don't tune `softShadow` again.
