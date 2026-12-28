---
name: continuity-check
description: Check adjacent shots for continuity breaks (cast, wardrobe, props, vehicles, light, grade, screen direction, position) in the plan and in the rendered frames, and report findings with proposed fixes - never edits, never generates. Use before locking a cut, after replacing a take, or when asked "do these cut together?" (revisar continuidad, raccord, saltos entre planos).
---

# continuity-check

1. **List every join** (shot N to shot N+1) in cut order. Set aside breaks the user called intentional (time jump, costume change, flashback).
2. **Plan level:** cast and look, props (carried, set down, or appearing from nowhere), vehicles, place, time of day, weather, screen direction (180° rule), gaze, and where a person ends in N against where they start in N+1.
3. **Frame level:** extract the last frame of N and the first frame of N+1, open both images and compare the same points. No separate vision model is needed.
   ```bash
   ffmpeg -y -sseof -0.2 -i N.mp4 -update 1 N_out.png
   ffmpeg -y -i N1.mp4 -frames:v 1 N1_in.png
   ```
4. **Classify** each finding as *break* (must fix), *drift* (should fix) or *note*, and give the evidence: frames, and the plan fields involved. Without evidence, say "check", never "break".
5. **Propose the cheapest fix first:** trim or reorder, regrade, edit the keyframe, start the next shot from the last frame, and only then a new take.
6. **Report** one row per join, breaks first, and end with what was not checked and why.

## Hard rule
This skill writes nothing to the plan or the films and spends no credits. The user decides which fixes to apply.

## Source
Adapted from [open-higgsfield-skills](https://github.com/mojomast/open-higgsfield-skills) commit `99697cd` (MIT), whose method summarises [ZeroField](https://github.com/fagemx/ZeroField) (MIT). See `licenses/`.
