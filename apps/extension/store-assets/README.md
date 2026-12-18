# YOVLO store assets

Everything here is rendered from code, so it stays consistent and can be redone after a UI change.

| Source (`src/`)                         | Output                                                                                                                            |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `mark.svg` (48px and up)                | `icon-1024.png`, `../public/icons/48.png`, `128.png`, web `apple-icon.png`                                                        |
| `mark-small.svg` (heavier, for 16-32px) | `../public/icons/16.png`, `32.png`                                                                                                |
| `art.html` + `ui/*.png`                 | `promo-small-440x280.png`, `promo-marquee-1400x560.png`, `screenshot-1..4-1280x800.png`, Arabic `screenshot-ar-1..3-1280x800.png` |
| `art.html#og`                           | web `opengraph-image.png` (1200x630)                                                                                              |

The web app's `src/app/icon.svg` is a copy of `mark-small.svg`; its `favicon.ico` holds that mark at 16, 32 and 48px.

Brand: light and warm. Porcelain `#FAF8F5`, Espresso `#251B19`, Persimmon `#FA5425` (decorative; text uses `#BC3209` for contrast), tints Peach `#FFE1CC`, Lavender `#EADCF8`, Butter `#FFF0BE`, Plus Jakarta Sans (Arabic: IBM Plex Sans Arabic), one thin connecting line. The mark tile stays `#F2490C`. The panel header uses the same mark (`components/panel/logo.tsx`).

Redo (repo root):

```sh
pnpm with-env pnpm --filter extension build:chrome
node apps/extension/store-assets/src/capture.cjs   # real panel, fictional demo data
node apps/extension/store-assets/src/render.cjs    # all PNGs at exact sizes
```

Demo data is fictional (no real people, photos or chats). No Tinder branding is used.
