# Launch plan

Plan only. The agent drafts; the owner posts, replies and spends. Sources: `marketing/BRAND.md`, `apps/extension/STORE.md`, `apps/extension/PRD.md`, `media/launch-film/SPEC.md`. Channel ranking, CAC hypotheses and the creator pilot: `marketing/CHANNELS.md`. Post drafts: `marketing/copy/social.md`.

## Launch day (T)

T is the first weekday after both store listings (Chrome Web Store and Edge Add-ons) are live and the landing page links to them. Pick a Tuesday, Wednesday or Thursday. Product Hunt days start at 00:01 Pacific; every T-time below is Pacific.

Do not launch until all of these are true:

- [ ] Chrome and Edge listings approved and public (`apps/extension/STORE.md`).
- [ ] Landing page and Safety page live; both carry the not-affiliated line.
- [ ] YOVLO Plus checkout tested end to end (STORE.md, "YOVLO Plus (billing) — owner setup", step 5).
- [ ] Each link in `copy/social.md` has its UTM tag and opens the right store page.
- [ ] Owner has 4 free hours on T to answer comments.

## Rules for every channel

- Say it on every post or in the first comment: "YOVLO is not affiliated with or endorsed by Tinder or Match Group. Tinder may restrict automation."
- Never use the words in BRAND.md "Words we never use"; never promise matches or dates; no invented numbers (BRAND.md proof points are TBD until testers report).
- Lead with Copilot (you press send). Mention Autopilot only with its safeguards (opt-in, 10-second cancel, one Pause).
- No "Tinder" in titles or thumbnails (film SPEC rule); use "dating apps on the web" or "your chats".
- No paid upvotes, vote rings, fake accounts or undisclosed creator posts.
- Every link carries `?utm_source=<channel>&utm_medium=<organic|creator|paid>&utm_campaign=launch`.

## Timeline

