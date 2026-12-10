"""Rendert aus OpenStreetMap-Daten eine Karte von Holzkirchen im Apple-Karten-Stil (SVG)."""
import json, math, sys, base64, io

src, out, variant, logo = sys.argv[1:5]
d = json.load(open(src))
els = d['elements']
nodes = {e['id']: (e['lat'], e['lon']) for e in els if e['type'] == 'node' and 'lat' in e}
ways = {e['id']: e for e in els if e['type'] == 'way'}

if variant == 'desktop':
    W, H = 800, 460
    LON0, LON1, LAT0, LAT1 = 9.6628, 9.6958, 49.7768, 49.7893
else:
    W, H = 600, 470
    LON0, LON1, LAT0, LAT1 = 9.6668, 9.6918, 49.7768, 49.7893

def my(lat): return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
X0, X1 = math.radians(LON0), math.radians(LON1)
Y0, Y1 = my(LAT0), my(LAT1)
sx = W / (X1 - X0); sy = H / (Y1 - Y0); s = min(sx, sy)
# Ausschnitt mittig einpassen
cx = (X0 + X1) / 2; cy = (Y0 + Y1) / 2
def P(lat, lon):
    return (W / 2 + (math.radians(lon) - cx) * s, H / 2 - (my(lat) - cy) * s)
meter = s / 6378137  # Pixel pro Meter (am Äquator der Projektion)
scale_fix = 1 / math.cos(math.radians(49.78))
px_per_m = meter * scale_fix

def pts(way):
    return [P(*nodes[n]) for n in way.get('nodes', []) if n in nodes]
def path(ps, close=False):
    if not ps: return ''
    d = 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in ps)
    return d + ('Z' if close else '')

out_parts = []
def add(s_): out_parts.append(s_)

# Multipolygone zusammensetzen
def rel_rings(rel):
    segs = [pts(ways[m['ref']]) for m in rel.get('members', []) if m['type'] == 'way' and m.get('role', 'outer') in ('outer', '') and m['ref'] in ways]
    rings = []
    segs = [sg for sg in segs if sg]
    while segs:
        ring = segs.pop(0)
        changed = True
        while changed and ring[0] != ring[-1]:
            changed = False
            for i, sg in enumerate(segs):
                if sg[0] == ring[-1]: ring += sg[1:]; segs.pop(i); changed = True; break
                if sg[-1] == ring[-1]: ring += sg[::-1][1:]; segs.pop(i); changed = True; break
        rings.append(ring)
    return rings

areas = []  # (Reihenfolge, Farbe, Pfad)
LAND = {
    'farmland': (1, '#eef2e3'), 'meadow': (1, '#e6efd6'), 'grass': (1, '#e3eed2'), 'village_green': (1, '#e3eed2'),
    'orchard': (2, '#dcebc8'), 'vineyard': (2, '#e2ebd0'), 'allotments': (2, '#e2ebd0'),
    'forest': (3, '#cfe4b6'), 'wood': (3, '#cfe4b6'), 'scrub': (3, '#d9e9c4'), 'grassland': (1, '#e3eed2'),
    'residential': (4, '#efede8'), 'farmyard': (4, '#ecebe4'), 'industrial': (4, '#ebe8e2'), 'cemetery': (5, '#dbe8cf'),
    'construction': (4, '#ecebe4'), 'quarry': (4, '#e8e4dc'),
}
for e in els:
    t = e.get('tags', {})
    key = t.get('landuse') or t.get('natural')
    if e['type'] == 'way' and key in LAND and e['nodes'][0] == e['nodes'][-1]:
        o, col = LAND[key]; areas.append((o, col, path(pts(e), True)))
    elif e['type'] == 'relation' and key in LAND:
        o, col = LAND[key]
        for r in rel_rings(e): areas.append((o, col, path(r, True)))
    if e['type'] == 'way' and t.get('natural') == 'water':
        areas.append((6, '#a8d3f1', path(pts(e), True)))
    if e['type'] == 'way' and t.get('leisure') == 'pitch' and e['nodes'][0] == e['nodes'][-1]:
        areas.append((7, '#bfe0a2', path(pts(e), True)))
    if e['type'] == 'way' and t.get('leisure') in ('garden', 'playground') and e['nodes'][0] == e['nodes'][-1]:
        areas.append((5, '#dcebc8', path(pts(e), True)))

