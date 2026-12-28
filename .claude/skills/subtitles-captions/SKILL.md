---
name: subtitles-captions
description: Make SRT or styled ASS captions from a script or timed transcript and burn them in with ffmpeg (no credits), sized for horizontal, square or vertical video. Use for films with speech or lyrics that need plain, readable subtitles (subtítulos, SRT, incrustar subtítulos).
---

# subtitles-captions

Needs `ffmpeg` and `ffprobe`. Timing comes from one of two files:

- **Script:** `{"shots": [{"duration_s": 4, "narration": "..."}]}`. Each line spans its whole shot, so timing is approximate. If the film uses crossfades, add `"assembly": {"xfade": 0.3}`.
- **Transcript** (matches the voice better): `{"segments": [{"start": 0.4, "end": 2.1, "text": "..."}]}`, from any transcription tool. This skill does not transcribe audio.

```bash
S=.claude/skills/subtitles-captions/scripts/make_srt.py
python3 $S --manifest script.json --out film.srt --burn film.mp4 --burned film_captioned.mp4 --run
python3 $S --segments segments.json --out film.srt --aspect 9:16   # SRT only
```

Without `--run` it prints the ffmpeg command. The burned copy is a new file: never write over the clean film.

- Two lines at most: 42 characters per line in 16:9, 32 in 1:1 and 4:5, 24 in 9:16, where captions also sit about 20% up, above the app buttons.
- Check spelling and accents, then look at a frame of the burned film.
- Deliver the SRT too, even when captions are burned in.
- Styled captions: import `scripts/captions.py` from Python. `to_ass([(start, end, text)], width, height, {"style": "bold"})` returns an ASS file; styles are classic, bold, neon and box. Burn it with `-vf ass=file.ass`. Word-by-word animated captions are not covered here.

## Source
Adapted from [open-higgsfield-skills](https://github.com/mojomast/open-higgsfield-skills) commit `99697cd` (MIT). `captions.py` comes from [mondo-music-video](https://github.com/hodgemann/mondo-music-video) (Apache-2.0). See `licenses/`.
