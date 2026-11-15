# PAPSEL.ID local fonts

These are actual Google Fonts Latin-subset WOFF2 variable fonts, downloaded unchanged. No live Google Fonts request or `next/font/google` build-time fetch is necessary. Only normal/upright styles are included; Inter's variable face includes regular weight 400.

## Sources

Stylesheet used to discover the exact Latin font URLs:

https://fonts.googleapis.com/css2?family=Inter:wght@100..900&family=Plus+Jakarta+Sans:wght@200..800&display=swap

Request user-agent: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36`

A shortened user-agent initially returned TTF static faces. Retrying with the full modern-browser user-agent returned the intended WOFF2 variable faces. The `/* latin */` blocks were selected, not `latin-ext`.

| Family | Local file | Weight range | Bytes | Google Fonts source |
| --- | --- | --- | --- | --- |
| Inter | `public/fonts/inter-latin-variable.woff2` | 100–900 | 48256 | https://fonts.gstatic.com/s/inter/v20/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2 |
| Plus Jakarta Sans | `public/fonts/plus-jakarta-sans-latin-variable.woff2` | 200–800 | 27348 | https://fonts.gstatic.com/s/plusjakartasans/v12/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko20yw.woff2 |

SHA-256:

```text
3100e775e8616cd2611beecfa23a4263d7037586789b43f035236a2e6fbd4c62  inter-latin-variable.woff2
153fc85b70298beeb1d61a5f723331649e7f23bb77302a66e61cb3e2fbdb5e79  plus-jakarta-sans-latin-variable.woff2
```

## CSS guidance

The following is guidance only; no application stylesheet was edited. Serve the files from `/fonts/` using the existing `public/` convention. Use Inter for body/UI and Plus Jakarta Sans for headings as appropriate.

```css
@font-face {
  font-family: 'Inter';
  src: url('/fonts/inter-latin-variable.woff2') format('woff2');
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}

@font-face {
  font-family: 'Plus Jakarta Sans';
  src: url('/fonts/plus-jakarta-sans-latin-variable.woff2') format('woff2');
  font-style: normal;
  font-weight: 200 800;
  font-display: swap;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}

body {
  font-family: 'Inter', system-ui, sans-serif;
}

h1, h2, h3 {
  font-family: 'Plus Jakarta Sans', 'Inter', system-ui, sans-serif;
}
```

These Latin subsets cover the ordinary Latin alphabet used in Indonesian. Other scripts, extended Latin characters not listed above, and italic styles require additional assets or system fallback.

## License

Both families are distributed under the SIL Open Font License 1.1. Upstream license copies are included alongside the assets:

- `public/fonts/inter-OFL.txt`: https://raw.githubusercontent.com/google/fonts/main/ofl/inter/OFL.txt
- `public/fonts/plusjakartasans-OFL.txt`: https://raw.githubusercontent.com/google/fonts/main/ofl/plusjakartasans/OFL.txt

## Verification

- Both downloads begin with the WOFF2 `wOF2` signature, not HTML.
- Parsed 48-byte WOFF2 headers: recorded file lengths equal actual byte counts, reserved fields are zero, compressed lengths fit, and table counts are nonzero (Inter: 21; Plus Jakarta Sans: 20).
- Actual saved files were loaded as base64-backed `FontFace` objects in a Chromium browser. Both `FontFace.load()` promises resolved with `status: 'loaded'`, confirming browser font decoding succeeds.
- SHA-256 values above were calculated from the downloaded binaries.
- Application files were not edited; no app build was run for this asset-only task.
