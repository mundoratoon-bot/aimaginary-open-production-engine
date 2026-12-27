---
name: higgsfield-mcp-3
description: Route work to the five Higgsfield MCP 3.0 commands - /3d (3D models), /use-roblox (Roblox Studio), /anime (anime clips, episodes and films), /music (songs, instrumentals, soundtracks) and /sfx (sound design on a finished video). Use when a request needs a 3D model or GLB, rigging, a Roblox game or scene, anime, music, or sound effects, in English or Spanish (modelo 3D, juego de Roblox, anime, música, banda sonora, efectos de sonido).
---

# Higgsfield MCP 3.0

The commands live on the Higgsfield connector and are updated there. This skill
only picks the right one; it does not copy their instructions.

## How to run one

1. Find the Higgsfield tools (with ToolSearch if they are deferred). The server
   prefix depends on the name the user gave the connector. If there is no
   Higgsfield connector, say so and stop.
2. Call `get_preset_instructions` with the command below as `preset`, and follow
   what it returns. Load it fresh each time.
3. Quote the exact request before generating and get the user's approval of the
   price. Quoting is free. Check `balance` first.

| Need | `preset` | Free quote |
| --- | --- | --- |
| Model from text or photos; retexture, remesh, split, rig, animate | `/3d` | `generate_3d` with `get_cost: true` |
| Whole 3D scene, or new camera angles of one place | `/3d-jutsu` | per its instructions |
| Roblox game, combat, effects, interface | `/use-roblox` | none for editing Studio |
| Anime clip, scene, episode, series or film | `/anime` | `estimate_video_cost`, `estimate_image_cost` |
| Song, own lyrics, instrumental, music for a video | `/music` | `estimate_audio_cost` |
| Effects placed on the frames of a finished video | `/sfx` | library sounds use no credits; `estimate_audio_cost` for generated ones |

## Limits

- `/use-roblox` edits only through a plugin on the computer that runs Roblox
  Studio. Never install it in a cloud session. The remote bridge is read-only.
- `/anime` makes clips of 3 to 45 seconds. Anything longer is many clips planned
  and assembled as a film, each one paid.
- `/music` returns an audio file, not a video. Its instructions name
  `/video-montage` to put the track on the picture.
- With `/music` and `/sfx` on one video, lay the music first and then run `/sfx`,
  so the effects are levelled against the music and mastered once.
- `/3d` from one photo invents the sides the photo does not show. Rigging works
  on figures with two arms and two legs.
