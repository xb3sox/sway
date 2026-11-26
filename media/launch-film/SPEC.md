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