add(f'<rect width="{W}" height="{H}" fill="#f3f2ec"/>')
for o, col, pth in sorted(areas, key=lambda a: a[0]):
    stroke = ' stroke="#fff" stroke-width="1.2"' if col == '#bfe0a2' else ''
    add(f'<path d="{pth}" fill="{col}"{stroke}/>')

# Gewässer (Linien)
for e in ways.values():
    t = e.get('tags', {})
    if t.get('waterway') in ('stream', 'river', 'ditch', 'canal'):
        w = 3 if t['waterway'] in ('stream', 'river') else 1.4
        add(f'<path d="{path(pts(e))}" fill="none" stroke="#a8d3f1" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>')

# Gebäude
bld = [path(pts(e), True) for e in ways.values() if 'building' in e.get('tags', {}) and len(e.get('nodes', [])) > 2]
add(f'<path d="{" ".join(bld)}" fill="#e4e1da" stroke="#d7d3cb" stroke-width=".6"/>')

# Straßen
k = 1.0 if variant == 'desktop' else 1.15
STYLE = {  # Breite Füllung, Breite Rand
    'secondary': (8.5, 11), 'tertiary': (7, 9.5), 'unclassified': (5.5, 7.5), 'residential': (5, 7), 'living_street': (5, 7),
    'service': (2.8, 4.2),
}
rank = ['service', 'living_street', 'residential', 'unclassified', 'tertiary', 'secondary']
roads = {r: [] for r in rank}
tracks, foot = [], []
for e in ways.values():
    hw = e.get('tags', {}).get('highway')
    if hw in roads: roads[hw].append(path(pts(e)))
    elif hw == 'track': tracks.append(path(pts(e)))
    elif hw in ('footway', 'path', 'steps'): foot.append(path(pts(e)))
add(f'<path d="{" ".join(tracks)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="{1.1*k}" stroke-linecap="round" stroke-linejoin="round"/>')
add(f'<path d="{" ".join(foot)}" fill="none" stroke="#c9c4b8" stroke-width="{1*k}" stroke-dasharray="3 2.5" stroke-linecap="round"/>')
for r in rank:
    if roads[r]: add(f'<path d="{" ".join(roads[r])}" fill="none" stroke="#d2cfc4" stroke-width="{STYLE[r][1]*k}" stroke-linecap="round" stroke-linejoin="round"/>')
for r in rank:
    if roads[r]:
        col = '#fffbe6' if r == 'secondary' else '#ffffff'
        add(f'<path d="{" ".join(roads[r])}" fill="none" stroke="{col}" stroke-width="{STYLE[r][0]*k}" stroke-linecap="round" stroke-linejoin="round"/>')

# Weg zum Sportplatz hervorheben (Sportplatzstraße)
sp = [e for e in ways.values() if e.get('tags', {}).get('name') == 'Sportplatzstraße']
add(f'<path d="{" ".join(path(pts(e)) for e in sp)}" fill="none" stroke="#c41a1e" stroke-opacity=".55" stroke-width="{2.2*k}" stroke-dasharray="1 5" stroke-linecap="round"/>')

# Straßennamen entlang der Straßen
defs = []
def longest_named(name):
    cand = [e for e in ways.values() if e.get('tags', {}).get('name') == name and 'highway' in e.get('tags', {})]
    # zusammenhängende Kette über gemeinsame Endpunkte
    best = None
    for e in cand:
        p_ = pts(e)
        inside = [q for q in p_ if 0 <= q[0] <= W and 0 <= q[1] <= H]
        L = sum(math.dist(inside[i], inside[i+1]) for i in range(len(inside)-1)) if len(inside) > 1 else 0
        if not best or L > best[0]: best = (L, inside)
    return best
