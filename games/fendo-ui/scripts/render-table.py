"""Renders the walnut table Fendo's board stands on into src/lib/images/table/walnut.webp: a seamless
tile of dark walnut planks, flatsawn, shown straight down over TILE_SQUARES of the board's squares
(src/lib/components/tableView.ts lays it, foreshortened by the view's tilt). The planks are drawn
as Tak's table draws its own. The tile's noise is filtered in frequency, so it wraps without a seam.

Run from games/fendo-ui, with numpy and pillow installed (pip install numpy pillow):
    python3 -I scripts/render-table.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / 'src/lib/images/table'

# The tile, in pixels, shown over TILE_SQUARES squares (tableView.ts): 150 pixels to a square.
W, H = 1200, 780
TILE_SQUARES = (8, 5.2)
PLANKS = 5
LIGHT, DARK, GAP = '#5a4230', '#2e2018', '#140c08'

rng = np.random.default_rng(21)


def hexc(s):
    return np.array([int(s[i : i + 2], 16) for i in (1, 3, 5)], float)


def noise(w, h, sx, sy, seed):
    """Periodic noise, features about sx by sy pixels, scaled to -1..1."""
    f = np.fft.fft2(np.random.default_rng(seed).standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None] * sy
    fx = np.fft.fftfreq(w)[None, :] * sx
    n = np.real(np.fft.ifft2(f * np.exp(-(fx**2 + fy**2) * 2)))
    return n / np.abs(n).max()


def mix(a, b, t):
    return a + (b - a) * t[..., None]


def planks(light, dark, gap, count, seed):
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    ph = H / count
    plank = np.floor(yy / ph).astype(int)
    v = yy - plank * ph
    # Flatsawn grain: the tree's growth rings cut by the plank's face, arching round a heart line
    # that wanders along each plank, closer together toward its edges.
    heart = np.zeros((H, W))
    for p in range(count):
        line = noise(W, 1, 1400, 1, seed * 10 + p)[0] * 0.7 + rng.uniform(-0.3, 0.3)
        heart[plank == p] = np.broadcast_to(ph * (0.5 + line), (H, W))[plank == p]
    warp = noise(W, H, 400, 80, seed) * 6 + noise(W, H, 90, 20, seed + 1) * 1.5
    rings = np.sqrt(((v - heart) / ph) ** 2 * 260 + 30 + warp * 3)
    rings = rings + noise(W, H, 400, 40, seed + 4) * 0.8 + noise(W, H, 60, 12, seed + 5) * 0.15
    t = rings % 1
    late = np.clip((t - 0.45) / 0.45, 0, 1) ** 2 * np.clip((1 - t) / 0.1, 0, 1)
    streak = noise(W, H, 500, 2.5, seed + 2) * 0.5 + 0.5 + noise(W, H, 120, 1.2, seed + 6) * 0.3
    tone = noise(W, H, 700, 260, seed + 3) * 0.5 + 0.5
    t = np.clip(0.75 * late * 0.9 + 0.25 * streak * 0.9 + 0.3 * tone - 0.1, 0, 1)
    shade = np.array([rng.uniform(-0.07, 0.07) for _ in range(count)])[plank]
    img = mix(light, dark, np.clip(t + shade, 0, 1))
    # One butt joint a plank, staggered; soft-edged gaps there and between the planks.
    jx = np.array([rng.uniform(0, W) for _ in range(count)])[plank]
    dj = np.abs(((xx - jx + W / 2) % W) - W / 2)
    d = np.minimum(np.minimum(v, ph - v), dj)
    img = mix(img, gap, np.clip(1 - (d - 1.0) / 2.0, 0, 1) * 0.85)
    # Arrises worn round, catching the light just past the gap.
    lip = np.clip(1 - np.abs(d - 4) / 3, 0, 1) * 0.07
    return img * (1 + lip[..., None])

tile = planks(hexc(LIGHT), hexc(DARK), hexc(GAP), PLANKS, 21)
Image.fromarray(np.clip(tile, 0, 255).astype(np.uint8)).save(OUT / 'walnut.webp', quality=82, method=6)
print(OUT / 'walnut.webp')
