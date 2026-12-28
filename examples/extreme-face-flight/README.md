# Extreme face flight, v2

**Guía en español, paso a paso, sin Blender: [GUIA.md](GUIA.md)**

One unbroken 28 s camera flight: portrait, chin, lips, nose, eye, forehead, hair, other eye, iris, pupil.
Method from the "Extreme camera control with AI" guide by @sferro21. Head mesh: ICT-FaceKit (MIT), downloaded on first run.

    pip install bpy scipy pillow && mkdir -p out
    python previz.py all                 # or a list of seconds: python previz.py 0,1,2
    ffmpeg -framerate 24 -i fr/%04d.png -vf "fade=out:st=26.9:d=0.4,format=yuv420p" -crf 16 out/previz.mp4
    python sheet.py sheet.png 0,1,2 3    # contact sheet with camera heights

Colours (`C`) and `STUBBLE` at the top of `previz.py` are placeholders until there is a selfie.
`render_prompt.md` holds the video-model prompt. Its times must match the previz.

v2 of the previz fixes three frames (22.9-23.0 s) where the background showed through behind the iris.
