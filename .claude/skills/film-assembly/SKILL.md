---
name: film-assembly
description: Join approved clips into a film with ffmpeg (no credits) - one size and fps, cuts or crossfades, voice lines and effects placed over ducked music, clip audio kept, LUT, loudness, and 16:9, 9:16, 1:1 or 4:5 export. Use when the shots and audio are approved and need assembling (montar vídeo, unir clips, exportar).
---

# film-assembly

`python3 .claude/skills/film-assembly/scripts/assemble.py --clips s01.mp4 s02.mp4 --keep-audio 0 1 --music bed.wav --voice 1.5:line.wav --aspect 16:9 --out film.mp4 [--run]`

Without `--run` it only prints the ffmpeg command. Needs `ffmpeg` and `ffprobe`. It overwrites `--out`, so give every version its own name (`film_v02.mp4`) and never write over a source clip.

1. **Keep the generated sound.** Clip audio is dropped unless you list the clip in `--keep-audio` (indexes start at 0). List every clip with sound worth keeping, or the film comes out without it.
2. Place voice lines with `--voice START:FILE` and effects with `--sfx START:FILE`, in seconds. `--narration` takes one finished read.
3. Hard cuts are the default; `--xfade 0.3` crossfades every join. `--beats beats.txt` moves crossfades to the nearest beat.
4. `--durations` and `--ins` set how much of each clip to use and where it starts.
5. Music is ducked under speech, the mix is normalised to -14 LUFS (`--lufs`) and fades out over the last 1.5 s. `--lut look.cube --lut-mix 0.6` grades the picture.
6. **Another ratio is a centred crop.** 16:9 to 9:16 loses about two thirds of the width; check the framing before delivering.
7. Afterwards run `shot-qc` with `--multi-shot --audio`, and add captions with `subtitles-captions`.

This covers clean assembly only. Motion graphics, kinetic type and effect edits belong to the editing skills.

## Source
Adapted from [open-higgsfield-skills](https://github.com/mojomast/open-higgsfield-skills) commit `99697cd` (MIT); beat-snapped cuts follow [motionfield](https://github.com/jalajbhandula/motionfield) (MIT). See `licenses/`.
