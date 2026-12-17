# Redesign plan

Tracking issue: #269. Design system source: [`DESIGN.md`](../../DESIGN.md). Status per
surface: [`coverage.md`](coverage.md). Evidence: [`verification.md`](verification.md).

## Direction

Modern chemistry hybrid, as one system:

- **Lead (about 60%)**: warm porcelain and persimmon, bold contemporary type (Plus Jakarta
  Sans), comfortable density, one main action per context.
- **Emotion (about 25%)**: editorial photographs of adults and one connecting line. Website
  only. The panel stays operational.
- **Precision (about 15%)**: dark mode is the same system on obsidian, quiet and exact.

Only the "Editorial romance" board reached this work. Palette and type come from the written
brief; the board supplied the photography and the line idea, not its burgundy or its serif
headlines.

## Decisions

| Decision                                                                        | Why                                                                |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Name stays YOVLO, logo untouched                                                | Brand rule; the boards use a concept name                          |
| Action colour is a deeper persimmon (`#BC3209`), vivid `#FA5425` is for artwork | White on `#FA5425` is 3.3:1                                        |
| One Latin family, one italic accent word on the website                         | Restraint; fewer font files                                        |
| Panel keeps five tabs                                                           | Smoke tests and users rely on them; no evidence yet for four       |
| Photos are generated illustrations, labelled in alt text                        | No real users or testimonials exist                                |
| CTAs keep the store-or-waitlist logic                                           | No store listing is live                                           |
| No "S" letterform                                                               | The product is YOVLO; the line stands for connection, not a letter |

## Phases

| #   | Phase                            | State                                                                                                                       |
| --- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 1   | Audit and baseline               | Done: [`audit.md`](audit.md), `screens/before/`                                                                             |
| 2   | Plan                             | This file                                                                                                                   |
| 3   | Tokens and shared foundations    | Done                                                                                                                        |
| 4   | Motion foundations               | Tokens and rules done ([`motion.md`](motion.md)); panel screen transitions, draft swap, send check and press feedback built |
| 5   | Today, Chats, reply              | Today, reply and Chats list search done                                                                                     |
| 6   | Rest of the panel                | Token-only                                                                                                                  |
| 7   | Marketing site                   | Hero and product band done; other sections token-only                                                                       |
| 8   | Dashboard, auth, admin, emails   | Token-only; emails not started                                                                                              |
| 9   | Localisation and responsive pass | Partial (see verification)                                                                                                  |
| 10  | Independent review               | Codex review of the branch (result in the pull request); no design review by a person yet                                   |

## Next, in order

1. Phone performance on the landing page (#290).
2. Chats list: keyboard movement between rows; shared-element list-to-chat motion.
3. Shared kit controls under 44 px (back button, tab switch, reply-box icons).
4. Remaining marketing routes (`/pricing`, `/safety`, `/contact`, legal, blog) and the header and footer.
5. Arabic for the dashboard and admin strings that are still English.
6. Spanish review, keyboard and screen reader walkthroughs, recordings and motion demos.
