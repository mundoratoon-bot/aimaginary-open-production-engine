---
name: shot-qc
description: Technical quality control of generated clips and final cuts with ffmpeg measurements (no AI model, no credits) - duration, aspect, missing audio, frozen or black frames, unexpected cuts, flicker, blur and clipping, with a 0-100 score. Use after every video from Seedance, Kling or any other model and before delivery (revisar clip, control de calidad, comprobar vídeo).
---

# shot-qc

These are measurements, not opinions. They say nothing about whether the shot is good: always look at frames too. When a visual impression and the numbers disagree about freezes, black frames or audio, trust the numbers and say so.

`python3 .claude/skills/shot-qc/scripts/shot_qc.py <video> --duration 8 --ratio 16:9 --audio [--multi-shot] [--static] [--json]`

Needs `ffmpeg` and `ffprobe`. Pass the planned length and ratio, and always `--audio` unless a silent clip was asked for. Add `--multi-shot` for a clip prompted with several shots and for the final film. Add `--static` when a still frame is intended.

| check | flag when |
|---|---|
| duration | off by more than max(0.6 s, 5%) |
| aspect | off by more than 3% |
| no_audio | `--audio` is set and there is no audio stream |
| freeze | a freeze of 1 s or more, including one that runs to the end |
| hold | freezes of 0.5 to 1 s only; common in animation, so treat it as a note |
| black | any black stretch of 0.1 s or more |
| cuts | any hard cut inside a single shot |
| flicker | 95th-percentile luma jump between frames above 12 (0-255) |
| soft | median blur above 10; dark or shallow-focus footage reads higher |
| clipping | very bright or very dark pixels in 5% or more of the frames; common in normal footage, so treat it as a note |

Pass = score of 70 or more and none of freeze, black or no_audio. With `--multi-shot`, freeze and black only cost 5 points each, because fades and title cards are normal in a film: look at each time in `freeze_at` and `black_at`. An audio stream can still be silent: listen, or check it with `volumedetect`. Thresholds were checked on 15 generated clips and 2 edited films; none was a known bad take, so they are still provisional.

A failed check never authorises a new generation. Report it, propose the cheapest fix (trim, regrade, add sound) and ask before spending credits.

## Source
Adapted from [open-higgsfield-skills](https://github.com/mojomast/open-higgsfield-skills) commit `99697cd` (MIT, see `licenses/`).
