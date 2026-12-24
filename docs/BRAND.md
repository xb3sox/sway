# Brand

The one guide for how YOVLO looks and sounds. Layout and motion live in [`DESIGN.md`](../DESIGN.md). The colors below are tested against the theme (`apps/extension/src/modules/yovlo/design-md.test.ts`).

## Positioning

**YOVLO is the dating assistant beside your Tinder tab that drafts replies in your voice, and you press send.**

- **Short line (under 12 words):** Sort your chats, reply in your voice, plan real dates.
- **Name:** always "YOVLO", in every language. On the store: "YOVLO: AI dating assistant".
- **Audience:** adults (18+) who use Tinder on a computer, chat in English, Spanish or Arabic, and want fewer stalled chats and more real dates.
- **True today:** chats stay in the browser, no account needed, bring your own AI (built into the browser, on your computer, or your own key), three languages, Copilot (you send) or Autopilot, one Pause for everything.
- **Always say:** YOVLO is not affiliated with or endorsed by Tinder or Match Group. Tinder may restrict automation.
- **Proof points:** real numbers only. None are recorded yet, so we show none.

## Voice

Plain, warm, honest. Short everyday words, sentence case, one idea per line. Say who acts: YOVLO drafts, **you** send.

| Language | Do                                                                       | Don't                                             |
| -------- | ------------------------------------------------------------------------ | ------------------------------------------------- |
| English  | "Nothing is sent or swiped until you resume."                            | "Automation has been suspended."                  |
| English  | "Not sent. Open the chat in Tinder and try again."                       | "Oops! Something went wrong 😅"                   |
| Spanish  | "No se envía ni desliza nada hasta que reanudes."                        | "La automatización ha sido suspendida."           |
| Spanish  | "No enviado. Abre el chat en Tinder e inténtalo de nuevo."               | "¡Ups! Ha ocurrido un error inesperado."          |
| Arabic   | <span dir="rtl">«لا إرسال ولا سحب حتى تستأنف.»</span>                      | <span dir="rtl">«تم تعليق عمليات الأتمتة.»</span>  |
| Arabic   | <span dir="rtl">«لم يُرسل. افتح المحادثة في تيندر وحاول مرة أخرى.»</span> | <span dir="rtl">«عذرًا! حدث خطأ غير متوقع.»</span> |

- Spanish uses "tú". Arabic is written fresh for the reader, right to left, not translated word by word.
- Arabic has one word for each of these, everywhere (`arabic-content.test.ts` in the website, `arabic.test.ts` in the extension):

| English   | Arabic                                | Why                                                                                                                                 |
| --------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Tinder    | <span dir="rtl">تيندر</span>          | The example above already said it, and it takes Arabic prefixes: <span dir="rtl">لتيندر</span>                                      |
| Autopilot | <span dir="rtl">الوضع التلقائي</span> | The guides, FAQ, store and legal texts already said it. Always both words: <span dir="rtl">تلقائي</span> alone is the "Auto" choice |
| Copilot   | <span dir="rtl">وضع المساعد</span>    | Its pair                                                                                                                            |

- Swipe is <span dir="rtl">السحب</span>, not <span dir="rtl">السوايب</span> or <span dir="rtl">التمرير</span>: the plain Arabic word, already on the buttons. A match is <span dir="rtl">مطابقة</span>.
- **Digits are 0-9 in Arabic too**, dates, times and prices included. Prices, API names, counts and Tinder's own numbers already use them, so there are no exceptions. Dates and numbers go through `intlLocale` (`@workspace/shared/utils`). A price reads number first, then the currency.
- No emoji in the interface. Moods are words.

**Words we never use:** "guaranteed", "undetectable", "safe automation", "hack", "unlock", "effortless"; any promise of matches or dates.

## Logo

- The wordmark is hand-lettered, the icon is its lowercase y on an ink tile. Use the files as they are; never redraw, recolor, stretch, rotate or add effects.
- Wordmark: ink on white, or warm white on a dark page. Never on peach or on a photo.
- Icon: its own pale peach letter (`#FFE5D2`) on ink (`#19181B`). That shade belongs to the icon only.
- Keep clear space of half the icon's width on every side. Smallest size: wordmark 60 px wide, icon 16 px (`mark-small.svg` under 48 px).
- Toolbar badge: white with an ink number. It counts chats that need you, not drafts.

## The peach rule

**Peach means yours, and not final yet.** Press send and it turns ink.

