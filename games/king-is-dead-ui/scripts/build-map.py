"""Writes src/lib/board/mapPaths.ts: the island, its regions and their names as SVG paths.

Usage: python3 scripts/build-map.py path/to/GrenzeGotisch-600.ttf   (needs fontTools)

Regions share the lines between them, so neighbours always meet exactly. The coast is drawn through
the points below and then roughened, the same way every time.
"""
import math
import random
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

OUT = Path(__file__).parent.parent / 'src/lib/board/mapPaths.ts'

# Where three regions, or two and the sea, meet.
FORTH, CLYDE = (446, 226), (262, 236)
BERWICK, CHEVIOT, SOLWAY = (652, 386), (486, 404), (394, 408)
HUMBER, TRENT, PENNINES = (752, 634), (664, 654), (528, 622)
DEE, SHROPSHIRE = (338, 618), (384, 642)
SEVERN, GLOUCESTER, CHILTERNS, SOLENT = (404, 808), (440, 792), (560, 818), (676, 896)

# name: (points, how rough)
COAST, BORDER = 1, 0.22
ARCS = {
    'moray-strathclyde': ([FORTH, (400, 240), (340, 222), (300, 236), CLYDE], BORDER),
    'moray-coast': ([CLYDE, (226, 262), (236, 210), (200, 196), (222, 156), (184, 128), (214, 98),
                     (206, 52), (256, 30), (312, 36), (372, 14), (420, 30), (404, 66), (372, 104),
                     (440, 90), (536, 86), (560, 120), (536, 164), (508, 200), (470, 206), FORTH], COAST),
    'strathclyde-east': ([FORTH, (506, 238), (574, 258), (612, 300), (640, 346), BERWICK], COAST),
    'strathclyde-west': ([SOLWAY, (344, 414), (306, 440), (256, 430), (262, 384), (288, 346),
                          (262, 300), (276, 262), CLYDE], COAST),
    'strathclyde-northumbria': ([BERWICK, (600, 404), (540, 396), CHEVIOT], BORDER),
    'strathclyde-lancaster': ([CHEVIOT, (440, 412), SOLWAY], BORDER),
    'northumbria-coast': ([BERWICK, (682, 430), (706, 476), (748, 520), (742, 560), (706, 580),
                           (752, 592), HUMBER], COAST),
    'lancaster-northumbria': ([CHEVIOT, (506, 460), (540, 530), (530, 580), PENNINES], BORDER),
    'lancaster-coast': ([SOLWAY, (362, 436), (334, 480), (350, 520), (392, 528), (366, 560),
                         (372, 592), DEE], COAST),
    'lancaster-gwynedd': ([DEE, (362, 626), SHROPSHIRE], BORDER),
    'lancaster-warwick': ([SHROPSHIRE, (450, 628), PENNINES], BORDER),
    'northumbria-warwick': ([PENNINES, (590, 634), TRENT], BORDER),
    'northumbria-essex': ([TRENT, (706, 652), HUMBER], BORDER),
    'gwynedd-coast': ([DEE, (290, 606), (236, 610), (226, 640), (188, 672), (240, 690), (258, 724),
                       (232, 764), (174, 788), (190, 822), (250, 818), (312, 848), (366, 838),
                       SEVERN], COAST),
    'gwynedd-warwick': ([SHROPSHIRE, (412, 690), (424, 744), GLOUCESTER], BORDER),
    'gwynedd-devon': ([SEVERN, (420, 796), GLOUCESTER], BORDER),
    'warwick-devon': ([GLOUCESTER, (500, 800), CHILTERNS], BORDER),
    'warwick-essex': ([TRENT, (650, 712), (606, 768), CHILTERNS], BORDER),
    'essex-coast': ([HUMBER, (800, 636), (852, 662), (864, 706), (836, 748), (806, 764), (788, 782),
                     (822, 798), (858, 818), (842, 852), (784, 866), (730, 888), SOLENT], COAST),
    'essex-devon': ([SOLENT, (610, 872), CHILTERNS], BORDER),
    'devon-coast': ([SOLENT, (626, 916), (580, 938), (516, 946), (462, 958), (416, 940), (372, 966),
                     (318, 960), (276, 982), (212, 984), (190, 966), (256, 936), (302, 902),
                     (356, 884), (380, 852), SEVERN], COAST),
}
# Each region as its arcs clockwise or not, '-' for an arc taken backwards.
REGIONS = {
    'moray': ['moray-strathclyde', 'moray-coast'],
    'strathclyde': ['strathclyde-east', 'strathclyde-northumbria', 'strathclyde-lancaster',
                    'strathclyde-west', '-moray-strathclyde'],
    'lancaster': ['lancaster-northumbria', '-lancaster-warwick', '-lancaster-gwynedd',
                  '-lancaster-coast', '-strathclyde-lancaster'],
    'northumbria': ['northumbria-coast', '-northumbria-essex', '-northumbria-warwick',
                    '-lancaster-northumbria', '-strathclyde-northumbria'],
    'gwynedd': ['lancaster-gwynedd', 'gwynedd-warwick', '-gwynedd-devon', '-gwynedd-coast'],
    'warwick': ['lancaster-warwick', 'northumbria-warwick', 'warwick-essex', '-warwick-devon',
                '-gwynedd-warwick'],
    'essex': ['essex-coast', 'essex-devon', '-warwick-essex', 'northumbria-essex'],
    'devon': ['warwick-devon', '-essex-devon', 'devon-coast', 'gwynedd-devon'],
}
LAND = ['moray-coast', 'strathclyde-east', 'northumbria-coast', 'essex-coast', 'devon-coast',
        '-gwynedd-coast', '-lancaster-coast', 'strathclyde-west']
