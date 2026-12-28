---
name: talking-heads-3d
description: Make heads or characters rap, sing or talk with exact lip sync by building a plain grey 3D head clip first and restyling it with a video model (Muse Video 2.0). Use for floating rapping heads, a lip-synced song or line, or driving a character from a real face video (cabezas 3D que rapean, lip sync exacto, captura facial).
---

# Talking heads: 3D clip first, video model second

The 3D clip decides mouth, timing, turns and expression. A face sheet decides
who the person is. The video model only joins the two. Method from the
marktechstudios.com guide "Make floating rapping heads" (25 Dec 2026).

## Setup

`bash scripts/setup.sh [DIR]` (default `~/talking-heads-3d`; about 10 GB, no
account needed). It installs Google GNM (Apache 2.0) and Demucs (MIT), and
downloads the head model and a phoneme model. It ends with a self-test.
Hosts needed: github.com, PyPI, huggingface.co, us.aws.cdn.hf.co,
cas-server.xethub.hf.co, dl.fbaipublicfiles.com. ffmpeg must be installed.

## Steps

1. **Audio.** 10 to 30 s with one clear voice, plus its lyrics as text. Give each
   head 2.5 to 3.5 s and change heads in the gaps between words. Only use a song
   the user has the rights to, or one they will add from the platform's library.
2. **Timing.** `demucs --two-stems vocals`, then `scripts/phonemes.py vocals.wav`.
   The model hears sounds, not words: correct its list against the lyrics.
   Measure voice loudness per frame.
3. **3D clip.** GNM Head, 24 fps, flat background, head only, closed under the jaw.
   One mouth shape per sound; P, B and M shut the lips fully; the jaw opens more
   on loud words; start each shape slightly early. One light expression per
   phrase in brows, eyes and cheeks only. Small nods on the beat.
   To drive it from a real face video instead, use GNM Prediction
   (`gnm/prediction/README.md` in the GNM repo; about 3.5 GB more).
   Check every P, B and M frame. Export one MP4 per head and the times when the
   lips are shut. The user watches it with sound before anything is paid for.
4. **Face sheet.** Seedream 5.5, 16:9, 2K: three views of one invented adult's
   head on flat mid-grey (front; three-quarter; front with the mouth wide open),
   no neck or clothes. Marks, tattoos and jewellery on the same side in all three.
5. **Restyle.** Muse Video 2.0, one run per head: the 3D clip as video reference,
   the sheet as image reference. References must be at least 4 s long, so pad the
   clip. The prompt says: follow @Video1's framing, timing and every mouth shape
   frame by frame, restyle it, do not continue it; the grey head is the person in
   @Image1; the lips are fully shut at [TIMES]; expressions at the same strength,
   no bigger and no smaller; flat background in [COLOUR].
   Run one head, watch it with sound, then the rest.
6. **Join.** Cut each clip by frame count, concatenate, and put the original audio
   back over the whole piece.

Quote every paid step and get approval before running it.

## When it comes out wrong

- Lips off: fix the 3D clip first; rerun the model only if the 3D is right.
- Mouth drifts at the end: write out the last mouth shapes with their times.
- Moustache hides the lips: say it sits above the top lip, both lips visible.
- Tall hair is cut off: make the 3D head smaller and lower in the frame.
- The model refuses the song: send the clip without sound; step 6 restores it.

## Limits

The setup is tested. The whole pipeline, from song to finished video, is not:
the mouth shapes have to be built and tuned per piece. Do not use the face of a
real person who has not agreed to it.
