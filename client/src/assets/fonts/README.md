# Site fonts

The site's four typefaces, served from the site itself: Manrope, Source Sans 3, Sora and IBM Plex Mono. `client/src/styles/fonts.css` declares them and `client/index.html` preloads the three files nearly every page needs.

They used to load from Google Fonts after the page had drawn. Text was laid out in a system font and laid out again when the real font arrived, which made pages jump while loading. Serving the files here, and asking for them first, removes that second layout and two connections to another company's servers.

## Files

WOFF2 files copied unchanged from the Fontsource packages on the npm registry, which repackage the Google Fonts releases:

| Typeface | Package | Character sets kept |
| --- | --- | --- |
| Manrope (variable weight) | `@fontsource-variable/manrope` 6.0.0 | Latin, Latin Extended, Greek, extra symbols |
| Source Sans 3 (variable weight) | `@fontsource-variable/source-sans-3` 6.0.1 | Latin, Latin Extended, Greek, extra symbols |
| Sora (variable weight) | `@fontsource-variable/sora` 6.0.1 | Latin, Latin Extended, extra symbols |
| IBM Plex Mono 400 and 500 | `@fontsource/ibm-plex-mono` 6.0.1 | Latin, Latin Extended, extra symbols, symbols |

Latin covers English and French. Greek and the symbol sets cover formula pages (μ, Δ, ≤, √). Cyrillic and Vietnamese are left out because no page uses them. A browser downloads a file only when a page shows a character from it.

To update a typeface, replace its files with the same file names from a newer package version and check the pages that use it.

## Licences

All four are licensed under the SIL Open Font License 1.1. Each licence text, with its copyright notice, is in this folder as `<typeface>-OFL.txt`.
