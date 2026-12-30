#!/usr/bin/env python3
"""Turn the files of fetch_city.py into a scene for assets/city.js.

Needs: pip install pyarrow pillow numpy scipy shapely
  python build_city.py DIR      # writes DIR/city.json, DIR/ground.jpg, DIR/terrain.bin
Coordinates: metres from the centre of the area, x east, z south.
Prints how many heights are measured, counted from floors, or estimated.
"""
import json, math, random, sys
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage

FLOOR = 3.3      # metres per floor when only the number of floors is known
CELL = 10        # terrain grid, metres
TEXTURE = 8192   # ground picture, pixels on the long side
ROADS = {"motorway": 16, "trunk": 14, "primary": 12, "secondary": 10, "tertiary": 8, "residential": 6.5, "unclassified": 6, "living_street": 5, "service": 4, "pedestrian": 5}


def main():
    folder = Path(sys.argv[1])
    west, south, east, north = json.loads((folder / "area.json").read_text())["box"]
    lon0, lat0 = (west + east) / 2, (south + north) / 2
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
    width, depth = (east - west) * kx, (north - south) * ky
    rnd = random.Random(1)

    def load(name):
        path = folder / f"{name}.parquet"
        if not path.exists():
            return []
        t = pq.read_table(path)
        shapes = shapely.transform(shapely.force_2d(shapely.from_wkb(t["geometry"].to_pylist())), lambda c: np.column_stack([(c[:, 0] - lon0) * kx, -(c[:, 1] - lat0) * ky]))
        cols = [c for c in t.column_names if c not in ("geometry", "names", "sources", "road_flags")]
        rows = t.select(cols).to_pylist()
        names = [n and n.get("primary") for n in t["names"].to_pylist()] if "names" in t.column_names else [None] * len(rows)
        for r, g, n in zip(rows, shapes, names):
            r["g"], r["name"] = g, n
        return rows

    polygons = lambda g: [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > 1]
    buildings, parts, roads, water, land, use = map(load, ("buildings", "parts", "roads", "water", "land", "land_use"))

    # ---- ground picture and water mask
    scale = TEXTURE / max(width, depth)
    size = (round(width * scale), round(depth * scale))
    px = lambda c: [((x + width / 2) * scale, (z + depth / 2) * scale) for x, z in np.asarray(c)]
    picture, mask = Image.new("RGB", size, "#8d8a7f"), Image.new("L", size, 255)
    draw, wet = ImageDraw.Draw(picture), ImageDraw.Draw(mask)

    def fill(rows, color, test):
        for r in rows:
            if test(r):
                for p in polygons(r["g"]):
                    draw.polygon(px(p.exterior.coords), fill=color)
    is_wood = lambda r: r["subtype"] == "forest" or r["class"] in ("nature_reserve", "wetland", "scrub") or r["subtype"] == "protected"
    is_green = lambda r: r["subtype"] in ("park", "golf", "grass", "horticulture") or r["class"] in ("grass", "park", "garden", "cemetery", "golf_course")
    fill(use, "#6f7a4b", is_green); fill(land, "#6f7a4b", is_green)
    fill(land, "#3f5230", is_wood); fill(use, "#3f5230", is_wood)
    fill(land, "#c9b48c", lambda r: r["class"] in ("beach", "sand"))
    fill(use, "#5d8a4c", lambda r: r["class"] == "pitch")
    for r in sorted(roads, key=lambda r: ROADS.get(r["class"], 0)):
        w = ROADS.get(r["class"])
        if w and r["g"].geom_type == "LineString":
            pts = px(r["g"].coords)
            draw.line(pts, fill="#a9a59b", width=max(1, round((w + 3) * scale)), joint="curve")
            draw.line(pts, fill="#4c4d50", width=max(1, round(w * scale)), joint="curve")
    fill(water, "#58b6c4", lambda r: r["class"] == "swimming_pool")
    sea = [r for r in water if r["class"] != "swimming_pool"]
    for r in sea:
        for p in polygons(r["g"]):
            wet.polygon(px(p.exterior.coords), fill=0)
            for hole in p.interiors:
                wet.polygon(px(hole.coords), fill=255)
    # Buildings standing in open water: the map lacks their land (new islands, piers).
    at = lambda x, z: mask.getpixel((min(size[0] - 1, max(0, int((x + width / 2) * scale))), min(size[1] - 1, max(0, int((z + depth / 2) * scale)))))
    afloat = [r["g"] for r in buildings if r["g"].area > 100 and at(r["g"].centroid.x, r["g"].centroid.y) == 0]
    if afloat:
        for p in polygons(shapely.unary_union([g.buffer(70) for g in afloat]).buffer(-35)):
            wet.polygon(px(p.exterior.coords), fill=255)
    grain = np.random.default_rng(1).normal(0, 6, (size[1], size[0], 1))
    Image.fromarray(np.uint8(np.clip(np.asarray(picture, np.float32) + grain, 0, 255))).save(folder / "ground.jpg", quality=88)

    # ---- terrain: relief with the buildings smoothed out, and a clean shore
    nx, nz = int(width / CELL) + 1, int(depth / CELL) + 1
    x, z = np.meshgrid(np.linspace(-width / 2, width / 2, nx), np.linspace(-depth / 2, depth / 2, nz))
    relief = np.load(folder / "relief.npz")
    n, (ox, oy) = 2 ** int(relief["zoom"]), relief["origin"]
    lon, lat = lon0 + x / kx, np.radians(lat0 - z / ky)
    rows, cols = ((1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * n - oy) * 256, ((lon + 180) / 360 * n - ox) * 256
    # Satellite relief counts roofs as ground: keep the lowest nearby value, then smooth.
    calm = ndimage.gaussian_filter(ndimage.minimum_filter(relief["height"], 7), 4)
    height = ndimage.map_coordinates(calm, [rows, cols], order=1, mode="nearest")
    small = np.asarray(mask.resize((nx * 2, nz * 2), Image.BILINEAR)) > 127
    shore = (ndimage.distance_transform_edt(small) - ndimage.distance_transform_edt(~small)) * CELL / 2
    shore = ndimage.gaussian_filter(shore, 1)[::2, ::2][:nz, :nx]
    ground = np.where(shore > 0, np.minimum(np.maximum(height, 3), 0.25 * shore + np.maximum(shore - 40, 0)), np.maximum(0.12 * shore, -14)).astype(np.float32)
    ground.tofile(folder / "terrain.bin")
    level = lambda px_, pz: float(ndimage.map_coordinates(ground, [[(pz + depth / 2) / depth * (nz - 1)], [(px_ + width / 2) / width * (nx - 1)]], order=1, mode="nearest")[0])

    # ---- buildings
    tally = {"measured": 0, "from_floors": 0, "estimated": 0}
    out = []

    def top_of(r, area):
        if r.get("height"):
            tally["measured"] += 1; return r["height"], True
        if r.get("num_floors"):
            tally["from_floors"] += 1; return r["num_floors"] * FLOOR + 1, True
        tally["estimated"] += 1
        return (rnd.uniform(4, 8) if area < 400 else rnd.uniform(6, 12)), False

    def add(g, low, high, name=None):
        for p in polygons(g):
            ring = np.asarray(shapely.geometry.polygon.orient(p.simplify(0.4), 1.0).exterior.coords)[:-1]
            c = p.representative_point()
            out.append({"p": [round(v, 1) for v in ring.ravel()], "y": round(max(1.5, level(c.x, c.y)), 1), "a": round(low, 1), "b": round(high, 1), "s": rnd.randrange(1000), **({"n": name} if name else {})})

    owners = {p["building_id"] for p in parts if p.get("height") or p.get("num_floors")}
    whole = {b["id"]: b for b in buildings}
    for p in parts:
        if p["building_id"] not in owners:
            continue
        parent = whole.get(p["building_id"], {})
        if not (p.get("height") or p.get("num_floors")):
            p = {**p, "height": parent.get("height"), "num_floors": parent.get("num_floors")}
        low = p.get("min_height") or (p.get("min_floor") or 0) * FLOOR
        high, _ = top_of(p, p["g"].area)
        if high > low:
            add(p["g"], low, high, parent.get("name"))
    for b in buildings:
        if b["id"] in owners:
            continue
        high, known = top_of(b, b["g"].area)
        if high > 60 and b["g"].area > 2200:
            # The outline of a block with one height: a podium with the tower set back on it.
            core, step = b["g"], 0
            while core.area > 1300 and step < 40:
                step += 1; core = b["g"].buffer(-step)
            add(b["g"], 0, 18, b["name"])
            if not core.is_empty:
                add(max(polygons(core) or [b["g"]], key=lambda q: q.area), 18, high, b["name"])
        else:
            add(b["g"], b.get("min_height") or 0, high, b["name"])

    # ---- trees: the mapped ones, then woods and parks filled at random
    trees = [[r["g"].x, r["g"].y, rnd.uniform(5, 9)] for r in land if r["class"] == "tree" and r["g"].geom_type == "Point"]
    mapped = len(trees)
    for rows_, test, spacing in ((land + use, is_wood, 11), (land + use, is_green, 24)):
        for r in rows_:
            for p in (polygons(r["g"]) if test(r) else []):
                x0, z0, x1, z1 = p.bounds
                x0, z0, x1, z1 = max(x0, -width / 2), max(z0, -depth / 2), min(x1, width / 2), min(z1, depth / 2)
                if x1 <= x0 or z1 <= z0:
                    continue
                count = int((x1 - x0) * (z1 - z0) / spacing ** 2)
                pts = np.random.default_rng(len(trees)).uniform((x0, z0), (x1, z1), (count, 2))
                shapely.prepare(p)
                trees += [[float(a), float(b), rnd.uniform(6, 13 if spacing < 20 else 9)] for a, b in pts[shapely.contains_xy(p, pts[:, 0], pts[:, 1])]]
    roofs = shapely.STRtree([b["g"] for b in buildings])
    points = shapely.points([(t[0], t[1]) for t in trees]) if trees else []
    hit = set(roofs.query(points, predicate="intersects")[0].tolist()) if trees else set()
    trees = [[round(t[0], 1), round(level(t[0], t[1]), 1), round(t[1], 1), round(t[2], 1)] for i, t in enumerate(trees) if i not in hit and at(t[0], t[1]) > 0]

    (folder / "city.json").write_text(json.dumps({"origin": [lon0, lat0], "metres": [kx, ky], "size": [width, depth], "grid": [nx, nz], "heights": tally, "buildings": out, "trees": trees}, separators=(",", ":")))
    print(json.dumps({"solids": len(out), "heights": tally, "mapped_trees": mapped, "trees": len(trees), "size_m": [round(width), round(depth)]}))


if __name__ == "__main__":
    main()
