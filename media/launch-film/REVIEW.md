# Review: YOVLO launch film

`renders/yovlo-launch.mp4`: 19.6 s, 1920 x 1080, 30 fps, H.264, AAC. Music bed and five sound effects.

## Creative calls

- Built storyline A, "One reply, one Saturday": one message becomes a confirmed date.
- Not built (see `STORYLINES.md`): B "Five chats, one evening", C "Stays here".
- Every product pixel is the real side panel, captured by `capture.cjs` from the built extension with fictional demo data. Nothing is redrawn.
- The three reply options appear one after another in the film. In the product they arrive together.
- The film goes from Send straight to a confirmed date. In the product the date is confirmed by the user after the match says yes.
- Titles follow the store listing copy. "Tinder" appears only inside the product's own text and in the not-affiliated line.

## Measured and looked at

- `hyperframes check`: 0 errors. Layout, motion, contrast and runtime clean.
- Looked at: the beat sheet, five seam strips, the phone sheet, and 17 single frames.
- The rendered file was probed (codec, size, length) and two frames were read back.
- Nobody has watched it at full speed. Sound was measured, not heard: hits at 5.40, 9.58, 9.86, 11.08 and 16.11 s against pictures at 5.39, 9.57, 9.7 to 10.1, 11.05 and 16.1 s; With music: -15.6 LUFS, true peak -1.2 dB, no clipping, no silent gaps.

## Warnings kept on purpose

- Music is a free CC0 track from Freesound (`assets/music/CREDITS.md`), chosen from its tags and measurements, not by ear. The beat tracker found no usable grid, so the cut point comes from the track's onsets.
- Effects are from the HyperFrames bundled library (`assets/sfx/`), levels in `index.html`.
- `timeline_track_too_dense` (two scenes hold 4 to 5 timed clips) and `duplicate_media_discovery_risk` (the Confirmed pill reuses the date screenshot on purpose).

## Weakest shot

The Send beat (7.9 to 9.7 s) is a small move down the card, not a real push, because a closer crop cut the draft text. With more time: capture the Send row as its own wider state.

## Redo

```sh
pnpm with-env pnpm --filter extension build:chrome
node media/launch-film/capture.cjs apps/extension
npx hyperframes check media/launch-film
npx hyperframes render media/launch-film -o media/launch-film/renders/yovlo-launch.mp4
```

`npx hyperframes preview media/launch-film` opens the editable preview.
