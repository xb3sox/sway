# Support desk

How we answer YOVLO users. Messages come from the contact form (`/contact`,
also opened from the extension's Help with the version prefilled) and land in
`CONTACT_EMAIL` with the topic in the subject, e.g. `[Billing or refund] …`.
It can be a private mailbox, so the browser never gets it: when a message can't
be sent, the contact and goodbye pages show `privacy@yovlo.co`, the address in
the privacy policy.

**Owner:** Owner (TBD). One person answers; anyone can cover.

Remember when replying: YOVLO is a browser extension that keeps names, chats
and places on the user's device. We cannot see their matches or messages, so
ask for screenshots or steps, never for chat exports or Tinder logins.

## Reply-time targets

Business days, counted from when the message arrives. The form promises "within
2 business days, and within 1 for abuse reports".

| Topic (form label)                  | First reply | Notes                                       |
| ----------------------------------- | ----------- | ------------------------------------------- |
| Report abuse                        | 1 day       | Same day if someone is at risk              |
| Tinder account restricted or banned | 1 day       | Users are anxious; answer fast              |
| Billing or refund                   | 1 day       | Money; refund policy `/legal/refund-policy` |
| AI is not drafting replies          | 2 days      | Most are setup issues                       |
| Something else                      | 2 days      |                                             |

## Saved replies

Edit the bracketed parts. Sign with your first name.

### Tinder account restricted or banned

> Hi [name], sorry, that is stressful. YOVLO is not part of Tinder and we
> cannot lift a restriction; only Tinder can. You can appeal in the Tinder app
> (Settings → Help).
>
> To keep it from happening again: tap **Pause** in the YOVLO panel, set Swipe
> to Off and keep chat on Ask, so nothing goes out without your tap. Tinder may
> restrict automation, and we never promise it is safe.
>
> If you tell us your YOVLO version and what was on Auto when it happened, we
> will check whether something misbehaved.

### AI is not drafting replies

> Hi [name], thanks for the report. YOVLO only drafts with an AI you set up.
> Please check:
>
> 1. Settings → AI: at least one AI is set up and its test passes (an API key,
>    Ollama, or Chrome's built-in model). With no AI, there is no draft.
> 2. Your key still has credit with that provider.
> 3. The Tinder tab is open and visible; automatic drafting starts only there.
> 4. If the panel says "Tinder changed", drafts from the chat page still work;
>    we are fixing the rest.
>
> If it still fails, send your YOVLO version and the error text shown in the
> panel (not your key or chats).

### Billing or refund

> Hi [name], thanks for writing. [Your refund of X has been issued; it can take
> 5 to 10 business days to show.] / [Per our refund policy
> (/legal/refund-policy), …]. You can cancel any time from Dashboard → Settings → Billing,
> and YOVLO Plus stays on until the end of the paid period.

### Report abuse

> Hi [name], thank you for telling us. We take this seriously and are looking
> into it now. [We have suspended the account involved.] / [We could not match
> this to a YOVLO account; if you have a date, an email or a screenshot, please
> send it.] We will not share your details with the person you reported. If
> anyone is in danger, contact local emergency services first.

## Abuse enforcement

Abuse means using YOVLO to harass, scam, impersonate or spam people, or to get
around Tinder's rules at scale (e.g. many accounts).

1. **Log it.** Note the report date, reporter, account email (if known) and
   evidence in the support inbox thread. Do not ask for chat exports.
2. **Find the account.** Admin → Users, search by email. No account (free,
   local-only use) means no server action is possible; say so in the reply.
3. **Act.**
   - Credible and serious (threats, scams, minors): ban the user in Admin →
     Users (this signs them out and blocks sign-in and YOVLO Cloud), cancel any
     YOVLO Plus subscription without a refund, same day.
   - Unclear or first minor case: email a warning citing the terms, note it in
     the thread.
   - Repeat after a warning: ban as above.
4. **Wide misuse** (one pattern across many users): flip the kill switch in
   `docs/runbook.md` and open an issue for a fix.
5. **Reply** to the reporter within the 1-day target with the saved reply.
   Never tell them what action was taken against a named person beyond
   "we have acted on it".
6. **Legal requests** (police, court): forward to the owner; do not answer
   yourself.