ISLES = [
    [(196, 20), (168, 44), (150, 84), (166, 92), (188, 60)],
    [(168, 120), (150, 138), (166, 158), (184, 146)],
    [(188, 222), (170, 240), (186, 256), (204, 240)],
    [(216, 566), (192, 576), (198, 592), (224, 588)],
    [(300, 508), (286, 524), (296, 534), (308, 520)],
    [(648, 944), (622, 950), (640, 960), (666, 952)],
    [(452, 2), (440, 10), (462, 14)],
]
FRANCE = [(930, 868), (886, 884), (858, 910), (846, 938), (800, 946), (770, 962), (724, 964),
          (700, 1010), (930, 1010)]
NAMES = ['Moray', 'Strathclyde', 'Lancaster', 'Northumbria', 'Gwynedd', 'Warwick', 'Essex', 'Devon',
         'France']
DIGITS = '0123456789'

STEP = 5


def smooth(points):
    """A curve through every point, sampled about every STEP units."""
    out = []
    ext = [points[0], *points, points[-1]]
    for a, b, c, d in zip(ext, ext[1:], ext[2:], ext[3:]):
        n = max(2, round(math.dist(b, c) / STEP))
        for i in range(n):
            t = i / n
            out.append(tuple(
                0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t ** 2
                       + (3 * q - p - 3 * r + s) * t ** 3)
                for p, q, r, s in zip(a, b, c, d)))
    return [*out, points[-1]]


def rough(points, amount, seed, closed=False):
    """Pushes the curve to either side by waves of several lengths, still at its ends."""
    rng = random.Random(seed)
    waves = [(rng.uniform(0.8, 1.25) * length, height, rng.uniform(0, math.tau))
             for length, height in ((83, 4.6), (41, 3.4), (23, 2.2), (13, 0.9))]
    along, total = [0], 0
    for p, q in zip(points, points[1:]):
        total += math.dist(p, q)
        along.append(total)
    out = []
    for i, (x, y) in enumerate(points):
        (x0, y0), (x1, y1) = points[max(0, i - 1)], points[min(len(points) - 1, i + 1)]
        length = math.hypot(x1 - x0, y1 - y0) or 1
        fade = 1 if closed else min(1, along[i] / 24, (total - along[i]) / 24)
        push = amount * fade * sum(h * math.sin(along[i] / w * math.tau + phase)
                                   for w, h, phase in waves)
        out.append((x - (y1 - y0) / length * push, y + (x1 - x0) / length * push))
    return out