fs_street = 11 if variant == 'desktop' else 12
street_names = ['Remlinger Straße', 'Sportplatzstraße', 'Alte Straße'] if variant == 'desktop' else []
for i, name in enumerate(street_names):
    b = longest_named(name)
    if not b or b[0] < 60: continue
    ps = b[1]
    if ps[0][0] > ps[-1][0]: ps = ps[::-1]
    pid = f'sn{i}'
    defs.append(f'<path id="{pid}" d="{path(ps)}"/>')
    add(f'<text class="street"><textPath href="#{pid}" startOffset="50%" text-anchor="middle">{name.upper().replace("STRASSE","STR.").replace("ß","SS")}</textPath></text>')

def poi(lat, lon, label, glyph, dx=14, dy=5, anchor='start'):
    x, y = P(lat, lon)
    add(f'<g><circle cx="{x:.1f}" cy="{y:.1f}" r="10" fill="#8e8e93" stroke="#fff" stroke-width="2"/>'
        f'<g transform="translate({x:.1f} {y:.1f})" fill="#fff" stroke="#fff">{glyph}</g>'
        f'<text class="poi" x="{x+dx:.1f}" y="{y+dy:.1f}" text-anchor="{anchor}">{label}</text></g>')

CROSS = '<path d="M0 -6v12M-4 -2.5h8" stroke-width="2.2" stroke-linecap="round" fill="none"/>'
TOWN = '<path d="M-6 5v-6l6-4 6 4v6z" stroke="none"/><path d="M-3 5v-3h6v3" fill="#8e8e93" stroke="none"/>'
CLOISTER = '<path d="M-6 5v-5h12v5z M-6 0l6-5 6 5" stroke="none"/>'
BALL = '<circle r="4.5" fill="none" stroke-width="1.6"/><path d="M0 -4.5v9M-4.5 0h9" stroke-width="1"/>'

big = variant == 'desktop'
poi(49.7834161, 9.6817194, 'St. Michael', CROSS, dx=0, dy=-16, anchor='middle')
poi(49.7812571, 9.6791616, 'Rathaus', TOWN, dx=0, dy=-16, anchor='middle')
poi(49.78088382, 9.68034505, 'Benediktushof', CLOISTER, dx=14, dy=18 if big else 18)
pit = [e for e in ways.values() if e.get('tags', {}).get('leisure') == 'pitch' and e.get('tags', {}).get('sport') == 'soccer']
# Sportplatz Holzkirchen = der nördliche bei 49.786
sx_, sy_ = 49.7863, 9.67315
poi(sx_, sy_, 'Sportplatz', BALL, dx=14, dy=5)

# Ortsname
x, y = P(*((49.7852, 9.6880) if variant == 'desktop' else (49.7852, 9.6858)))
add(f'<text class="place" x="{x:.1f}" y="{y:.1f}" text-anchor="middle">Holzkirchen</text>')

# Feuerwehrhaus-Pin
fx, fy = P(49.7799864, 9.6735976)
add(f'''<g>
  <ellipse cx="{fx:.1f}" cy="{fy+1:.1f}" rx="8" ry="3" fill="#000" opacity=".18"/>
  <path d="M{fx:.1f} {fy-1:.1f}L{fx-11:.1f} {fy-29:.1f}H{fx+11:.1f}Z" fill="#c41a1e"/>
  <circle cx="{fx:.1f}" cy="{fy-48:.1f}" r="28" fill="#c41a1e"/>
  <circle cx="{fx:.1f}" cy="{fy-48:.1f}" r="23.5" fill="#fff"/>
  <image href="{logo}" x="{fx-14.5:.1f}" y="{fy-68:.1f}" width="29" height="40" preserveAspectRatio="xMidYMid meet"/>
  <circle cx="{fx:.1f}" cy="{fy:.1f}" r="4" fill="#c41a1e" stroke="#fff" stroke-width="2"/>
  <text class="ff" x="{fx:.1f}" y="{fy+22:.1f}" text-anchor="middle">Feuerwehrhaus</text>
</g>''')