| Peach                                             | Never peach                             |
| ------------------------------------------------- | --------------------------------------- |
| A reply or invitation you have not sent           | Pages, headers, heroes, washes          |
| A plan or date that is not confirmed              | Buttons, tabs, avatars, icon circles    |
| Autopilot's message while you can still cancel it | Anything you picked (that is ink)       |
| Your waitlist message before you send it          | Emails and the dashboard: nothing waits |
| The small label that says so ("Draft, not sent")  | Hover, focus, charts, badges            |

- A picture of the product may show a peach draft if it says it is a sample.
- Color never works alone: each state also has a word, and an icon or its own shape.

## Colors

One theme object holds them: `packages/ui/shared/src/styles/themes/colors/orange.ts` and `states.ts` (the key `orange` stays because installs have it stored; no orange is left). Change a color there, run `pnpm --filter @workspace/ui build`, then update this table.

| Job               | Token                    | Light     | Dark      | Where it is used                                         |
| ----------------- | ------------------------ | --------- | --------- | -------------------------------------------------------- |
| Not sent yet      | `draft`                  | `#FFC497` | `#FFC497` | Your draft, your plan and their labels                   |
| Text on not sent  | `draft-foreground`       | `#19181B` | `#19181B` | Ink in both modes                                        |
| Draft edge        | `draft-edge`             | `#8F4F2B` | `#FFC497` | Outline of a draft you can edit                          |
| Sent              | `sent`                   | `#19181B` | `#665D56` | Your words, once they are out                            |
| Text on sent      | `sent-foreground`        | `#FFFFFF` | `#FFFAF5` |                                                          |
| Theirs            | `theirs`                 | `#EFEAE5` | `#322D29` | Their messages, and the initials that stand for a person |
| Text on theirs    | `theirs-foreground`      | `#19181B` | `#FFFAF5` |                                                          |
| Confirmed         | `success`                | `#236548` | `#74BD9A` | A confirmed date or a finished step, always with a check |
| Text on confirmed | `success-foreground`     | `#FFFFFF` | `#19181B` |                                                          |
| Stop              | `destructive`            | `#B8231B` | `#FF6467` | A scam, an error or a delete, with a shield or a word    |
| Text on stop      | `destructive-foreground` | `#FFFFFF` | `#19181B` | Never plain white: it fails on the dark red              |
| Press             | `primary`                | `#19181B` | `#FFFAF5` | The main button and what you picked                      |
| Text on press     | `primary-foreground`     | `#FFFFFF` | `#19181B` |                                                          |
| Focus ring        | `ring`                   | `#19181B` | `#FFFAF5` | Around the control the keyboard is on                    |
| Page              | `background`             | `#FFFFFF` | `#1A1816` | The ground of every screen. No wash                      |
| Card              | `card`                   | `#FFFFFF` | `#25211E` | The next move, a chat with its draft                     |
| Text              | `foreground`             | `#19181B` | `#FFFAF5` | Titles and body                                          |
| Quiet text        | `muted-foreground`       | `#625C57` | `#C9C2BC` | Times, places and hints                                  |
| Line              | `border`                 | `#E6E0DB` | `#49433E` | Between rows and around cards                            |
| Button edge       | `input`                  | `#87807A` | `#8F8780` | Outline of a quiet button or a field                     |

- **How to use a token:** panel and website, `bg-draft text-draft-foreground` (Tailwind) or `var(--draft)`. Emails and other places without CSS variables, `themes.orange.light.draft` with `toHex` from `@workspace/ui`.
- **Quiet fills:** `muted`, `secondary` and `accent` (switch tracks, quiet buttons, hover) share the grey of `theirs`. `popover` is `card`, `sidebar` is `background`.
- **Old names:** `bg-peach` and `text-on-tint` still work and point at `draft` and `draft-foreground`. Do not use them in new code. Only the marketing home and safety page still use them, until #352.
- **Focus ring on a fill:** inside peach the ring is ink in both modes; inside an ink (`primary`) card it is `primary-foreground`. `globals.css` does this for you.
- **Contrast:** text 4.5:1; button and field edges, the focus ring and the edge of an editable draft 3:1. Dividing lines have no limit.
- **Gone:** lavender, butter, violet, persimmon and the pale and dark peach (the icon keeps its own).

## Type

| Use        | Face                     | Style                                 |
| ---------- | ------------------------ | ------------------------------------- |
| Latin      | Plus Jakarta Sans        | Titles 700 to 800, tight; body 400    |
| Arabic     | IBM Plex Sans Arabic     | 400 to 700, no letter spacing         |
| Email      | The reader's system font | Web fonts do not load in many inboxes |
| Code, keys | Geist Mono               | Only where text must line up          |

Sentence case everywhere, no all caps, no second display face. Sizes: `DESIGN.md`.

## Shapes