DRAWN = {name: rough(smooth(points), amount, name) for name, (points, amount) in ARCS.items()}


def joined(names):
    """One outline from arcs laid end to end."""
    out = []
    for name in names:
        points = DRAWN[name.lstrip('-')]
        points = points[::-1] if name.startswith('-') else points
        assert not out or math.dist(out[-1], points[0]) < 0.01, f'{name} does not follow on'
        out.extend(points[1:] if out else points)
    assert math.dist(out[0], out[-1]) < 0.01, f'{names} is not closed'
    return out[:-1]


def isle(points, seed):
    ring = [*points, points[0]]
    return rough(smooth(ring), 0.5, seed, closed=True)[:-1]


def path(points, close=True):
    """Relative whole tenths: short, and the same to the eye."""
    at = [round(points[0][0], 1), round(points[0][1], 1)]
    d = f'M{at[0]:g} {at[1]:g}l'
    steps = []
    for x, y in points[1:]:
        dx, dy = round(x - at[0], 1), round(y - at[1], 1)
        at = [at[0] + dx, at[1] + dy]
        steps.append(f'{dx:g} {dy:g}')
    return d + ' '.join(steps) + ('z' if close else '')


def lettering(font, text, size):
    """The text's outline, its middle at 0,0 and half its capitals' height above and below."""
    glyphs, cmap, scale = font.getGlyphSet(), font.getBestCmap(), size / font['head'].unitsPerEm
    names = [cmap[ord(letter)] for letter in text]
    width = sum(glyphs[name].width for name in names) * scale
    drop = font['OS/2'].sCapHeight * scale / 2
    pen = SVGPathPen(glyphs, ntos=lambda n: f'{n:.1f}'.rstrip('0').rstrip('.'))
    x = -width / 2
    for name in names:
        glyphs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, x, drop)))
        x += glyphs[name].width * scale
    return pen.getCommands(), round(width, 1)


def main():
    font = TTFont(sys.argv[1])
    lines = ['// Written by scripts/build-map.py.', "import { Region } from '@tabletop/king-is-dead'", '']
    lines.append('export const REGION_PATHS: Record<Region, string> = {')
    for name, arcs in REGIONS.items():
        lines.append(f"    [Region.{name.capitalize()}]: '{path(joined(arcs))}',")
    lines += ['}', '', '// The whole island, its small neighbours with it.']
    land = [path(joined(LAND)), *(path(isle(points, f'isle{i}')) for i, points in enumerate(ISLES))]
    lines.append(f"export const LAND_PATH = '{''.join(land)}'")
    lines += ['', f"export const FRANCE_PATH = '{path(rough(smooth(FRANCE), 0.9, 'france'))}'", '']
    borders = [name for name, (_, amount) in ARCS.items() if amount == BORDER]
    lines.append('// The lines between regions, each once.')
    lines.append(f"export const BORDERS_PATH = '{''.join(path(DRAWN[b], False) for b in borders)}'")
    lines += ['', '// Names and digits, each centred on 0,0.', 'export type Lettering = { d: string; width: number }', '']
    lines.append('export const NAME_LETTERING: Record<Region, Lettering> = {')
    for name in NAMES[:-1]:
        d, width = lettering(font, name, 30)
        lines.append(f"    [Region.{name}]: {{ d: '{d}', width: {width} }},")
    lines += ['}', '']
    d, width = lettering(font, 'France', 30)
    lines.append(f"export const FRANCE_LETTERING: Lettering = {{ d: '{d}', width: {width} }}")
    lines += ['', 'export const DIGITS: readonly Lettering[] = [']
    for digit in DIGITS:
        d, width = lettering(font, digit, 30)
        lines.append(f"    {{ d: '{d}', width: {width} }},")
    lines += [']', '', "export const SUPPLY_LETTERING: Lettering = {"]
    d, width = lettering(font, 'Supply', 30)
    lines += [f"    d: '{d}',", f'    width: {width}', '}', '']
    OUT.write_text('\n'.join(lines))


if __name__ == '__main__':
    main()
