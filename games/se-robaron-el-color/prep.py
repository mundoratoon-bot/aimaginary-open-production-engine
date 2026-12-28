"""Overture / OpenStreetMap parquet (osm/) -> data/city.json. Units: metres, x east, z south, stored in decimetres."""
import duckdb, json, math, sys
import numpy as np, shapely
from shapely import wkb
from shapely.geometry import box, LineString
from shapely.ops import unary_union, transform
from shapely.strtree import STRtree
OSM = sys.argv[1] if len(sys.argv) > 1 else 'osm'
LON0, LAT0 = -79.53, 8.966
MX, MZ = 111320 * math.cos(math.radians(LAT0)), 110605
X0, X1, Z0, Z1 = -1700, 2700, -2600, 2100
AREA = box(X0, Z0, X1, Z1)
con = duckdb.connect()
geom = lambda b: transform(lambda x, y, z=None: ((x - LON0) * MX, -(y - LAT0) * MZ), wkb.loads(bytes(b)))
q = lambda s: con.sql(s.replace('@', OSM + '/')).fetchall()
def polys(o):
    if o.is_empty: return []
    if o.geom_type == 'Polygon': return [o]
    return [p for k in getattr(o, 'geoms', []) for p in polys(k)]
flat = lambda cs: [int(round(v * 10)) for c in cs for v in c[:2]]
rings = lambda p: [flat(p.exterior.coords[:-1])] + [flat(r.coords[:-1]) for r in p.interiors if shapely.Polygon(r).area > 60]

# water -> land polygons
W = [shapely.make_valid(geom(b)) for b, in q("select geometry from '@water.parquet' where subtype in ('ocean','canal','river','water','reservoir','lake')")]
water = unary_union([p for w in W for p in polys(w)]).intersection(AREA.buffer(50))
land = AREA.difference(water).simplify(1.2)
LAND = [rings(p) for p in polys(land) if p.area > 300]
G = [shapely.make_valid(geom(b)) for b, in q("""select geometry from '@land_use.parquet' where subtype in ('park','recreation','golf','cemetery') or class in ('grass','park')
  union all select geometry from '@land.parquet' where subtype in ('forest','shrub','grass','wetland')""")]
green = unary_union([p for g in G for p in polys(g)]).intersection(land).simplify(1.5)
GREEN = [rings(p) for p in polys(green) if p.area > 150]

# roads and the driving graph (split at the map's own connectors)
WID = dict(motorway=11, trunk=11, primary=11, secondary=10, tertiary=8.5, residential=7, unclassified=7, living_street=6, service=4.5, pedestrian=6)
nodes, edges, roads, cut = {}, [], [], []
def node(cid, p):
    if cid not in nodes: nodes[cid] = [len(nodes), round(p.x, 1), round(p.y, 1)]
    return nodes[cid][0]
for b, cl, name, con_, acc, fl in q("select geometry,class,names.primary,connectors,access_restrictions,road_flags from '@segment.parquet' where subtype='road'"):
    if cl not in WID: continue
    flags = {v for f in (fl or []) for v in (f['values'] or [])}
    if 'is_tunnel' in flags: continue
    g = geom(b)
    if not AREA.buffer(-15).contains(g): continue
    w = WID[cl] * (.7 if 'is_link' in flags else 1)
    one = any(a['access_type'] == 'denied' and (a['when'] or {}).get('heading') == 'backward' for a in (acc or []))
    s = g.simplify(.35)
    roads.append([list(WID).index(cl), round(w, 1), name or '', flat(s.coords)])
    if 'is_bridge' not in flags: cut.append(s.buffer(w / 2 + .3, cap_style='flat'))
    if cl in ('service', 'pedestrian'): continue
    cs = sorted(con_, key=lambda c: c['at'])
    for a, c in zip(cs, cs[1:]):
        if c['at'] - a['at'] < 1e-6: continue
        piece = shapely.ops.substring(g, a['at'], c['at'], normalized=True)
        if piece.length < .5: continue
        P = piece.simplify(.35)
        edges.append([node(a['connector_id'], shapely.Point(P.coords[0])), node(c['connector_id'], shapely.Point(P.coords[-1])), int(one), round(w, 1), name or '', flat(P.coords)])
tree = STRtree(cut)

# buildings
SKIP = ('F&F Tower', 'JW Marriott Panama')
rng = np.random.default_rng(7)
parts = {}
for b, bid, h, f, mh in q("select geometry,building_id,height,num_floors,min_height from '@building_part.parquet'"):
    parts.setdefault(bid, []).append((geom(b), h, f, mh or 0))
B, st, foot = [], dict(measured=0, floors=0, estimated=0), None
for b, i, h, f, name in q("select geometry,id,height,num_floors,names.primary from '@building.parquet'"):
    o = shapely.make_valid(geom(b))
    if not AREA.contains(o.centroid): continue
    if name == 'F&F Tower': foot = [[x, -y] for x, y, *_ in polys(o)[0].exterior.coords]
    if name in SKIP or (name or '').startswith('Basílica Metropolitana'): continue
    if h: st['measured'] += 1
    elif f: st['floors'] += 1; h = f * 3.35 + 1
    else: st['estimated'] += 1; h = float(np.clip(3.4 + rng.random() * 3 + math.sqrt(o.area) * .09, 3.4, 14))
    ps = parts.get(i); L = [(o, h, 0)]
    if ps and sum(p[0].area for p in ps) > .6 * o.area: L = [(p, ph or (pf * 3.35 + 1 if pf else h), mh) for p, ph, pf, mh in ps]
    for p, ph, mh in L:
        hit = [cut[k] for k in tree.query(p, 'intersects')] if mh < 4 else []
        if hit: p = p.difference(unary_union(hit))
        for k in polys(p.simplify(.25)):
            if k.area < 12: continue
            B.append([round(ph, 1), round(mh, 1), flat(shapely.geometry.polygon.orient(k, 1).exterior.coords[:-1])])
print('buildings', st, sum(st.values()), 'pieces', len(B), 'roads', len(roads), 'edges', len(edges), 'nodes', len(nodes))
D = dict(area=[X0, X1, Z0, Z1], stats=st, foot=foot, land=LAND, green=GREEN, nodes=[n[1:] for n in nodes.values()], edges=edges, roads=roads, buildings=B)
with open('data/city.json', 'w') as f:   # one record per line, so diffs and readers cope
    f.write('{\n' + ',\n'.join(json.dumps(k) + ':' + ('[\n' + ',\n'.join(json.dumps(r, separators=(',', ':'), ensure_ascii=False) for r in v) + '\n]' if isinstance(v, list) and k not in ('area', 'foot') else json.dumps(v)) for k, v in D.items()) + '\n}\n')
