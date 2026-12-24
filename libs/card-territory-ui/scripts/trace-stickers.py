#!/usr/bin/env python3
"""Traces Zarcana's rulebook stickers into the coins' drawings (src/lib/board/tracedStickers.ts).

Usage: trace-stickers.py <ZarcanaRules5e.pdf> <work dir>

Each sticker's coin face is found on its page (rendered at 600 dpi), everything outside it and
its ring is cleared, as are the parts the coins draw with their own suit icons instead (the
`erase` circles, in the coin's units: 24 across, centred on 12,12), and the rest is traced by
potrace into filled ink shapes, mapped into the coin's 24-unit box just inside its ring.
Needs pdftoppm (poppler), potrace, numpy and Pillow.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

DPI = 600
# Where each sticker's coin is on the 5th edition's pages 5 and 6, roughly, in points from the
# page's top left (the page is 612 by 792), and what of it the coin draws itself.
STICKERS = {
    'empress': (5, 533, 178, [(16.8, 7.4, 5.2)]),
    # The Emperor with its hand, as a trial: its sword drawn by the coin. Its hand is drawn in
    # fine grey lines, taken as ink up to a lighter grey.
    'emperor': (5, 533, 262, [(10.7, 20.7, 2.4), (12.7, 18.2, 2.8), (14.4, 17.5, 3.2), (14.7, 15.7, 2.6), (16.8, 13.2, 2.6), (18.8, 10.7, 2.6), (20.6, 8.4, 2.4), (11.8, 14.8, 1.2)], 215),
    'lovers': (5, 533, 429, []),
    'hermit': (5, 533, 681, [(10.6, 4.2, 3.4), (13.6, 4.6, 3.6), (16.4, 6.6, 3.6), (18.8, 8, 2.4), (16.4, 9.4, 1.8), (19.6, 10.6, 1.6), (16.2, 2.6, 1.4)]),
    'priestess': (5, 263, 681, []),
    'wheel': (6, 267, 178, []),
    'temperance': (6, 267, 514, [(17, 6.6, 5.6)]),
    'devil': (6, 267, 597, []),
    'tower': (6, 267, 681, []),
    'star': (6, 537, 178, []),
    'moon': (6, 537, 262, []),
    'sun': (6, 537, 346, []),
}
INSIDE = 11.0

# The hands holding a card, traced in layers for the coins to fan as many cards as their number
# in their hands: the hand (`hand`, a polygon round it) with the paper it encloses, so the cards
# go under it; the card's own marks inside it (`card`, its corners, clockwise), such as the
# Emperor's three, over the cards; the number (`top`, its corners), over everything; and the rest
# (a deck) under them. The card's
# outline goes, the coins drawing the cards; the points are on the page's paper by the hand.
FANS = {
    'priestessFan': (5, 263, 681, [], 120,
                     ((0.4, 2.6), (10.8, 2.6), (13.9, 6.9), (13.7, 8.8), (12.0, 11.8),
                      (9.4, 13.6), (0.4, 11.8)),
                     ((10.2, 7.2), (18.4, 8.7), (17.2, 14.2), (9, 12.6)),
                     ((4, 3.2), (8, 2.8), (2.4, 12.6), (11, 12.6)),
                     ((13.4, 1.8), (18.2, 1.8), (18.2, 7.4), (13.4, 7.4))),
    'starFan': (6, 537, 178, [], 120,
                ((0.4, 3.0), (11.2, 3.0), (14.3, 7.4), (14.0, 9.4), (12.3, 12.2), (9.8, 14.0),
                 (0.4, 12.4)),
                ((10.6, 7.6), (19.6, 9.8), (18.4, 15.6), (9.4, 13.4)),
                ((4, 3.6), (8, 3.4), (2.4, 13), (11.2, 13.2)),
                ((15.0, 2.8), (20.2, 2.8), (20.2, 9.2), (15.0, 9.2))),
    'emperorFan': (5, 533, 262, [(10.7, 20.7, 2.4), (12.7, 18.2, 2.8), (14.4, 17.5, 3.2),
                                 (14.7, 15.7, 2.6), (16.8, 13.2, 2.6), (18.8, 10.7, 2.6),
                                 (20.6, 8.4, 2.4), (11.8, 14.8, 1.2)], 215,
                   ((6.4, 0.0), (21.0, 0.0), (21.0, 9.4), (12.2, 9.4), (10.4, 8.6), (8.6, 7.8),
                    (6.4, 6.6)),
                   ((5.6, 5.2), (10.4, 6.7), (8.6, 14.3), (3.8, 12.8)),
                   ((7.4, 1.6), (12.6, 8.8), (19.4, 8.6)), ()),
}  # the coin's units from its centre to just inside its ring


def page_image(pdf: Path, work: Path, page: int) -> np.ndarray:
    out = work / f'page-{page}'
    png = Path(f'{out}.png')
    if not png.exists():
        subprocess.run(['pdftoppm', '-r', str(DPI), '-f', str(page), '-l', str(page), '-png',
                        '-singlefile', str(pdf), str(out)], check=True)
    return np.asarray(Image.open(png).convert('L'), dtype=np.float32)


def fit_conic(pts: np.ndarray) -> np.ndarray:
    x, y = pts[:, 0], pts[:, 1]
    design = np.column_stack([x * x, x * y, y * y, x, y])
    coefficients, *_ = np.linalg.lstsq(design, np.ones_like(x), rcond=None)
    return coefficients


def face_ellipse(grey: np.ndarray, px: float, py: float) -> tuple[float, float, float, float, float]:
    """The coin's face, an ellipse as the sticker draws the coin tilted. Rays come in from the
    page's cream paper round it, through the ring, to the face's white just inside it; the edge
    so found is fitted by least squares, the points furthest off it (where a ray crossed the
    coin's hatched edge or the number by it) dropped. Its centre, and its half-axes along and
    across `angle` (radians)."""
    points = []
    for degrees in np.arange(0, 360, 1.5):
        angle = np.radians(degrees)
        dx, dy = np.cos(angle), np.sin(angle)
        state = 'paper'
        run = 0
        for step in range(430, 60, -1):
            x, y = int(px + dx * step), int(py + dy * step)
            value = grey[y, x]
            if state == 'paper' and value < 120:
                state = 'ring'
            elif state == 'ring':
                # The face's white, a long run of it: not the gaps between the hatching on the
                # coin's edge.
                run = run + 1 if value > 246 else 0
                if run == 14:
                    points.append((int(px + dx * (step + 13)), int(py + dy * (step + 13))))
                    break
    pts = np.array(points, dtype=float)
    for keep in (0.8, 0.75, 0.75, 0.8):
        A, B, C, D, E = fit_conic(pts)
        x, y = pts[:, 0], pts[:, 1]
        residual = np.abs(A * x * x + B * x * y + C * y * y + D * x + E * y - 1)
        pts = pts[residual <= np.quantile(residual, keep)]
    A, B, C, D, E = fit_conic(pts)
    den = 4 * A * C - B * B
    cx = (B * E - 2 * C * D) / den
    cy = (B * D - 2 * A * E) / den
    angle = 0.5 * np.arctan2(B, A - C)
    cos, sin = np.cos(angle), np.sin(angle)
    # The conic moved to its centre: A u^2 + B uv + C v^2 = k.
    k = -(A * cx * cx + B * cx * cy + C * cy * cy + D * cx + E * cy - 1)
    Ap = A * cos * cos + B * cos * sin + C * sin * sin
    Cp = A * sin * sin - B * cos * sin + C * cos * cos
    return float(cx), float(cy), float(np.sqrt(k / Ap)), float(np.sqrt(k / Cp)), float(angle)


# Every sticker's coin is drawn alike, its face the same ellipse, as most found it: its half-axes
# in pixels at 600 dpi, and its angle.
FACE = (190.0, 179.5, np.radians(78.8))


def ellipse_dark(dark: np.ndarray, cx: float, cy: float, grow: float) -> float:
    a, b, angle = FACE
    t = np.linspace(0, 2 * np.pi, 360, endpoint=False)
    u, v = a * grow * np.cos(t), b * grow * np.sin(t)
    xs = (cx + u * np.cos(angle) - v * np.sin(angle)).astype(int)
    ys = (cy + u * np.sin(angle) + v * np.cos(angle)).astype(int)
    return float(dark[ys, xs].mean())


def place_face(grey: np.ndarray, cx: float, cy: float) -> tuple[float, float]:
    """The face's centre: where the face's ellipse lies along the ring, dark, with the face's
    white just inside it."""
    dark = grey < 120
    best = (-9.0, cx, cy)
    for step, reach in ((4, 60), (1, 5)):
        _, bx, by = best
        for x in np.arange(bx - reach, bx + reach + 1, step):
            for y in np.arange(by - reach, by + reach + 1, step):
                score = (ellipse_dark(dark, x, y, 1.05) + ellipse_dark(dark, x, y, 1.07)
                         - ellipse_dark(dark, x, y, 0.97))
                if score > best[0]:
                    best = (score, x, y)
    return best[1], best[2]


def drop_specks(dark: np.ndarray, smallest: int = 40) -> None:
    """Clears the bits of ink smaller than `smallest` pixels: what clearing left of a line."""
    seen = np.zeros_like(dark)
    height, width = dark.shape
    for y0, x0 in zip(*np.nonzero(dark)):
        if seen[y0, x0]:
            continue
        stack, part = [(y0, x0)], []
        seen[y0, x0] = True
        while stack:
            y, x = stack.pop()
            part.append((y, x))
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < height and 0 <= nx < width and dark[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        if len(part) < smallest:
            ys, xs = zip(*part)
            dark[list(ys), list(xs)] = False


def grown(mask: np.ndarray, by: int) -> np.ndarray:
    """A mask grown `by` pixels every way."""
    out = mask.copy()
    for dy in range(-by, by + 1):
        for dx in range(-by, by + 1):
            out |= np.roll(np.roll(mask, dy, axis=0), dx, axis=1)
    return out


def filled(dark: np.ndarray, inside: np.ndarray, seeds: list) -> np.ndarray:
    """Everything the ink encloses, with the ink: all but the paper reached from the seeds,
    the ink grown a little first to close the gaps in its lines, the fill then drawn back in so
    its edge keeps under the outline."""
    walls = grown(dark, 5) | ~inside
    reached = np.zeros_like(dark)
    stack = [seed for seed in seeds if not walls[seed]]
    for seed in stack:
        reached[seed] = True
    height, width = dark.shape
    while stack:
        y, x = stack.pop()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < height and 0 <= nx < width and not walls[ny, nx] and not reached[ny, nx]:
                reached[ny, nx] = True
                stack.append((ny, nx))
    return inside & ~grown(reached, 4)


def potrace_path(bitmap: np.ndarray, work: Path, name: str) -> tuple[str, tuple]:
    pbm = work / f'{name}.pbm'
    Image.fromarray(np.where(bitmap, 0, 255).astype(np.uint8)).convert('1').save(pbm)
    svg = work / f'{name}.svg'
    subprocess.run(['potrace', '-s', '--flat', '-t', '10', '-a', '1.1', '-O', '1.2', '-o', str(svg),
                    str(pbm)], check=True)
    text = svg.read_text()
    group = re.search(r'<g transform="translate\(([-\d.]+),([-\d.]+)\) scale\(([-\d.]+),([-\d.]+)\)"', text)
    paths = re.findall(r'<path d="([^"]+)"', text)
    if not group or not paths:
        raise SystemExit(f'{name}: nothing traced')
    return ' '.join(' '.join(path.split()) for path in paths), tuple(float(v) for v in group.groups())


def scaled(polygon: tuple, by: float) -> tuple:
    """A polygon grown (by > 0) or shrunk about its middle, `by` of the coin's units."""
    cx = sum(x for x, _ in polygon) / len(polygon)
    cy = sum(y for _, y in polygon) / len(polygon)
    out = []
    for x, y in polygon:
        d = np.hypot(x - cx, y - cy)
        out.append((x + (x - cx) / d * by, y + (y - cy) / d * by))
    return tuple(out)


class Face:
    """A sticker's coin face found on its page: its ink, and the map between its pixels and the
    coin's 24-unit box."""

    def __init__(self, pdf: Path, work: Path, page: int, px: float, py: float, erase, ink: int):
        grey = page_image(pdf, work, page)
        scale = DPI / 72
        fx, fy, *_ = face_ellipse(grey, px * scale, py * scale)
        self.cx, self.cy = place_face(grey, fx, fy)
        a, b, self.angle = FACE
        # Out to the ring's inside, the drawings reaching nearly to it.
        self.a, self.b = a - 1.5, b - 1.5
        size = int(max(self.a, self.b) * 2 + 8)
        x0, y0 = int(self.cx - size / 2), int(self.cy - size / 2)
        self.dark = grey[y0:y0 + size, x0:x0 + size] < ink
        yy, xx = np.mgrid[0:size, 0:size]
        self.ox, self.oy = self.cx - x0, self.cy - y0
        self.cos, self.sin = np.cos(self.angle), np.sin(self.angle)
        self.u = ((xx - self.ox) * self.cos + (yy - self.oy) * self.sin) / self.a
        self.v = (-(xx - self.ox) * self.sin + (yy - self.oy) * self.cos) / self.b
        self.face = self.u * self.u + self.v * self.v <= 1
        self.dark[~self.face] = False
        # The parts the coin draws itself, in the coin's units, cleared: back through the map.
        for ex, ey, er in erase:
            qu, qv = self.coin(ex, ey)
            self.dark[np.hypot(self.u - qu, self.v - qv) < er / INSIDE] = False

    def coin(self, x: float, y: float) -> tuple[float, float]:
        """A point in the coin's units, in the face's own (u, v)."""
        qx, qy = x - 12, y - 12
        return ((qx * self.cos + qy * self.sin) / INSIDE, (-qx * self.sin + qy * self.cos) / INSIDE)

    def polygon(self, corners: tuple) -> np.ndarray:
        """The pixels inside a polygon in the coin's units, its corners clockwise."""
        inside = np.ones_like(self.dark)
        points = [self.coin(x, y) for x, y in corners]
        for (ax, ay), (bx, by) in zip(points, points[1:] + points[:1]):
            inside &= (bx - ax) * (self.v - ay) - (by - ay) * (self.u - ax) >= 0
        return inside

    def pixel(self, x: float, y: float) -> tuple:
        qu, qv = self.coin(x, y)
        return np.unravel_index(np.argmin((self.u - qu) ** 2 + (self.v - qv) ** 2), self.u.shape)

    def emit(self, work: Path, name: str, ink: np.ndarray, fill: np.ndarray | None = None) -> dict:
        d, (tx, ty, sx, sy) = potrace_path(ink, work, name)
        degrees = np.degrees(self.angle)
        # From potrace's units to the crop's pixels, then the face's ellipse onto the coin's
        # circle.
        transform = (f'translate(12 12) rotate({degrees:.3f}) '
                     f'scale({INSIDE / self.a:.6f} {INSIDE / self.b:.6f}) '
                     f'rotate({-degrees:.3f}) translate({-self.ox:.2f} {-self.oy:.2f}) '
                     f'translate({tx:g} {ty:g}) scale({sx:g} {sy:g})')
        filling = potrace_path(fill, work, f'{name}-fill')[0] if fill is not None else None
        return {'d': d, 'transform': transform, 'fill': filling,
                'face': [round(self.cx), round(self.cy), round(self.a), round(self.b),
                         round(degrees, 1)]}


def trace(pdf: Path, work: Path, name: str, page: int, px: float, py: float, erase,
          ink: int = 120) -> dict:
    face = Face(pdf, work, page, px, py, erase, ink)
    drop_specks(face.dark)
    return face.emit(work, name, face.dark)


def trace_fan(pdf: Path, work: Path, name: str, page: int, px: float, py: float, erase,
              ink: int, hand: tuple, card: tuple, paper: tuple, top: tuple) -> dict:
    """A hand holding a card, in layers: the rest, the card's marks, and the hand with its fill."""
    face = Face(pdf, work, page, px, py, erase, ink)
    drop_specks(face.dark)
    in_hand = face.polygon(hand)
    inside_card = face.polygon(scaled(card, -0.9))
    over_card = face.polygon(scaled(card, 1.0))
    on_top = face.polygon(top) if top else np.zeros_like(face.dark)
    layers = {f'{name}Rest': face.emit(work, f'{name}Rest',
                                       face.dark & ~in_hand & ~over_card & ~on_top)}
    if top:
        layers[f'{name}Top'] = face.emit(work, f'{name}Top', face.dark & on_top)
    marks = face.dark & inside_card & ~in_hand
    if marks.any():
        layers[f'{name}Card'] = face.emit(work, f'{name}Card', marks)
    hand_ink = face.dark & in_hand
    hand_fill = filled(hand_ink, in_hand & face.face, [face.pixel(x, y) for x, y in paper])
    layers[f'{name}Hand'] = face.emit(work, f'{name}Hand', hand_ink, hand_fill)
    return layers


def main():
    pdf, work = Path(sys.argv[1]), Path(sys.argv[2])
    work.mkdir(parents=True, exist_ok=True)
    traced = {name: trace(pdf, work, name, *where) for name, where in STICKERS.items()}
    for name, where in FANS.items():
        traced.update(trace_fan(pdf, work, name, *where))
    (work / 'traced.json').write_text(json.dumps(traced))
    lines = [
        '// Traced by scripts/trace-stickers.py from the 5th edition of Zarcana\'s rules: each',
        '// sticker\'s drawing, filled in ink, mapped into a coin\'s 24-unit box. Do not edit by hand.',
        'export const TRACED_STICKERS = {'
    ]
    for name, entry in traced.items():
        fill = f", fill: '{entry['fill']}'" if entry['fill'] else ''
        lines.append(f"    {name}: {{ d: '{entry['d']}', transform: '{entry['transform']}'{fill} }},")
    lines.append('} as const')
    out = Path(__file__).resolve().parent.parent / 'src/lib/board/tracedStickers.ts'
    out.write_text('\n'.join(lines) + '\n')
    for name, entry in traced.items():
        print(name, entry['face'], len(entry['d']))


if __name__ == '__main__':
    main()
