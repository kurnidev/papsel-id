# Official brand assets

## Original logo — unchanged

- Supplied original: `C:/Users/Kurniawan/Documents/Hermest/Design Web Jual Properti/BRAND/PAPSEL.ID Papua Selatan Logo.png`.
- Site copy: `public/brand/logo.png`.
- Both files have the exact SHA-256 `929416ad936018215339fb088abfcba35bc867c56bb6182d4bc6016c4cbc2081`, calculated from their bytes with Node's `crypto` module. The site copy was checked again after favicon generation and remains unchanged.
- Sharp metadata: PNG, 1536 × 1024 pixels, sRGB, 8-bit, **4 channels**, `hasAlpha: true`.
- Exhaustive raw alpha inspection: 1,080,712 fully transparent pixels (alpha 0), 492,152 partially transparent pixels (alpha 1–254), and 0 fully opaque pixels (alpha 255). Alpha range: 0–254.
- Sample RGBA values: `(0,0) = [1,1,1,0]`, `(100,100) = [1,0,0,0]`, `(1535,1023) = [1,2,1,0]`, `(768,0) = [9,28,8,0]`.
- **The black background seen in the image viewer is transparency composited against the viewer's black backdrop, not a solid black rectangle in the source.** RGB values beneath fully transparent pixels are not visible background color. The source includes partially transparent artwork, antialiasing, and diffuse glow; preserve these rather than flattening, removing a guessed background, or changing opacity. The dark navy wordmark naturally has less contrast on dark page backgrounds; prefer a light surface for the complete logo.

## Derived favicon

- Output: `public/favicon.png` (public URL `/favicon.png`).
- Derived solely from the existing illustrated symbol in `public/brand/logo.png`; no alternate logo, redraw, recoloring, added shapes, or distortion.
- Full original and resulting icon were visually inspected. The retained symbol comprises the existing house, map-like silhouette, bird, and connecting swooshes; the wordmark and tagline below it are excluded.
- Source crop: `left: 270, top: 125, width: 1066, height: 539` (right 1336 and bottom 664, exclusive). This retains the right-hand swoosh rather than cropping at the narrower map edge.
- Sharp operation: `.extract({ left: 270, top: 125, width: 1066, height: 539 }).resize(64, 64, { fit: 'contain', position: 'centre', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: 'lanczos3' }).png()`.
- Verified output: 64 × 64 PNG, 4 channels, `hasAlpha: true`; transparent padding preserves the original wide aspect ratio in a square canvas. Output alpha counts: 2,768 transparent, 1,155 partially transparent, 173 opaque pixels. Resampling can yield opaque output pixels even though source maximum alpha is 254; no opacity adjustment was applied.
- Favicon SHA-256: `16d1abf18c12c355e4908d7c38cf81a8a262b558526b252206d2321c7a5abd9d`.
- **Small-size limitation:** this is a detailed, wide illustration, not a supplied purpose-designed square mark. At 64 pixels the bird remains most recognizable while the house/map details soften; at typical 16–32 pixel tab sizes those details may merge further. The generous top/bottom transparent space is intentional aspect-preserving containment, not a missing asset. A future simplified official favicon would require a separately supplied/approved brand asset; none has been invented here.

Only the favicon and this documentation were created for this task. Application metadata and the original logo were not edited.
