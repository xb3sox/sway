# YOVLO store assets

Everything here is rendered from code, so it stays consistent and can be redone after a UI change.

| Source (`src/`)                      | Output                                                                                              |
| ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `mark.svg` (48px and up)             | `icon-1024.png`, `../public/icons/48.png`, `128.png`, web `apple-icon.png`                          |
| `mark-small.svg` (compact sizes)     | `../public/icons/16.png`, `32.png`                                                                  |
| `pictures.json` + `art.html` + `ui/` | `en/`, `es/`, `ar/`: small tile 440x280, marquee 1400x560, four screenshots 1280x800                |
| Same                                 | Web `public/images/share/` (1200x630) and `public/images/panel/` (blog, 1200x800), one per language |

`pictures.json` lists every picture: size, place, words and alt text in each language. The panel's own words come from `packages/i18n`.

The web app's `src/app/icon.svg` is a copy of `mark-small.svg`; its `favicon.ico` holds that mark at 48px.

The ink tile uses the lowercase y from the wordmark. Keep the peach letter on #19181B.

## Redo

From the repo root, after `pnpm install`. No secrets, accounts or running website:

```sh
node apps/extension/store-assets/src/capture.cjs   # builds the panel, takes src/ui/
node apps/extension/store-assets/src/render.cjs    # draws every picture and icon
```

The captures use a fixed clock, so an unchanged panel gives the same picture (a run can still move a few pixels by one shade). Look at each changed picture, also at a quarter of its size.

## When to retake

Before a release, let this decide:

```sh
node apps/extension/store-assets/src/capture.cjs --check
```

It takes new captures in a temporary folder, compares them and the drawn pictures with the saved files, names each stale picture and exits 1 if there is one. It needs a browser and a build, so it is not part of the unit tests or CI: run it by hand.

It cannot judge what the pictures say. Also retake or rewrite them when:

- What the pictures claim changed: where Autopilot is available, what stays in the browser, what the AI receives.
- A store changed its image rules.

## Rules

- One picture says one thing, readable at a quarter of its size.
- People are fictional: no photos, no numbers, no reviews, no Tinder logo or colors.
- A draft says "Sample draft, not sent" in its language. Peach is only for what is not sent or not confirmed.
- Where Autopilot is named, so is "not available in the EU, EEA and UK".
- No free drafts offer in a picture until its legal text is approved. `capture.cjs` stops if one is in view.
- `src/modules/yovlo/store-pictures.test.ts` checks sizes, languages, alt text and colors.

| Store                                                                                   | Screenshots                                               | Tiles                                       |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------- |
| [Chrome](https://developer.chrome.com/docs/webstore/images)                             | 1 to 5 per language, 1280x800, square corners, no padding | 440x280 and 1400x560, one for all languages |
| [Edge](https://learn.microsoft.com/microsoft-edge/extensions/publish/publish-extension) | Up to 6 per language, 1280x800                            | 440x280 and 1400x560, per language          |
