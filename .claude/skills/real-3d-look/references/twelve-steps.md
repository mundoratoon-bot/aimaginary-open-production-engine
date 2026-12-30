# The twelve steps

Values come from the guide unless marked **ours**. Look at the image after every step.

**1. Sky.** 4K golden-hour HDRI (Poly Haven, CC0) as background and environment; sun light from the same direction, about `#ffd2a1`; ACES, exposure 1. Washed out: lower `environmentIntensity`. **Ours:** `codeSky` computes a sky with clouds when no file is at hand. Open the HDRI before using it: the "sunset" file of `@pmndrs/assets` is a photo of Venice, buildings included, and at 512 px it blurs.
Check: shadows point away from the sun; clouds keep detail.

**2. Water.** Two normal maps moving in opposite directions, tiles of 6 m and 25 m at 0.03 and 0.05 m/s. `#2f7f80` by the shore to `#0b3440` deep. Fresnel F0 0.02.
Check: dark looking down, bright far away; no grid. Without step 3 it reflects one flat colour and looks like sand.

**3. Reflection.** Mirror the camera at water height, clip what is below, bend by 0.02. Phones: half size, every second frame. Put the water itself in `mirror.hidden`.
Check: objects touch their reflection at the waterline.

**4. Textures.** CC0 2K colour and roughness; sRGB on colour only; anisotropy 8; real scale (2 m stone). `surface` makes procedural ones; photos look better.
Check: same stone size everywhere; no repeat seen from the air.

**5. Normal maps.** OpenGL convention, no colour space, roughness 0.6-0.9.
Check: bumps go out. If they go in, flip `normalScale.y`.

**6. Shadows.** Sun only, 4096, bias -0.00025, fitted tightly to what the camera sees, sun at 15-20 degrees. Areas over 500 m need two maps.
Check: objects touch their shadow; no stripes; shadows bluish, not black.

**7. Occlusion.** After the render pass, before the output pass. Radius 2 m outdoors, 0.5 m indoors, 16 samples. Pass particles in `ignore`. **Ours:** pass leaves and other holed textures in `cutouts`; GTAOPass alone treats each leaf card as a full rectangle and leaves black blocks. The guide asks to darken indirect light only; GTAOPass darkens everything, so keep `intensity` about 0.8.
Check with the occlusion alone on screen: no halo, no rectangles, no flicker.

**8. Waterfall.** 40,000 drops in one draw call, up to 25 m/s, stretched by speed; 1,500 mist sprites at 5%; no depth writing. Phones: 8,000.
Check: it speeds up as it falls; mist fades out.

**9. Glass.** Roughness 0.05, tilt each pane up to 0.3 degrees, curtains or lamps in one of five. **Ours:** the guide's metalness of 0.25 turned milky in full sun; 0.85 with a darker colour kept the reflection. By day keep lit windows faint.
Check: the reflection moves with the camera and breaks between panes.

**10. Sunlit air.** Half resolution, 24 steps against the shadow map, density halving every 60 m.
Check: distance gets paler, black stays black near the camera. If the whole image looks yellow, halve the density.

**11. Path tracing.** For still interiors: when the camera stops, `WebGLPathTracer`, 6 bounces, 2x2 tiles, `filterGlossyFactor` 0.5, 500 samples, 400 ms fade; or Blender Cycles. **Not tested here**, and it needs a real graphics card.
Check: the ceiling takes colour from the floor; no bright dots.

**12. Grade.** After tone mapping: LUT at 60%, light vignette, fine grain. Darkest 1% close to black.
Check: white walls stay white; it holds on a phone at full brightness.
