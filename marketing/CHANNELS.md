# Channels

Plan only; the owner decides spend and posts. Launch timeline: `marketing/LAUNCH.md`. Voice and banned words: `marketing/BRAND.md`.

YOVLO Plus prices are TBD (`apps/extension/STORE.md`), so CAC is judged against a ceiling expressed as a share of the first year of a Plus subscription (LTV₁ = 12 × monthly price, or the yearly price). Working ceiling until real numbers exist: **CAC per Plus trial ≤ 25% of LTV₁; CAC per activated free user ≤ 5% of LTV₁.** Replace with real numbers at T+14.

## Ranked channels

Ranked by expected cost per activated user for a niche, 18+, desktop-only, privacy-first product with no budget history.

| Rank | Channel                         | Why it fits                                                                           | CAC hypothesis                                                                                                                                                      | Test (first 14 days)                                        | Kill if                                       |
| ---- | ------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------- |
| 1    | Chrome Web Store / Edge search  | People already searching "dating assistant", "AI reply"; zero spend                   | ~0 cash; cost is listing work. Expect the largest steady source after week 2                                                                                        | Listing refresh at T+10; track store impressions → installs | Store conversion < 10% after refresh          |
| 2    | Creators and affiliates         | Dating coaches and "texting tips" creators reach exactly the audience; pay on results | Commission only: 20% of first-year revenue per paid user; stays under the 25% ceiling while pilot fees are recovered (fee + commission) ÷ Plus trials ≤ 25% of LTV₁ | 5-creator pilot (below)                                     | < 25 installs per creator in 14 days          |
| 3    | Product Hunt                    | One-day spike, backlinks, early adopters who try extensions                           | ~0 cash; owner's time on T. One-off, not repeatable                                                                                                                 | Launch on T                                                 | n/a (one-off)                                 |
| 4    | TikTok / YouTube Shorts organic | The film shows the product working in seconds; en and ar audiences                    | ~0 cash; editing time. If boosted later: hypothesis ≤ 5% of LTV₁ per activated user                                                                                 | 6 clips per platform T-3 to T+7                             | < 1% bio-link click rate after 6 clips        |
| 5    | Reddit (organic, rules-bound)   | Builders and local-AI users value local-first and bring-your-own-AI                   | ~0 cash; high effort. Removal risk                                                                                                                                  | 2–3 posts in subreddits that allow it                       | Any removal for promo; stop in that subreddit |
| 6    | X                               | Builder and AI audience; supports PH                                                  | ~0 cash; low reach from a new account                                                                                                                               | Launch thread + replies                                     | < 50 installs by T+14                         |
| 7    | Paid social (Meta / TikTok ads) | Not now. Dating-adjacent ads face extra review; spend only after organic finds a hook | Hypothesis: CAC per activated user above the ceiling until a creator clip proves the hook                                                                           | Not before T+14; then a capped test on the best clip        | CAC per Plus trial > 25% of LTV₁              |

## Affiliate and creator spec

**Who:** adult creators (18+, audience mostly 18+) in dating advice, texting tips, productivity and AI tools; English and Arabic. Not: pickup-artist or manipulation content, anyone who promises results.

**Commission:** 20% of net revenue on each Plus subscription the link brings, recurring for the first 12 months. No payout on free installs (free installs are tracked for the pilot review only). Paid after the refund window.

**Cookie window:** 60 days, last click.

**Pilot fee:** flat fee of up to the owner's set amount per creator for one video, on top of commission, only for the 5-creator pilot. Amount: owner decides (TBD).

**Tooling:** use the affiliate feature that matches the billing provider the owner picks (TBD; see STORE.md "YOVLO Plus (billing) — owner setup"): Lemon Squeezy or Polar affiliates if one of those is the provider; Rewardful or Tolt if Stripe. The tool must give each creator a unique link and code, track to the checkout, and export payouts. Install attribution: UTM `utm_medium=creator&utm_source=<handle>` on the store link.

**Disclosure:** every post is marked as paid or affiliate (#ad, the platform's paid-partnership label, or "إعلان" in Arabic). No undisclosed posts.

**Brief (honours BRAND.md):**

- Say: "Sort your chats, reply in your voice, plan real dates." Show Copilot: the draft appears, you edit it, you press send.
- Say: chats stay in your browser; no account needed; works with your own AI or YOVLO Cloud on Plus.
- Say on screen or in the caption: "YOVLO is not affiliated with or endorsed by Tinder or Match Group. Tinder may restrict automation."
- Voice: plain, warm, honest. Use your own words; no script read.
- Never say: "guaranteed", "undetectable", "safe automation", "hack", "unlock", "effortless"; no promise of matches or dates; no "Tinder" in the video title or thumbnail.
- Never show a real person's name, photo or chat. Use the demo data from the film (fictional "Lina") or blur everything.
- Never show Autopilot without saying it is opt-in and that Pause stops everything.
- Send the draft to the owner 48 h before posting for a facts check (not a style edit).

## 5-creator pilot

| Slot | Profile                                   | Language | Platform                                     | Deliverable                       | Goal by T+14               |
| ---- | ----------------------------------------- | -------- | -------------------------------------------- | --------------------------------- | -------------------------- |
| 1    | Dating coach, texting-tips focus          | en       | TikTok                                       | 1 video (30–60 s) + bio link      | 50 installs, 5 Plus trials |
| 2    | Dating coach, long-form                   | en       | YouTube (Shorts + 1 mention in a long video) | 1 Short + 60 s mention            | 50 installs, 5 Plus trials |
| 3    | AI tools / productivity reviewer          | en       | YouTube Shorts or TikTok                     | 1 video: "local AI drafts" angle  | 50 installs, 5 Plus trials |
| 4    | Arabic lifestyle or relationships creator | ar       | TikTok or Instagram Reels                    | 1 video + story link              | 50 installs, 5 Plus trials |
| 5    | Arabic tech reviewer                      | ar       | YouTube Shorts or TikTok                     | 1 video: privacy and own-AI angle | 50 installs, 5 Plus trials |

- Size: 10k–150k followers each (cost and reply rate fit a pilot).
- Pick from 15 shortlisted (LAUNCH.md T-10); check last 20 posts for banned claims and audience age.
- Each gets: the built extension, a walkthrough that uses only the film's fictional demo data, the brief, a unique link and code, the disclosure rule.
- Posting window: T to T+3.
- Review at T+7 and T+14: installs, activation, Plus trials and CAC per creator ((pilot fee + commission paid) ÷ Plus trials) against the ceiling. Keep creators at or under the ceiling on commission only; drop the rest.