| Day       | Owner | Task                                                                                                                                                                                                      | Done when                                           |
| --------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| T-14      | Agent | Cut the launch film (`media/launch-film/renders/yovlo-launch.mp4`) to 9:16: three clips of 7 to 12 s (hook "Your move", "Replies in your voice", "Plan real dates") with burned-in captions in en and ar. | Three vertical clips per language in `media/`       |
| T-14      | Owner | Create or claim handles: X, TikTok, YouTube, Product Hunt maker profile, Reddit account (posting history matters, see Reddit below).                                                                      | Handles saved in the password manager               |
| T-13      | Owner | Pick the affiliate tool and set commission and cookie window (`CHANNELS.md` Affiliate spec).                                                                                                              | Test affiliate link records a test checkout         |
| T-12      | Agent | Product Hunt draft: name, tagline (≤60 chars), description, 4 store stills, the film, maker comment. Draft in `copy/social.md` (PH section).                                                              | Draft reviewed by owner                             |
| T-10      | Owner | Shortlist 15 creators for the 5-creator pilot (`CHANNELS.md` Creator pilot); send briefs.                                                                                                                 | 15 named, 5 confirmed by T-5                        |
| T-10      | Owner | Comment and help in the target subreddits for two weeks before T (no links). Read each sidebar and note the self-promo rule in the Reddit table below.                                                    | Rules column filled from the live sidebars          |
| T-7       | Owner | Schedule the Product Hunt launch for T 00:01 PT. Invite up to 30 people who already use the extension to check it out (no ask for upvotes).                                                               | Launch scheduled, gallery uploaded                  |
| T-7       | Agent | Final pass on `copy/social.md` with the real store links and UTMs.                                                                                                                                        | All links resolve                                   |
| T-5       | Owner | Creators get the build, the brief and their tracked link; they post on T to T+3, not before.                                                                                                              | 5 creators confirmed with dates                     |
| T-3       | Owner | Teaser on X and TikTok (post 1 in `copy/social.md`), no link yet.                                                                                                                                         | Posted                                              |
| T-1       | Owner | Dry run: install from the store on a clean profile, run Copilot once, check analytics events arrive.                                                                                                      | Clean install works                                 |
| T 00:01   | Owner | Product Hunt goes live; post the maker comment.                                                                                                                                                           | Live                                                |
| T 07:00   | Owner | X launch thread (posts 2 to 4); TikTok/Shorts clip 1 in en and ar.                                                                                                                                        | Posted                                              |
| T 09:00   | Owner | Reddit: one post in one subreddit whose rules allow it (r/SideProject first). Reply to every comment for 2 hours.                                                                                         | Posted, replies done                                |
| T all day | Owner | Answer every PH and Reddit comment within 1 hour; log bugs as GitHub issues.                                                                                                                              | No unanswered comment at 22:00                      |
| T+1       | Owner | Clip 2 on TikTok/Shorts; X reply with what people asked most.                                                                                                                                             | Posted                                              |
| T+2       | Agent | Day-2 numbers (table below) as a comment on the launch epic (#53).                                                                                                                                        | Comment posted                                      |
| T+3       | Owner | Clip 3; second Reddit post only in a different subreddit that allows it, with a different angle (privacy/local AI for r/LocalLLaMA if allowed).                                                           | Posted or skipped with reason                       |
| T+7       | Agent | Week-1 review: numbers per channel vs targets, CAC per channel where spend exists, which creator links converted.                                                                                         | Review comment on #53                               |
| T+7       | Owner | Keep, cut or double each channel using the week-1 review; extend creator deals that beat the CAC ceiling.                                                                                                 | Decision recorded in `DECISIONS.md`                 |
| T+10      | Agent | Store listing refresh: answer the top 3 questions from reviews and comments in the listing text (STORE.md).                                                                                               | PR opened                                           |
| T+14      | Agent | Two-week report: installs, activation, Plus trials, confirmed dates per active tester (PRODUCT.md metric), CAC per channel. Update BRAND.md proof points with real numbers only.                          | Report comment on #53; BRAND.md proof points filled |

## Product Hunt

- Launch at 00:01 PT; the day is 24 h. Maker comment within 5 minutes: why we built it, what it will not do, the not-affiliated line.
- Tagline (≤60 chars): "Sort your chats, reply in your voice, plan real dates" (BRAND one-liner).
- Gallery: the film first, then the four store stills.
- Follow PH rules: share the page, never ask for upvotes; no new accounts brought in to vote.
- Topics: Chrome Extensions, Artificial Intelligence, Dating (check the live list at T-7).

## Reddit

Post as a person with a history in the subreddit, never a brand-new account. Read the sidebar at T-10 and again on T; if the rule says no self-promotion, do not post there.

| Subreddit           | Angle                                                                                   | Self-promo rule (last known; re-check the live sidebar at T-10 and on T)                                                  | Post on |
| ------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------- |
| r/SideProject       | Built a local-first dating side panel; what I learned about keeping chats on the device | The sub exists to share projects; show-and-tell posts allowed, be open that you built it                                  | T       |
| r/chrome_extensions | New extension: side panel, bring your own AI                                            | Sharing your own extension allowed; one post, no repeats                                                                  | T+1     |
| r/LocalLLaMA        | Drafting replies with Ollama / LM Studio / Chrome built-in AI, no cloud                 | Limits self-promotion (most of your activity must not be your own product) and off-topic posts; post only if a mod OKs it | T+3     |
| r/OnlineDating      | Do not post a link. Answer questions only when someone asks for a tool.                 | No self-promotion or advertising                                                                                          | never   |
| r/Tinder            | Do not post. A third-party tool post risks a ban and the brand.                         | No advertising or self-promotion                                                                                          | never   |

## TikTok / YouTube Shorts

- Source: `media/launch-film/renders/yovlo-launch.mp4` (19.6 s, 16:9). Re-frame to 9:16 around the side panel; keep the product's own pixels (film SPEC: no invented screens or numbers).
- Three clips, en and ar each (six uploads per platform). Captions burned in; Arabic right to left.
- First 1 s is the hook bubble ("Your move"). End card: mark, "AI dating assistant", "For Chrome and Edge", the not-affiliated line.
- Post the same clip on TikTok and Shorts the same day; link in bio with UTM.

## X

- T-3 teaser, T launch thread (4 posts), T+1 FAQ reply, T+7 "what we changed" post. Drafts in `copy/social.md`.
- Pin the launch thread for two weeks. Reply to every question on T.

## Targets

Targets are first-launch guesses to judge the channel against, not forecasts; replace them after T+7. "Install" means a store install with that channel's UTM or referrer; "activated" means the user finished the 5 setup steps.

| Channel            | Metric                                             | Target by T+14 |
| ------------------ | -------------------------------------------------- | -------------- |
| Product Hunt       | Installs from PH                                   | 300            |
| Product Hunt       | Day rank                                           | Top 10         |
| Reddit (all posts) | Installs from Reddit                               | 150            |
| Reddit             | Posts removed by mods                              | 0              |
| TikTok / Shorts    | Views across all clips                             | 50,000         |
| TikTok / Shorts    | Installs from bio links                            | 200            |
| X                  | Installs from X                                    | 75             |
| Creator pilot (5)  | Installs from creator links                        | 250            |
| Creator pilot      | Plus trials from creator links                     | 25             |
| All channels       | Activation, opted-in users (setup done / installs) | 40%            |
| All channels       | Confirmed dates per active tester/week             | Baseline only  |

## Measure

- Installs per channel: store dashboards and the store link's UTM/referrer.
- Activation: overall only, from the extension's opt-in usage events (`@workspace/analytics-extension`); label it "opted-in users only". The extension never sees the store link's UTM, so activation is not split by channel.
- Plus trials and paid: billing provider dashboard, split by affiliate link.
- Confirmed dates: PRODUCT.md metric; counts only, never names, chats or places (AGENTS.md product rules).