# Richtungsschilder an den Kartenrändern
def chip(x, y, text):
    w = 9 * len(text) + 26 if big else 10 * len(text) + 28
    h = 30 if big else 34
    x = min(max(x, 8), W - w - 8); y = min(max(y, 8), H - h - 8)
    add(f'<g><rect x="{x:.0f}" y="{y:.0f}" width="{w:.0f}" height="{h}" rx="{h/2}" fill="#fff" fill-opacity=".94" stroke="#d6d3c9"/>'
        f'<text class="dest" x="{x + w/2:.0f}" y="{y + h/2 + 5:.0f}" text-anchor="middle">{text}</text></g>')

def exit_point(name, side):
    best = None
    for e in ways.values():
        t = e.get('tags', {})
        if t.get('name') != name: continue
        for q in pts(e):
            v = {'left': -q[0], 'right': q[0], 'top': -q[1]}[side]
            if 0 <= q[1] <= H and (best is None or v > best[0]): best = (v, q)
    return best[1] if best else None

ex = {}
for name, side in [('Nibelungenstraße', 'left'), ('Remlinger Straße', 'top'), ('Alte Straße', 'right'), ('Nibelungenstraße', 'right'), ('Aalbachtalstraße', 'left')]:
    ex[(name, side)] = exit_point(name, side)
print({k: (round(v[0]), round(v[1])) if v else None for k, v in ex.items()}, file=sys.stderr)
open('exits.json', 'w').write(json.dumps({f'{k[0]}|{k[1]}': v for k, v in ex.items()}))

CHIPS = json.loads(open('chips.json').read()).get(variant, []) if __import__('os').path.exists('chips.json') else []
for c in CHIPS: chip(c['x'], c['y'], c['t'])

fs = {'desktop': dict(street=12, place=32, poi=17, ff=18, dest=15), 'mobile': dict(street=13, place=34, poi=18, ff=19, dest=17)}[variant]
style = f'''<style>
text {{ font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, sans-serif; paint-order: stroke; stroke: #fff; stroke-width: 3px; stroke-linejoin: round; }}
.street {{ font-size: {fs['street']}px; letter-spacing: .1em; fill: #858880; font-weight: 600; }}
.place {{ font-size: {fs['place']}px; font-weight: 700; fill: #6b6b6b; stroke-width: 4px; }}
.poi {{ font-size: {fs['poi']}px; font-weight: 600; fill: #55585e; }}
.ff {{ font-size: {fs['ff']}px; font-weight: 700; fill: #1d1d1f; stroke-width: 4px; }}
.dest {{ font-size: {fs['dest']}px; font-weight: 600; fill: #3a3a3c; stroke: none; }}
.attr {{ font-size: 10px; fill: #6f7269; stroke: none; }}
</style>'''
add(f'<rect x="{W-190}" y="{H-18}" width="190" height="18" fill="#fff" fill-opacity=".75"/><text class="attr" x="{W-6}" y="{H-5}" text-anchor="end">Kartendaten © OpenStreetMap-Mitwirkende</text>')

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-label="Karte von Holzkirchen mit dem Feuerwehrhaus">'
       + style + '<defs>' + ''.join(defs) + f'<clipPath id="c"><rect width="{W}" height="{H}"/></clipPath></defs><g clip-path="url(#c)">'
       + '\n'.join(out_parts) + '</g></svg>')
open(out, 'w').write(svg)
print(out, len(svg))
