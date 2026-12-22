# SPEC: One reply, one Saturday

```text
GOAL:    The viewer sees one unanswered message become a confirmed date, and remembers
         "it drafts the reply, I send it, and my chats stay in my browser".
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps
TIME:    19 s x 30 = 570 frames. Music: a public-domain bed at 110 bpm, cut so its fill lands on the Send click (9.6 s) and a new phrase starts on the date card (9.9 s). Five sound effects sit on visible actions (two clicks, iris whoosh, Confirmed pop, mark hit).
LOOK:    ground #F3F1EE flat, no texture; ink #0B0B0E; one accent #F2490C on one word a shot,
         and as the full ground of the payoff (shot 4) only.
         Display: Geist 700, 104 to 150 px, tracking -3%. Quiet lines: Geist 500, 34 to 44 px.
         Medium: the real YOVLO side panel, captured at 3x from the built extension with
         fictional demo data (capture.cjs). Panel pieces show at 1.3 to 1.6 times their real size.
         Depth: one panel shadow, 0 30 px 80 px at 14% ink. No grain, no vignette, no glow.
OBJECTS: the chat bubble, the Chats list, the Suggested reply card, the Send button and the
         date card are all the product's own pixels. The cursor is a plain arrow, 76 px tall.
MOTION:  enter expo.out or power4.out; camera power2.inOut, 0.5 to 0.6 s; exit power3.in,
         0.2 to 0.3 s; one spring (back.out 1.4) on the Confirmed pill. Word stagger 3 frames.
SHOTS:
  1  f0-72     Hook. The bubble "Coffee, always. What about you?" at 1.7x; reads "Lina replied",
               then "Your move". Blur-swaps to shot 2.
  2  f72-174   Chats list, whole panel on the right; reads "YOVLO sorts your chats". Camera
               pushes to Lina's row ("Ready"); the cursor clicks it. Match cut on the click.
  3  f174-309  The Suggested reply card fills the right; its three options, the edit box and
               the actions arrive in turn; reads "Replies in your voice". Camera pushes to
               Send; reads "You press send"; the cursor clicks. Iris from the click.
  4  f297-405  Orange ground. The date card "Date with Lina, Sat 7:00 PM, Little Owl Café"
               lands at 1.45x; reads "Plan real dates"; the Confirmed pill pops once.
  5  f405-570  Ground floods back to light. Reads "Your chats stay in your browser". Then the
               end card: the mark rises, YOVLO wipes in, "AI dating assistant",
               "For Chrome and Edge", the not-affiliated line. Holds 2 s.
BANNED:  dark void with small floating UI; glow, particles; glass cards; everything centred;
         every element fading and sliding up; titles that drift after landing; three cards in
         a row; a title over a dimmed screenshot; the logo docked in a corner; any invented
         screen, number or store link; the word Tinder in titles.
QA:      f0 not empty; f120 list readable; f240 all three options visible; f285 cursor on
         Send; f340 date card and pill sharp; f450 claim inside title-safe; f540 end card.
```

Result: `renders/yovlo-launch.mp4`, 19.6 s, H.264 and AAC.

## Creative calls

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

## Storylines not built

### B. Five chats, one evening

- **Device and form:** life before and after; split screen to one.
- **What you see:** five chat rows compete for attention, then collapse into the one that is your turn.
- **First two seconds:** five real rows from the Chats list stacked edge to edge.
- **Beats:** five rows → "Your turn 3" filter → one chat → draft → send → end card.
- **Look:** as the built film (LOOK above), list rows as full-width bands.
- **Sound:** busy ticks that thin out to one note.

### C. Stays here (the bold one)

- **Device and form:** type carries the argument; one frame that rebuilds.
- **What you see:** the privacy promise first, in giant type, and the product proves it line by line from Settings.
- **First two seconds:** "Your chats stay in your browser" at full width.
- **Beats:** claim → "What YOVLO stores" card → your own AI → drafts → end card.
- **Look:** ink type on the light ground, orange for one word a shot.
- **Sound:** near silence, one soft hit on each proof.
