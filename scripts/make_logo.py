"""Generate the header logo layers: Dhruva (pole star) at the hub, the Saptarishi orbiting it, and
Vasishtha (Mizar) with his companion Arundhati (Alcor).

Star positions are J2000 RA/Dec, polar-projected around the celestial pole so the shape is true to the
sky. The Dipper is then enlarged about Kratu (Dubhe) and slid along the Pulaha→Kratu pointer line, which
keeps that line aimed at Dhruva exactly as in the real sky. The Vasishtha–Arundhati gap is exaggerated
(it is 12′ in reality) so the pair reads at icon size.
Run: python3 scripts/make_logo.py
"""
from __future__ import annotations

import math
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "web" / "static" / "img"
# name, RA (h m s), Dec (deg min sec), V magnitude
STARS = [
    ("Kratu (Dubhe)", (11, 3, 43.7), (61, 45, 3), 1.8),
    ("Pulaha (Merak)", (11, 1, 50.5), (56, 22, 57), 2.4),
    ("Pulastya (Phecda)", (11, 53, 49.8), (53, 41, 41), 2.4),
    ("Atri (Megrez)", (12, 15, 25.6), (57, 1, 57), 3.3),
    ("Angiras (Alioth)", (12, 54, 1.7), (55, 57, 35), 1.8),
    ("Vasishtha (Mizar)", (13, 23, 55.5), (54, 55, 31), 2.2),
    ("Marichi (Alkaid)", (13, 47, 32.4), (49, 18, 48), 1.9),
]
ALCOR = ((13, 25, 13.5), (54, 59, 17), 4.0)
SCALE, DUBHE_R, ROT = 6.4, 82.0, -150.0   # enlargement, Kratu's distance from Dhruva, display rotation (deg)
GAP = 30.0                                  # drawn Vasishtha–Arundhati separation


def proj(ra, dec):
    a = math.radians((ra[0] + ra[1] / 60 + ra[2] / 3600) * 15)
    r = 90 - (dec[0] + dec[1] / 60 + dec[2] / 3600)
    return (-r * math.sin(a), -r * math.cos(a))  # looking up at the northern sky: RA runs counter-clockwise


def size(mag):
    return round(7 + (4.2 - mag) * 3.4, 1)


def main() -> None:
    pts = [proj(ra, dec) for _, ra, dec, _ in STARS]
    k = pts[0]
    m = pts[1]
    ux, uy = (k[0] - m[0]), (k[1] - m[1])
    n = math.hypot(ux, uy)
    ux, uy = ux / n, uy / n                                  # pointer direction, Pulaha → Kratu (towards Dhruva)
    big = [(k[0] + (x - k[0]) * SCALE, k[1] + (y - k[1]) * SCALE) for x, y in pts]
    # slide along the pointer line so Kratu sits DUBHE_R short of the pole (the line passes through the pole)
    t = math.hypot(*k) - DUBHE_R
    big = [(x + ux * t, y + uy * t) for x, y in big]
    # Arundhati is drawn perpendicular to the handle, on the same side of it as Alcor really lies, so she
    # does not merge with the handle line at icon size.
    al = proj(*ALCOR[:2])
    hx, hy = big[5][0] - big[4][0], big[5][1] - big[4][1]
    h = math.hypot(hx, hy)
    px, py = -hy / h, hx / h
    if px * (al[0] - pts[5][0]) + py * (al[1] - pts[5][1]) < 0:
        px, py = -px, py * -1
    vx, vy = big[5]
    arun = (vx + px * GAP, vy + py * GAP)
    c, s = math.cos(math.radians(ROT)), math.sin(math.radians(ROT))
    rot = lambda p: (round(p[0] * c - p[1] * s, 1), round(p[0] * s + p[1] * c, 1))
    big = [rot(p) for p in big]
    arun = rot(arun)
    far = max(math.hypot(*p) for p in big + [arun])
    print(f"farthest star at r={far:.0f} (disc 250)")

    line = " ".join(f"{x},{y}" for x, y in big[:4] + [big[0]])  # bowl
    handle = " ".join(f"{x},{y}" for x, y in big[3:])
    stars = "".join(
        f'<circle cx="{x}" cy="{y}" r="{size(mag)}"><title>{name}</title></circle>'
        for (x, y), (name, _, _, mag) in zip(big, STARS) if not name.startswith("Vasishtha"))
    vx, vy = big[5]
    ax, ay = arun
    sky = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="-250 -250 500 500">
<defs><filter id="gl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<g fill="none" stroke="#ffd98a" stroke-linejoin="round" stroke-linecap="round">
<polyline points="{line}" stroke-width="3.5" opacity=".55"/><polyline points="{handle}" stroke-width="3.5" opacity=".55"/>
<line x1="{big[0][0]}" y1="{big[0][1]}" x2="0" y2="0" stroke-width="2.5" stroke-dasharray="3 11" opacity=".55"/>
<path d="M{vx} {vy} Q{(vx + ax) / 2 + (ay - vy) * .35:.1f} {(vy + ay) / 2 - (ax - vx) * .35:.1f} {ax} {ay}" stroke="#ffb8a0" stroke-width="2.5" opacity=".8"/>
</g>
<circle cx="{ax}" cy="{ay}" r="24" fill="#ff9a7a" opacity=".22"/>
<g fill="#fff3d0" filter="url(#gl)">{stars}
<circle cx="{vx}" cy="{vy}" r="{size(2.2) + 1.5}" fill="#fff8e6"><title>Vasishtha (Mizar)</title></circle>
<circle cx="{ax}" cy="{ay}" r="11" fill="#ffb8a0"><title>Arundhati (Alcor)</title><animate attributeName="opacity" values="1;.45;1" dur="3.2s" repeatCount="indefinite"/></circle>
</g>
</svg>
'''
    hub = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="-250 -250 500 500">
<defs><radialGradient id="sky"><stop offset="0" stop-color="#3a1206"/><stop offset=".82" stop-color="#2a0c05"/><stop offset="1" stop-color="#2a0c05" stop-opacity="0"/></radialGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".9"/><stop offset=".4" stop-color="#ffb347" stop-opacity=".35"/><stop offset="1" stop-color="#ff8a1a" stop-opacity="0"/></radialGradient></defs>
<circle r="248" fill="url(#sky)"/>
<circle r="232" fill="none" stroke="#e8b45a" stroke-width="3" opacity=".7"/>
<circle r="70" fill="url(#halo)"/>
<path d="M0 -46 L9 -9 L46 0 L9 9 L0 46 L-9 9 L-46 0 L-9 -9 Z" fill="#fff1c8"><title>Dhruva (Polaris)</title></path>
</svg>
'''
    (OUT / "logo-sky.svg").write_text(sky, encoding="utf-8")
    (OUT / "logo-hub.svg").write_text(hub, encoding="utf-8")


if __name__ == "__main__":
    main()
