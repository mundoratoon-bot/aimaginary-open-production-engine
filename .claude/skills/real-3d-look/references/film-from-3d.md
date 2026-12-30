# From 3D to film and page

The guide's example was one house with a 32 s flight.

1. **Build** from measurements, each with its source in a file. Separate scripts for building, interiors and landscape. Show six views at half size and wait for notes. They needed about ten rounds.
2. **Light and colour** as a separate pass with everything else locked. Same six views beside the old ones. Sun must land on the floors; grass seen from above burns first.
3. **One flight**, 24 fps, steady speed, 1.5 m eye height indoors. Ray cast on every frame so the camera never crosses a wall, door or tree. Look for holes from above. Something alive at the start and at the end.
4. **Preview, then final.**

| | preview | final |
|---|---|---|
| size | half | 1920x1080 |
| frames | every second one | all, 24 fps |
| samples (Cycles) | 16 | 32, motion blur |
| files | JPG | one PNG per frame, so it can resume |

Time five frames in different places and give the total before launching. Theirs: 8.6 s a frame on a Mac Studio.

**Steps 1-4 already give a finished film for no credits.** Decide after that whether to pay for the rest.

5. **Photos.** Cut every 4 s. Each cut frame to Seedream 5.5, 2K, 16:9: image 1 is the 3D frame (camera and shapes), image 2 the first approved photo (light and materials). The photo that ends a piece starts the next.
6. **Clips.** Kling 4.0 video-edit, 4 s: guide video is the same 4 s of 3D, with the two photos as start and end images. Make one, show it, then the rest in a row. Guide file: 24 fps, `yuv420p`, square pixels, 97 frames.
   `ffmpeg -framerate 24 -i %04d.png -frames:v 97 -vf "scale=1920:1080,setsar=1" -pix_fmt yuv420p -c:v libx264 -crf 14 guide.mp4`
   Their failures: "Input video is invalid" (wrong fps, pixel format or aspect), a glass wall that became solid (check every opening), visible joins when mixing old and new clips.
7. **Page.** Map with a pin, flight down, roof lifts, the room under the pointer lights up, a click goes in. Tower: floor, then its view. Stadium: seat, then its view. Train or plane: class, then seat. Must work on a phone.

## Cost

Quote again before each job; prices move.

| | guide | quoted 2026-12-30 |
|---|---|---|
| photo, 2K | 1.5 credits | 1.5 |
| 4 s clip, 1080p | 18 | 15 (720p: 10) |
| 32 s flight, clips only | 180 (8 clips, 2 redone) | 120 if none is redone |

## The Happy Wan route, cheaper

Quoted 2026-12-30: 8 s at 480p, 8 credits. It takes image and video references together, but not start or end images at the same time.

1. Render the flight twice: finished, and grey (`raw` in the query of `city.html`).
2. Turn two or three finished frames into photos with Seedream 5.5, keeping every shape. Compare each with its 3D frame: no tower added, moved or removed.
3. Grey flight as `video_references`, approved photos as `image_references`, and a prompt that says the video is only a diagram of the camera move.
4. Compare the result with the 3D flight at the same seconds, then upscale the approved clip.

**Tested 2026-12-30** on an 8 s flight over Panama City: photos of frames 0, 96 and 191 (4.5 credits), then one 480p clip (8). Six frames compared with the 3D flight: same camera path and same main towers at the same seconds, filmed look. Make the photo with the most towers first and give it to the others as the light reference. Watch for: the photo step added a low spit of land that was not in the 3D, and it stayed in the clip; native sound came back very quiet (mean -38.7 dB), so raise it with ffmpeg.

**Not tested here:** Blender, and Kling video-edit with a guide video plus start and end images together. Confirm in the model's schema before paying.
