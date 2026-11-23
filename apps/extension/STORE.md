# Store submission notes (Chrome Web Store, Edge Add-ons)

Copy these into the store dashboards. Keep them in step with `wxt.config.ts`
and the privacy policy (`packages/cms/.../privacy-policy/en.mdx`).

## Single purpose

YOVLO is a dating assistant for Tinder on the web: it sorts your chats, drafts
replies in your voice, and helps you plan dates, from a side panel.

## Permission justifications

| Permission                                                                 | Why                                                                                                                                                            |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                                                                  | Keeps matches, chats, drafts and settings on the device (local-first).                                                                                         |
| `sidePanel`                                                                | YOVLO's whole interface is a side panel next to Tinder.                                                                                                         |
| Host `https://tinder.com/*`, `https://*.tinder.com/*`                      | Reads the open Tinder page to list chats and, only when the user taps Send or turns Autopilot on, types and swipes there.                                      |
| Host `https://images-ssl.gotndr1.com/*`                                    | Reads a match's photo only when the user turns on photo-based openers, to describe it to their chosen AI.                                                      |
| Host: the YOVLO site                                                        | Sign-in, plan check, YOVLO Cloud AI and opt-in sync.                                                                                                            |
| Optional hosts (`https://*/*`, `http://localhost/*`, `http://127.0.0.1/*`) | Asked one site at a time, only when the user adds an AI provider (a hosted API, their own https endpoint, or a local server such as Ollama). Never at install. |

No `cookies`, `tabs`, `history`, `webRequest` or `scripting` permission.

## Remote code

None. All code ships in the package. Fonts are bundled (no Google Fonts).

## Data use declarations

Collected (and why):

- **Personally identifiable info** (email, name): only if the user signs in, to run their account.
- **Website content** (chat text, profile text on Tinder): processed to write drafts. Stays on the device unless the user picks an online AI, in which case it goes to that AI to write the reply.
- **User activity** (counts of swipes and sends): on the device; sent only with opt-in sync or opt-in usage stats.

Not collected: health, financial or payment info (the payment provider handles cards), authentication info for other sites, location, web history.

Certify:

- Not sold to third parties.
- Not used or transferred for purposes unrelated to the single purpose.
- Not used or transferred to determine creditworthiness or for lending.

## Listing text

**Name:** YOVLO: AI dating assistant

**Short description (≤132 chars):** Sort your Tinder chats, get replies in your voice, and plan real dates. Local-first and private by design.

**Description:**

YOVLO sits in a side panel next to Tinder on the web and helps you turn matches into dates.

- Today: who needs a reply, who went quiet, and what to do next
- Drafts in your voice, in English or Arabic, ready to edit or send
- Date planning when a chat is ready for it
- Copilot (you send) or Autopilot (YOVLO sends safe replies for you), and Pause at any time
- Your own AI: built-in browser AI, Ollama or LM Studio on your computer, or your own API key. Or YOVLO Cloud AI on a paid plan.

Private by design: your chats stay in your browser. No account needed. Nothing sold, nothing used for ads.

YOVLO is not affiliated with or endorsed by Tinder or Match Group.

**Category:** Social & Communication (Chrome) / Social (Edge)

**Age:** 18+ (dating content).
