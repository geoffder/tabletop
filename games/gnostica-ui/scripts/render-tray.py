"""Renders the ground of the hand's tray to src/lib/images, a tile that repeats both ways.

    python3 games/gnostica-ui/scripts/render-tray.py
"""

import sys
from pathlib import Path

import numpy as np

TITLE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(TITLE.parent.parent / 'libs/card-territory-ui/scripts'))
from tiles import layered, mix, save, smooth  # noqa: E402

IMAGES = TITLE / 'src/lib/images'
WIDE, TALL = 384, 204
# Pixels to each CSS pixel: the image's, and those of the grid the flecks were strewn on. Strewn
# on the image's own they would fall elsewhere, some large ones new and others gone.
DRAWN, STREWN = 2.5, 3


def ground(px):
    """The clouded blue with its veins, and how thickly gold is strewn over it."""
    height, width = int(TALL * px), int(WIDE * px)

    def noise(size, octaves, seed):
        return layered(height, width, size, octaves, seed, px)

    def warped(field, dx, dy):
        """`field` read from places shifted by dx, dy CSS pixels."""
        y = (np.arange(height)[:, None] + dy * px).round().astype(int) % height
        x = (np.arange(width)[None, :] + dx * px).round().astype(int) % width
        return field[y, x]

    def bend(size, seed):
        return 2 * noise(size, 3, seed) - 1

    body = warped(noise(46, 6, 3), 38 * bend(60, 11), 30 * bend(60, 21))
    fine = noise(5, 4, 31)
    t = np.clip((body - 0.5) * 1.9 + 0.42 + 0.7 * (fine - 0.5), 0, 1)
    colour = mix((12, 17, 52), (31, 48, 118), t)
    colour = colour + mix((0, 0, 0), (20, 26, 40), smooth(0.6, 1.2, t))
    # Calcite, in broken veins; the gold lies thickest by them.
    vein = np.abs(warped(noise(80, 4, 41), 26 * bend(34, 51), 22 * bend(34, 61)) - 0.5)
    broken = smooth(0.48, 0.64, noise(34, 3, 71))
    calcite = (1 - smooth(0.0, 0.02, vein)) * broken * (0.35 + 0.65 * fine)
    colour = mix(colour, (150, 164, 205), 0.2 * calcite)
    near = smooth(0.42, 0.62, noise(40, 3, 91)) + 1.4 * (1 - smooth(0, 0.05, vein)) * broken
    return colour, near


def flecks():
    """Pyrite: each fleck's place in CSS pixels, radius in the image's own, turn, breadth, shine."""
    _, near = ground(STREWN)
    height, width = near.shape
    rng = np.random.default_rng(81)
    for _ in range(4200):
        x, y = rng.uniform(0, width), rng.uniform(0, height)
        if rng.random() > 0.05 + 0.4 * near[int(y), int(x)]:
            continue
        r = 0.7 + 1.9 * rng.random() ** 4
        turn, breadth = rng.uniform(0, np.pi), rng.uniform(0.5, 1)
        yield x / STREWN, y / STREWN, r, turn, breadth, rng.uniform(0.55, 1.1)


def lapis():
    """Lapis lazuli: deep blue, clouded, flecked with gold."""
    colour, near = ground(DRAWN)
    height, width = near.shape
    gold, shine = np.zeros(near.shape), np.zeros(near.shape)
    for x, y, r, turn, breadth, bright in flecks():
        x, y = x * DRAWN, y * DRAWN
        px, py = np.arange(int(x - 5), int(x + 6)), np.arange(int(y - 5), int(y + 6))
        u, v = np.meshgrid(px - x, py - y)
        along, across = u * np.cos(turn) + v * np.sin(turn), v * np.cos(turn) - u * np.sin(turn)
        d = np.hypot(along, across / breadth)
        at = np.ix_(py % height, px % width)
        gold[at] = np.maximum(gold[at], np.clip(r - d + 0.5, 0, 1))
        shine[at] = np.where(d < r + 1, bright, shine[at])
    return mix(colour, np.array((226, 186, 96)) * shine[..., None], gold * 0.9)


if __name__ == '__main__':
    # Compressed lightly: any more and the smallest flecks lose their gold to the blue.
    save(lapis(), IMAGES / 'tray-ground.webp', quality=80)
