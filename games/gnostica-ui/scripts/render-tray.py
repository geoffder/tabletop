"""Renders the ground of the hand's tray to src/lib/images, a tile that repeats both ways.

    python3 games/gnostica-ui/scripts/render-tray.py
"""

import sys
from pathlib import Path

import numpy as np

TITLE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(TITLE.parent.parent / 'libs/card-territory-ui/scripts'))
from tiles import PX, layered, mix, save, smooth  # noqa: E402

IMAGES = TITLE / 'src/lib/images'
WIDE, TALL = 384, 204
H, W = TALL * PX, WIDE * PX


def warped(field, dx, dy):
    """`field` read from places shifted by dx, dy CSS pixels."""
    y = (np.arange(H)[:, None] + dy * PX).round().astype(int) % H
    x = (np.arange(W)[None, :] + dx * PX).round().astype(int) % W
    return field[y, x]


def lapis():
    """Lapis lazuli: deep blue, clouded, flecked with gold."""
    bend = lambda seed, size: 2 * layered(H, W, size, 3, seed) - 1
    body = warped(layered(H, W, 46, 6, 3), 38 * bend(11, 60), 30 * bend(21, 60))
    fine = layered(H, W, 5, 4, 31)
    t = np.clip((body - 0.5) * 1.9 + 0.42 + 0.7 * (fine - 0.5), 0, 1)
    colour = mix((12, 17, 52), (31, 48, 118), t)
    colour = colour + mix((0, 0, 0), (20, 26, 40), smooth(0.6, 1.2, t))
    # Calcite, in broken veins; then pyrite, strewn thickest by them.
    vein = np.abs(warped(layered(H, W, 80, 4, 41), 26 * bend(51, 34), 22 * bend(61, 34)) - 0.5)
    broken = smooth(0.48, 0.64, layered(H, W, 34, 3, 71))
    calcite = (1 - smooth(0.0, 0.02, vein)) * broken * (0.35 + 0.65 * fine)
    colour = mix(colour, (150, 164, 205), 0.2 * calcite)
    rng = np.random.default_rng(81)
    near = smooth(0.42, 0.62, layered(H, W, 40, 3, 91)) + 1.4 * (1 - smooth(0, 0.05, vein)) * broken
    gold, shine = np.zeros((H, W)), np.zeros((H, W))
    for _ in range(4200):
        x, y = rng.uniform(0, W), rng.uniform(0, H)
        if rng.random() > 0.05 + 0.4 * near[int(y), int(x)]:
            continue
        r = 0.7 + 1.9 * rng.random() ** 4
        px, py = np.arange(int(x - 5), int(x + 6)), np.arange(int(y - 5), int(y + 6))
        a, sq = rng.uniform(0, np.pi), rng.uniform(0.5, 1)
        u, v = np.meshgrid(px - x, py - y)
        d = np.hypot(u * np.cos(a) + v * np.sin(a), (v * np.cos(a) - u * np.sin(a)) / sq)
        at = np.ix_(py % H, px % W)
        gold[at] = np.maximum(gold[at], np.clip(r - d + 0.5, 0, 1))
        shine[at] = np.where(d < r + 1, rng.uniform(0.55, 1.1), shine[at])
    return mix(colour, np.array((226, 186, 96)) * shine[..., None], gold * 0.9)


if __name__ == '__main__':
    save(lapis(), IMAGES / 'tray-ground.webp')
