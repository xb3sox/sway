# Next platforms: evidence (2026-11-30)

Which dating sites YOVLO could support after Tinder, and what each site's terms say about automation. Issue #75, epic #74.

## Method and limits

- **Sources:** primary sources only — each site's terms page and help center, plus news only where it backs up a shutdown. No account was created and nothing was signed in.
- **No live check:** the agent's built-in browser refuses dating sites ("safety restrictions"), so no site was opened live. A human pass in a normal browser should confirm the rows marked _unverified_.
- **Quotes:** only Match.com's clause is quoted verbatim. The others are close summaries of the clause (marked _summary_), because several terms pages render with JavaScript, sit behind Cloudflare, or returned 403. Check their wording against the linked page before relying on it.
- **Already out (no web app):** Bumble (web discontinued), Hinge, Happn, Feeld, Coffee Meets Bagel, Facebook Dating. Muzz is checked below.

## Sites

| Site           | Web app                        | URL                                | Flows on web (per the site's own help)                                                                                                                                        | Terms on automation                                                                                                                                                                                               | Terms page                                                                                                                   | Risk                                               |
| -------------- | ------------------------------ | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Badoo          | **Yes, live**                  | badoo.com                          | Sign up and log in on the website (help updated 2026-11-25). Per app-worded help: browse, like, message (messaging needs credits and verification). On desktop: _unverified_. | _Summary (Community Guidelines):_ bans unauthorized automated behaviour, including scraping, scripting and artificially influencing connections. Terms text _unverified_.                                         | [badoo.com/en/terms](https://badoo.com/en/terms), [guidelines](https://badoo.com/guidelines)                                 | High: same owner as Bumble (see below)             |
| OkCupid        | Yes                            | okcupid.com                        | Discovery and search on desktop. Profile menu on the desktop site. DoubleTake swiping and chat on desktop _unverified_.                                                       | Text _unverified_ (JS-rendered, Cloudflare). Likely the Match Group template (see Match.com).                                                                                                                     | [okcupid.com/legal/terms](https://www.okcupid.com/legal/terms)                                                               | High: Match Group                                  |
| Plenty of Fish | Yes                            | pof.com                            | Inbox, First Contacts and Meet Me messaging. Help steps are generic, with app-only steps listed separately, so desktop chat very likely works (see below).                    | _Summary:_ §2c16 bans any robot, crawler, proxy or other automatic device. §2c22 bans third-party apps that interact with POF, AI included.                                                                       | [policies.pof.com/terms](https://policies.pof.com/terms), effective 2025-09-04                                               | High: Match Group                                  |
| Zoosk          | Yes                            | zoosk.com                          | Desktop login. Carousel (like/pass). Mutual Match leads to Connections and Chat. Messaging needs Zoosk+.                                                                      | _Summary (EU terms):_ bans scripts, bots or other automated technology used to scrape or access the service. US text _unverified_.                                                                                | [EU terms](https://docviewer.zoosk.com/legal-tos-en_eu.html)                                                                 | High                                               |
| Match.com      | Yes                            | match.com                          | _Unverified_ (help pages returned 403).                                                                                                                                       | §2c22 says users may not "Use or develop any third-party applications or services that directly interact with our Services". §2c16 also bans robots and crawlers. Breaking either ends the licence automatically. | [Terms PDF](https://www.match.com/masp/terms/match/Match-TermsOfUse-September2025.pdf), effective 2025-12-09                 | High: Match Group, paid                            |
| eHarmony       | Yes                            | eharmony.com                       | Messages tab, saved drafts, read receipts, 20-minute timeout. Match browsing on web _unverified_.                                                                             | _Summary (2022 terms):_ bans scripts, bots or other automated technology to access the service. Current text _unverified_.                                                                                        | [2022 terms PDF](https://www.eharmony.com/static_cms/eharmony/static/Downloads/eharmony_Terms_and_Conditions_2022_11_29.pdf) | High; guided matching, so a poor fit for chat help |
| Grindr Web     | **Paid only** (XTRA/Unlimited) | web.grindr.com                     | Grid and chats (several at once). No sign-up, Explore, Fresh or video on web.                                                                                                 | _Summary:_ bans access or data collection by bots, scrapers or scripts. New terms effective 2026-10-27.                                                                                                           | [grindr.com/terms-of-service](https://www.grindr.com/terms-of-service)                                                       | High; small paid audience                          |
| Muzz           | **No web app found**           | muzz.com (marketing and help only) | Support routes through the app.                                                                                                                                               | _Summary:_ §12.3.11 bans scraping profiles by any means, naming browser plugins and add-ons.                                                                                                                      | [muzz.com/us/en/terms](https://muzz.com/us/en/terms/), updated 2026-03-30                                                    | Out: no web surface                                |

**What the terms show:**

- **Documented bans on bots or automated tools:** POF, Match.com, Grindr, Muzz, Badoo (Community Guidelines) and Zoosk (EU terms only).
- **Not yet checked:** OkCupid (likely the Match Group template), eHarmony's current terms (the 2022 version bans it) and Zoosk's US terms. Leave these open until their current text is read.
- **No sanctioned route:** none of the checked sites offers a sanctioned way in for an extension.
- **Match Group's clause** (Match.com, POF) names AI systems and ends the licence automatically. Tinder is also Match Group, so YOVLO already runs under this kind of clause. Accepting that risk on more sites is the owner's call, site by site.
- **`actions` setting:** keeping automatic actions behind the user's `actions` setting (auto / ask / off) matters even more here.

## Badoo: is its web app being wound down?

**No sign yet.** Badoo shares an owner with Bumble, and Bumble shut its web app ([Bumble help](https://support.bumble.com/hc/en-us/articles/30996192802973-An-update-on-Bumble-web)). For Badoo, the evidence points the other way:

- Help for signing up and logging in on the website was updated 2026-11-25 ([article](https://support.badoo.com/hc/en-us/articles/32091368450205-Signing-up-and-logging-in)).
- The notice that Badoo's separate "Chat & Date" product closes on 2026-12-17 tells users to go to badoo.com on the web ([notice](https://support.badoo.com/hc/en-us/articles/40595118316317-Chat-Date-is-closing-down)).

The risk stays because of the shared owner. Re-check Badoo's help center before starting the Badoo adapter.

## Plenty of Fish: does desktop chat work?

**Very likely, but no help page says so outright.**

- The messaging and First Contacts help is written for all platforms, with app steps marked "If you're using the app…" ([messages](https://help.pof.com/hc/en-us/articles/41814315523867-How-do-I-find-my-messages), [first contacts](https://help.pof.com/hc/en-us/articles/41814438537371-First-Contacts-and-sending-messages)).
- Search results also describe desktop-only settings, such as unblocking and mail settings on the website. These weren't fetched directly.
- Still needed: a human sends one message on pof.com in a desktop browser to confirm.

## Ranked shortlist

1. **Badoo (provisional):** a live web app (website sign-in confirmed) and a large audience. Not Match Group. No sign of the web app closing. Its help is worded for the app, so browsing, liking and messaging on desktop are _not yet confirmed_. Ranked above Zoosk, the other non-Match-Group candidate with web flows, because Zoosk puts messaging behind a subscription (Zoosk+). That edge holds only if Badoo desktop messaging works without a similar paywall (the app needs credits). Confirm desktop flows and the Bumble-style wind-down risk before #76 picks it.
2. **OkCupid:** a full desktop site with chat-led dating, which suits drafts. Its terms are _not yet checked_. Shared ownership with Tinder suggests similar clauses but doesn't prove it, so its risk stays open. Confirm the terms, desktop chat and DoubleTake first.
3. **Plenty of Fish:** free messaging-first site with desktop web. Same Match Group terms. Confirm desktop chat first.
4. **Zoosk:** full web flows, but messaging is paid (Zoosk+), which shrinks who can use drafts.
5. **Match.com:** paid and Match Group; web flows unverified.
6. **eHarmony:** web messaging exists, but its guided, slow matching gives the assistant little to do.
7. **Grindr Web:** paid-only web with no sign-up there; a small audience for an extension.

**Out:** Muzz (no web app), plus the app-only sites listed above.

## Next steps

- **Human check in a normal desktop browser** for the rows marked _unverified_:
  - Badoo on desktop: browse, like and send a message, and what verification or credits it asks for.
  - Also: terms wording (OkCupid, Badoo, Match HTML, Zoosk US, eHarmony current, Grindr), OkCupid desktop chat and DoubleTake, and one POF message.
- **Owner:** decide whether to accept the automation-clause risk per site (Match Group sites name AI tools).
- Then #76 (platform adapter) and #77 (per-site switcher), with the first adapter for the top pick.
