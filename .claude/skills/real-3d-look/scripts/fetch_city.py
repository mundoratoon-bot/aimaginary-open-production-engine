#!/usr/bin/env python3
"""Download the real map of an area: buildings, roads, water, green areas and relief.

Source: Overture Maps (built on OpenStreetMap plus other open data) and the
Terrain Tiles relief set, both public on AWS, no key. Needs: pip install pyarrow pillow numpy
  python fetch_city.py WEST SOUTH EAST NORTH OUT_DIR [--release 2026-12-16.0]
Then: python build_city.py OUT_DIR
"""
import argparse, io, json, math, os, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pyarrow.compute as pc
import pyarrow.parquet as pq
import pyarrow as pa
from pyarrow import fs
from PIL import Image

BUCKET = "overturemaps-us-west-2"
LAYERS = {
    "buildings": ("buildings", "building", ["id", "geometry", "names", "height", "num_floors", "min_height", "has_parts", "class", "subtype", "sources"]),
    "parts": ("buildings", "building_part", ["id", "geometry", "building_id", "height", "num_floors", "min_height", "min_floor", "sources"]),
    "roads": ("transportation", "segment", ["id", "geometry", "names", "class", "subtype", "road_flags"]),
    "water": ("base", "water", ["id", "geometry", "names", "class", "subtype"]),
    "land": ("base", "land", ["id", "geometry", "names", "class", "subtype"]),
    "land_use": ("base", "land_use", ["id", "geometry", "names", "class", "subtype"]),
}


def latest_release():
    url = f"https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/"
    with urllib.request.urlopen(url, timeout=30) as r:
        return sorted(re.findall(r"<Prefix>release/([^<]+)/</Prefix>", r.read().decode()))[-1]


def fetch_layer(s3, release, theme, kind, columns, box):
    west, south, east, north = box
    folder = f"{BUCKET}/release/{release}/theme={theme}/type={kind}"
    files = [f for f in s3.get_file_info(fs.FileSelector(folder)) if f.path.endswith(".parquet")]

    def read(info):
        file = pq.ParquetFile(info.path, filesystem=s3, pre_buffer=True)
        names = [file.schema.column(i).path for i in range(len(file.schema))]
        at = {k: names.index(f"bbox.{k}") for k in ("xmin", "xmax", "ymin", "ymax")}
        groups = []
        for g in range(file.num_row_groups):
            stat = lambda k: file.metadata.row_group(g).column(at[k]).statistics
            if stat("xmin").min <= east and stat("xmax").max >= west and stat("ymin").min <= north and stat("ymax").max >= south:
                groups.append(g)
        if not groups:
            return None
        have = [c for c in columns if c in file.schema_arrow.names]
        t = file.read_row_groups(groups, columns=have + ["bbox"])
        b = t["bbox"].combine_chunks()
        keep = pc.and_(pc.and_(pc.less_equal(b.field("xmin"), east), pc.greater_equal(b.field("xmax"), west)),
                       pc.and_(pc.less_equal(b.field("ymin"), north), pc.greater_equal(b.field("ymax"), south)))
        return t.filter(keep).drop(["bbox"])

    with ThreadPoolExecutor(32) as pool:
        tables = [t for t in pool.map(read, files) if t is not None and t.num_rows]
    return pa.concat_tables(tables, promote_options="permissive") if tables else None


def fetch_relief(box, out, zoom=14):
    west, south, east, north = box
    n = 2 ** zoom
    col = lambda lon: (lon + 180) / 360 * n
    row = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    x0, x1, y0, y1 = int(col(west)), int(col(east)), int(row(north)), int(row(south))
    sheet = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png"
            with urllib.request.urlopen(url, timeout=30) as r:
                px = np.asarray(Image.open(io.BytesIO(r.read())).convert("RGB"), np.float32)
            sheet[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = px[..., 0] * 256 + px[..., 1] + px[..., 2] / 256 - 32768
    np.savez_compressed(out / "relief.npz", height=sheet, origin=[x0, y0], zoom=zoom)
    return sheet


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for name in ("west", "south", "east", "north"):
        ap.add_argument(name, type=float)
    ap.add_argument("out", type=Path)
    ap.add_argument("--release")
    a = ap.parse_args()
    box = (a.west, a.south, a.east, a.north)
    if not (a.west < a.east and a.south < a.north):
        ap.error("order is WEST SOUTH EAST NORTH")
    a.out.mkdir(parents=True, exist_ok=True)
    release = a.release or latest_release()
    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=os.environ.get("HTTPS_PROXY") or None)
    counts = {}
    for name, (theme, kind, columns) in LAYERS.items():
        t = fetch_layer(s3, release, theme, kind, columns, box)
        counts[name] = t.num_rows if t else 0
        if t:
            pq.write_table(t, a.out / f"{name}.parquet")
        print(name, counts[name], flush=True)
    h = fetch_relief(box, a.out)
    print("relief", h.shape, float(h.min()), float(h.max()))
    (a.out / "area.json").write_text(json.dumps({"box": box, "release": release, "counts": counts}, indent=1))


if __name__ == "__main__":
    main()
