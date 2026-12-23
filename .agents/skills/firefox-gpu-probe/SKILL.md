---
name: firefox-gpu-probe
description: Capture a game UI as desktop Firefox draws it on the GPU, to find the cause of blur, soft art or misdrawing that headless screenshots miss. Use when a desktop Firefox user reports blurry or misdrawn cards, images, text or pieces.
---

# Firefox GPU probe

Desktop Firefox composites on the GPU (WebRender). Headless Playwright Firefox and Playwright's own screenshots draw in software, so a GPU-only fault looks fine in them. The probe sees what the user sees. [`probe.mjs`](probe.mjs) opens a headed Firefox on the user's X display, captures the window from the screen, crops it to one element, and scores each crop's **sharpness**: the variance of its Laplacian, where higher means sharper.

## Running it

- **Run it on the host** (teevee), not in the devcontainer: it needs `DISPLAY=:0`, `xdotool`, ImageMagick's `import`, `python3` with PIL and numpy, and Playwright's Firefox, all of which are on the host.
- **Run it from the game UI package directory** in the host checkout, so that `@playwright/test` resolves from its `node_modules`.
- **Point it at the dev server** by the container's address: `docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' tabletop-tabletop-1`. The harness must be bound to `0.0.0.0`.
- **Write the output** to `tmp/<topic>/` in the main checkout, which is `/workspace/tmp` in the container.
- **Tell the user before you start.** A Firefox window opens on their screen for as long as the probe runs.

The head of `probe.mjs` gives its options. In short, `--target` is the selector to crop to, and `--scenario` is a Scenarios menu entry to open. `--variants` is a JSON map of name to extra CSS. `--setup` is a module that drives the page into the state to capture, such as hovering a card.

## Steps

1. **Reproduce.** Capture the reported region as-is, together with a reference variant that should be sharp, such as the same element unrotated (`--tilt: 0deg !important`). Done when the as-is crop shows the fault the user reported, and the reference crop does not. Judge this by eye: a reference with different geometry, such as straight edges, scores higher for that reason alone.
2. **Isolate.** Write one variant per suspect property, each changing one thing (see [Known causes](#known-causes)), and run them all in one probe. Scores compare fairly only between variants of the same geometry. Done when one variant scores clearly above as-is and its crop looks as sharp as the reference. Check the winner by eye as well, because aliasing also scores high, as `image-rendering: crisp-edges` does on a photo.
3. **Fix and confirm.** Make the winning change in the source, with a comment that names the Firefox behaviour, and capture as-is again. Done when the as-is score matches the winning variant's score.

## Known causes

- **A rounded clip or a filter on a rotated element.** Firefox draws the element flat, then turns the picture, which blurs everything in it. The rounded clip is `border-radius` with an `<svg>`'s default `overflow: hidden`. Set `overflow: visible`, and use `box-shadow` rather than a `drop-shadow` filter (Gnostica's `HandCard.svelte`).
- **A rotated raster image.** Under the default `image-rendering: auto`, Firefox samples a rotated `<image>` coarsely and the art comes out soft. `image-rendering: smooth` draws it nearly as sharp as an unrotated image. Chrome and Safari ignore this value.
- **Ruled out for tilted cards:** `will-change`, `translateZ(0)` and `backface-visibility` made no difference.
