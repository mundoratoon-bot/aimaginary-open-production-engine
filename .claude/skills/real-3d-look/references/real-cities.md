# Real cities

```bash
pip install pyarrow pillow numpy scipy shapely
python scripts/fetch_city.py -79.565 8.935 -79.485 9.005 work/panama   # WEST SOUTH EAST NORTH
python scripts/build_city.py work/panama
PAGE=city.html node scripts/shoot.mjs work out "bay=data=panama&from=-79.5135,8.9625,210&to=-79.522,8.978,40&fov=42"
node scripts/fly.mjs work out/flight flight.json 3                      # camera flight, resumable
```

`from` and `to` are longitude, latitude and metres above the sea. `sun=247,11` is compass direction and height. `raw` shows plain blocks, useful as a grey guide.

**Data.** Overture Maps, monthly release on AWS, no key. It carries OpenStreetMap's buildings, roads and water, and fills gaps with footprints from Google and Microsoft. Relief: Terrain Tiles on AWS. OpenStreetMap's own servers (Overpass, Geofabrik) are not needed.

**Credit, required when it is shown to anyone:** "© OpenStreetMap contributors, Overture Maps Foundation".

## What is real and what is not

Positions, outlines, streets, coast and hills are real. Heights depend on the map; `build_city.py` prints the count. Panama City bay, release 2026-12-16.0: 151 measured, 9,675 from floors (3.3 m each), 14,891 estimated at 4-12 m. Say so when showing it.

Invented: windows, wall and roof colours, roof plant rooms, most trees, land under buildings the map leaves standing in the sea, and the podium of a tall block mapped as one outline. A tower with no height in the map comes out as a low house: look for gaps in a known skyline and add `height` by hand, with its source. Towers are straight extrusions, so twisted or tapered landmarks need their own model.

## Choosing the shot

- Works from about 80 m up and 500 m away. It is not street level: no doors, signs or cars.
- Sun to one side of the camera. Water in front is where the finish shows most.
- Keep the edge of the downloaded area out of frame, or fetch a larger box.