- **Messages:** round bubbles with one tight corner, yours at the end side, theirs at the start side.
- **Plans:** a box with 12 px corners. **Cards:** 16 px, a 1 px line, no shadow.
- **Buttons and labels:** full pills. Everything mirrors in Arabic.

## Icons

- Lucide, line style, from `@workspace/ui-web/icons`. 20 px with a 1.75 px stroke, 16 px with 2 px.
- Fixed meanings: pencil = draft, clock = not confirmed, check = sent or confirmed, shield = scam or stop.
- Arrows that point the reading way flip in Arabic. Icons never carry meaning without a word.

## Components

| Part          | Rule                                                                                 |
| ------------- | ------------------------------------------------------------------------------------ |
| Main button   | Ink with white text, one per card. Never peach                                       |
| Quiet button  | Outline in button edge, or a grey fill                                               |
| Draft         | Peach bubble, "Draft, not sent" with a pencil above it, brown edge when you can edit |
| Sent          | Ink bubble (warm grey in dark), "Sent by you" with a check                           |
| Their message | Soft grey bubble, no border                                                          |
| Waiting plan  | Peach box with a clock and "not confirmed"                                           |
| Confirmed     | Green with a check and the word                                                      |
| Next move     | Outlined card, not a filled one                                                      |
| Picked option | Ink                                                                                  |
| Selected tab  | A bar and bold text                                                                  |
| Scam, error   | Red outline with a shield or a word                                                  |

## Pictures

- Show the product itself: real captures with made-up people, said to be made up.
- No generated photo of the product or a phone: YOVLO runs on a computer. No stock couples. No photos in the panel.
- No Tinder logo, colors or screens in our art. No fake reviews, user counts or ratings.
- Every picture has alt text in the page's language.

## Motion

Short and calm, never in the way of sending. Rules and values: [`DESIGN.md`, Motion](../DESIGN.md#motion).

## Assets

| Asset                                                              | Size                                       | Licence                                                                              |
| ------------------------------------------------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------ |
| Icon: `apps/extension/store-assets/src/mark.svg`, `mark-small.svg` | Vector                                     | YOVLO                                                                                |
| Icon PNG: `apps/extension/store-assets/icon-1024.png`              | 1024 × 1024                                | YOVLO                                                                                |
| Toolbar icons: `apps/extension/public/icons/`                      | 16, 32, 48, 128 px                         | YOVLO                                                                                |
| Email icon: `apps/web/public/images/email-icon.png`                | 128 × 128, shown at 48                     | YOVLO                                                                                |
| Wordmark: `packages/ui/shared/src/assets/svg/logo-text.svg`        | Vector                                     | YOVLO                                                                                |
| Wordmark PNG: `apps/web/public/images/logo-text.png`               | 898 × 208                                  | YOVLO                                                                                |
| Web icons: `apps/web/src/app/icon.svg`, `apple-icon.png`           | Vector, 180 × 180                          | YOVLO                                                                                |
| Share picture: `apps/web/src/app/opengraph-image.png`              | 1200 × 630                                 | YOVLO                                                                                |
| Store pictures: `apps/extension/store-assets/`                     | 1280 × 800, tiles 440 × 280 and 1400 × 560 | YOVLO                                                                                |
| Panel captures: `apps/web/public/images/panel/`                    | 760 × 1520, 1280 × 800                     | YOVLO                                                                                |
| Photos: `apps/web/public/images/editorial/`                        | 1536 × 1024, 1000 × 1250                   | Generated for YOVLO; the home photo goes                                             |
| Launch film: `media/launch-film/renders/yovlo-launch.mp4`          | 19.6 s                                     | YOVLO; music in `assets/music/CREDITS.md`                                            |
| Plus Jakarta Sans, IBM Plex Sans Arabic, Geist Mono                | Variable or 400 to 700                     | OFL 1.1: `apps/extension/public/fonts/`; Arabic also in `apps/web/src/assets/fonts/` |
| Geist, Geist Mono, Source Serif 4 (mobile template)                | Variable                                   | OFL 1.1: `apps/mobile/public/fonts/`                                                 |
| Geist (launch film)                                                | Variable                                   | OFL 1.1: `media/launch-film/assets/fonts/`                                           |
| Lucide icons                                                       | Vector                                     | ISC                                                                                  |

**Copy and press:** store listing `apps/extension/STORE.md`, emails `marketing/copy/emails.md`, social drafts `marketing/copy/social.md`, press kit `marketing/PRESS.md`, pitch `marketing/deck/OUTLINE.md`.

**Handles:** @yovloapp on X, TikTok, Instagram and Product Hunt. Site: yovlo.co.
