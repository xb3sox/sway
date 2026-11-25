# YOVLO store assets

Everything here is rendered from code, so it stays consistent and can be redone after a UI change.

| Source (`src/`)                         | Output                                                                                  |
| --------------------------------------- | --------------------------------------------------------------------------------------- |
| `mark.svg` (48px and up)                | `icon-1024.png`, `../public/icons/48.png`, `128.png`                                    |
| `mark-small.svg` (heavier, for 16-32px) | `../public/icons/16.png`, `32.png`                                                      |
| `art.html` + `ui/*.png`                 | `promo-small-440x280.png`, `promo-marquee-1400x560.png`, `screenshot-1..4-1280x800.png` |

Brand: primary `#F2490C` (the panel's orange theme), ink `#0B0B0E`, Geist (the panel's font). The panel header uses the same mark (`components/panel/logo.tsx`).

Redo (repo root):

```sh
pnpm with-env pnpm --filter extension build:chrome
node apps/extension/store-assets/src/capture.cjs   # real panel, fictional demo data
node apps/extension/store-assets/src/render.cjs    # all PNGs at exact sizes
```

Demo data is fictional (no real people, photos or chats). No Tinder branding is used.
