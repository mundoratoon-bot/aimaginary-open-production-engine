---
name: real-3d-look
description: Make a three.js or Blender scene look real instead of like plastic - photographed or computed sky, water with true reflections, textures, soft shadows, ambient occlusion, waterfalls, glass, sunlit air, path tracing, colour grade - and build real cities from OpenStreetMap data (Overture) with measured heights and relief. Also the route from a 3D flight to photos, clips and an interactive page. Use on its own whenever a 3D scene, previz, location, building, city or tour is built or looks fake. Triggers - "3D realista", "ciudad en 3D", "OpenStreetMap", "que parezca real", "se ve de plástico", "agua realista", "render", "maqueta realista", "make it look real", "realistic 3D", "city in 3D".
---

# Real 3D look

A finish applied to a scene whose shapes are already right. Everything here runs locally and spends no credits.
Method: Omnya Lab's free guide "How to use Opus 5.6 to build any 3D", retold and corrected against current packages. Code: ours.

## Rules

1. **Shapes first, then light, then grade.** Say the plan and a time estimate before building.
2. **One step at a time.** Render the same view before and after, look at both, then go on. Say what must not change ("no wall, tree or camera moves").
3. **Never deliver a frame you have not opened.** Report what is still wrong.
4. **Real measurements, with a source beside each.** No source: mark it as an estimate.
5. **Steps up to the render are free. Anything on Higgsfield is quoted and waits for the user's OK.**

## Start

```bash
mkdir work && cd work && cp <skill>/assets/* . && npm install     # pinned versions, see below
node <skill>/scripts/shoot.mjs . out before=steps= after=         # headless stills, no GPU needed
```

`assets/look.js` is the library; `assets/demo.js` shows every step wired in the right order. `?steps=1,2,3` turns on only those steps, `?ao` shows the occlusion alone, `?live` animates.

**Keep three at 0.187.0.** Checked in the npm packages: `GTAOPass` is gone in 0.188.0; `PCFSoftShadowMap`, which the guide asks for, is gone since 0.186 (`PCFShadowMap` replaces it); `WebGLPathTracer` needs `three-gpu-pathtracer` 0.0.28, not the latest.

## The twelve steps

| # | step | in `look.js` | needed for |
|---|---|---|---|
| 1 | HDRI sky and matching sun | `hdriSky`, or `codeSky` with no file | everything outdoors; always first |
| 2 | water shader | `waterMaterial` | sea, lake, pool |
| 3 | planar reflection | `PlanarMirror` | calm water near buildings |
| 4 | textures in metres | `surface` or CC0 photos | every surface |
| 5 | normal maps | `normalTexture` | stone, soil, wood |
| 6 | soft shadows | `softShadows` | always |
| 7 | ambient occlusion | `ambientOcclusion` | contact between objects |
| 8 | particles | `waterfall` | falls, mist |
| 9 | reflective glass | `glassMaterial`, `paneTilt` | facades |
| 10 | volumetric light | `VolumetricLight` | haze, depth |
| 11 | path tracing | not in the library | still interiors |
| 12 | colour grade | `colorGrade` | always last |

Values, what to check after each one and known traps: `references/twelve-steps.md`.

## Real cities

`scripts/fetch_city.py` downloads the real buildings, roads, water, parks and relief; `scripts/build_city.py` turns them into a scene. Details, limits and the required credit line: `references/real-cities.md`.

## From 3D to film or page

`references/film-from-3d.md`: camera flight, cheap preview, photos from frames, clips, interactive page.

- Simple property model in one offline HTML file: skill `maqueta-3d-casas`. Panoramas: `recorrido-360`.
- **The guide video depends on the model.** Kling 4.0 video-edit takes the finished 3D video. Happy Wan copied the look of a coloured 3D guide and gave a video game look; give it a flat grey guide, and use these realistic stills as image references.
- After generating: `shot-qc`, `continuity-check`, `film-assembly`.
