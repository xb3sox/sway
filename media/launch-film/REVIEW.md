# Review: YOVLO launch film

`renders/yovlo-launch.mp4`: 19.6 s, 1920 x 1080, 30 fps, H.264, no sound.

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
- Nobody has watched it at full speed. Sound was not made, so nothing was heard.

## Warnings kept on purpose

- `film_silent`: no music source was available in this run. Add a track with `/media-use`, then land the date card (9.9 s) and the mark (16.1 s) on strong beats.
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
