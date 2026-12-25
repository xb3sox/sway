# Store submission notes (Chrome Web Store, Edge Add-ons)

Copy these into the store dashboards. Keep them in step with `wxt.config.ts`,
`src/config/listing.ts` and the privacy policy
(`packages/cms/src/collections/legal/content/privacy-policy/en.mdx`).

## Dashboard answers

`SITE` below is the production site: the `URL` (`VITE_SITE_URL`) the store
build is made with. Everything else is copy-paste.

| Field                  | Chrome Web Store (Developer Dashboard)                                                                   | Edge Add-ons (Partner Center)                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Name, summary          | From the package (`_locales`, see [Listing text](#listing-text))                                         | From the package (`_locales`)                                                                     |
| Homepage URL           | Store listing → Homepage URL: `SITE`                                                                     | Properties → Website URL: `SITE`                                                                  |
| Support URL            | Store listing → Support URL: `SITE/contact`                                                              | Properties → Support contact details: `SITE/contact`                                              |
| Privacy policy URL     | Privacy → Privacy policy: `SITE/legal/privacy-policy`                                                    | Properties → Privacy policy: Yes, `SITE/legal/privacy-policy`                                     |
| Category               | Social & Communication                                                                                   | Social                                                                                            |
| Mature content         | n/a (dating content; adults only, 18+ confirmed at first run)                                            | Properties → Mature content: Yes (18+)                                                            |
| Single purpose         | Privacy → Single purpose: paste [Single purpose](#single-purpose)                                        | Put it at the top of the Description                                                              |
| Permission reasons     | Privacy → one box per permission: paste its row from the table below                                     | Submission → Notes for certification: paste the table                                             |
| Remote code            | Privacy → "No, I am not using remote code"                                                               | n/a                                                                                               |
| Data use               | Privacy → tick the boxes in [Data use declarations](#data-use-declarations) and the three certifications | Covered by the privacy policy URL                                                                 |
| Limited Use            | Covered by the three certifications and the privacy policy's Limited Use line                            | n/a                                                                                               |
| Test instructions      | Test instructions → [Reviewer notes](#reviewer-notes)                                                    | Submission → Notes for certification: [Reviewer notes](#reviewer-notes)                           |
| Screenshots (1280×800) | `store-assets/<en, es or ar>/screenshot-1..4-1280x800.png`, one set per listing language                 | Same files, per listing language                                                                  |
| Promo tiles            | One set for all languages: `store-assets/en/promo-small-440x280.png`, `promo-marquee-1400x560.png`       | Per language: `store-assets/<en, es or ar>/promo-small-440x280.png`, `promo-marquee-1400x560.png` |
| Icon                   | `store-assets/icon-1024.png` (the package carries 128px)                                                 | `store-assets/icon-1024.png` (300×300 minimum)                                                    |

The panel links the same pages: Help opens `SITE/contact?source=extension`
(build and language only), the data disclosure links the privacy policy.

## Single purpose

YOVLO is a dating assistant for Tinder on the web: it sorts your chats, drafts
replies in your voice, and helps you plan dates, from a side panel.

## Permission justifications

| Permission                                                                 | Why                                                                                                                                                                                     |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                                                                  | Keeps matches, chats, drafts and settings on the device (local-first).                                                                                                                  |
| `sidePanel`                                                                | YOVLO's whole interface is a side panel next to Tinder.                                                                                                                                 |
| `alarms`                                                                   | Checks the remote safety switches every minute (a public, no-cookie request to the YOVLO site; no user data), even with the panel closed, so automatic actions can be stopped remotely. |
| Host `https://tinder.com/*`, `https://*.tinder.com/*`                      | Reads the open Tinder page to list chats and, only when the user taps Send or turns Autopilot on, types and swipes there.                                                               |
| Host `https://images-ssl.gotndr1.com/*`                                    | Reads a match's photo only when the user turns on photo-based openers, to describe it to their chosen AI.                                                                               |
| Host: the YOVLO site                                                       | Sign-in, plan check, YOVLO Cloud AI, opt-in sync and the safety-switch check.                                                                                                           |
| Optional hosts: other dating sites (none yet), with optional `scripting`   | Asked for one site's hosts only when the user turns that site on in Settings → Sites, to run the same panel there; given back when turned off. Never at install.                        |
| Optional hosts (`https://*/*`, `http://localhost/*`, `http://127.0.0.1/*`) | Asked one site at a time, only when the user adds an AI provider (a hosted API, their own https endpoint, or a local server such as Ollama). Never at install.                          |

No `cookies`, `tabs`, `history` or `webRequest` permission. `scripting` is
optional and appears only once a site beyond Tinder ships (to run on that site
after the user turns it on).

## Remote code

None. All code ships in the package. Fonts are bundled (no Google Fonts).

## Data use declarations

Tick (and why):

- [x] **Personally identifiable information** (email, name): only if the user signs in, to run their account.
- [x] **Personal communications** (Tinder chat text): read from the open page to sort chats and write drafts. Stays on the device with built-in or local AI; goes to the online AI the user adds (their key) or, once a signed-in user turns it on (20 free drafts per account, or Plus), through YOVLO Cloud AI to our AI provider, only to write the reply. Not stored on our server.
- [x] **Website content** (profile text; a match's photo only with "Use photos for openers" on): same path as chats.
- [x] **User activity** (counts of swipes and sends): on the device; sent only with opt-in sync or opt-in usage stats.

Leave unticked: health, financial and payment information (the payment provider handles cards), authentication information (no passwords for other sites; AI keys stay on the device), location (no device location is read; a planned date's place is never synced and reaches the chosen AI only inside a draft prompt, like chat text), web history.

Certify:

- Not sold to third parties.
- Not used or transferred for purposes unrelated to the single purpose.
- Not used or transferred to determine creditworthiness or for lending.

Limited Use: the privacy policy says data is used only to provide the single
purpose, never sold, never used for ads or AI training, and that YOVLO follows
the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Reviewer notes

Paste into Chrome "Test instructions" and Edge "Notes for certification". The
owner fills the two `<…>` fields in the dashboard only, never in this repo.

> YOVLO is a side panel for Tinder on the web (tinder.com). It needs a Tinder account to show anything.
>
> Test Tinder account: `<owner enters login in the dashboard>`. AI: sign in to YOVLO in the panel (Settings → App → Sign in) with `<owner enters the YOVLO Plus test login in the dashboard>` so drafts use YOVLO Cloud AI with no API key.
>
> Demo video (full flow, if the account cannot sign in from your region): `<owner enters the unlisted video link>`
>
> 1. Install, open tinder.com and sign in, then click the YOVLO toolbar icon. The side panel opens.
> 2. Confirm 18+, read "What YOVLO reads, and who gets it", tap "I understand, accept". Nothing is read before this.
> 3. Finish the setup steps; pick **Copilot** mode.
> 4. Chats → open a chat → review the suggested reply → **Send**. YOVLO opens that chat in Tinder and types and sends only this message.
> 5. Autopilot (off by default; needs a second tap and a risk tick): Today → **Autopilot**. Before each message it sends, the panel shows "Autopilot sends to <name> in 10s" for 10 seconds with **Cancel, keep as draft**. Nothing is typed until the 10 seconds are over; Cancel keeps the text as a draft; **Pause** stops all swipes and messages. Asking someone out waits for the user's OK by default (Settings → Control can change it), and YOVLO sends at most one message per chat every 10 minutes.
>    From the EU, EEA or UK, or when the country is unknown, the panel offers only **Copilot**: step 5 does not apply there, and a line under the mode says why.
>
> 6. Settings → App → **Delete all data** clears everything on the device.
>
> No remote code. Optional hosts are asked only when the user adds an AI provider. Not affiliated with Tinder or Match Group.

## Listing text

Name and short description come from the package: `src/config/listing.ts`
writes `_locales/{en,es,ar}/messages.json` (name = product name + the tagline
below; `listing.test.ts` holds the 75 and 132 character limits). Add Spanish and
Arabic as listing languages in each dashboard and paste their description.

### English (default)

**Name:** YOVLO: AI dating assistant

**Short description (≤132 chars):** Sort your Tinder chats, get replies in your voice, and plan real dates. Local-first and private by design.

**Screenshots:** `store-assets/en/screenshot-1..4-1280x800.png`

**Description:**

YOVLO sits in a side panel next to Tinder on the web and helps you turn matches into dates.

- Today: who needs a reply, who went quiet, and what to do next
- Drafts in your voice, in English, Arabic or Spanish, ready to edit or send
- Date planning when a chat is ready for it
- Copilot (you send) or Autopilot (YOVLO sends safe replies for you), and Pause at any time. Autopilot and auto-swipe are not available in the EU, EEA and UK.
- Your own AI: built-in browser AI, Ollama or LM Studio on your computer, or your own API key. Or YOVLO Cloud AI, once you sign in and turn it on: 20 free drafts per account, no card, more on a paid plan. It gets names, profile text, recent chat text, notes, date plans, and your own profile, handles and writing style, only to write the draft.

Private by design: your chats are stored in your browser, and the AI you choose gets only what a draft needs. No account needed. Nothing sold, nothing used for ads.

YOVLO is not affiliated with or endorsed by Tinder or Match Group. Tinder may restrict automation: what YOVLO does, what it never does and how to lower the risk are on the Safety page of the YOVLO website.

### Español (es)

**Name:** YOVLO: asistente de citas con IA

**Short description (≤132 chars):** Ordena tus chats de Tinder, recibe respuestas con tu estilo y planea citas reales. Local y privado por diseño.

**Screenshots:** `store-assets/es/screenshot-1..4-1280x800.png`

**Description:**

YOVLO vive en un panel lateral junto a Tinder en la web y te ayuda a convertir matches en citas.

- Hoy: a quién le toca respuesta, quién se quedó en silencio y qué hacer después
- Borradores con tu estilo, en inglés, árabe o español, listos para editar o enviar
- Planificación de citas cuando el chat está listo
- Copiloto (tú envías) o Piloto automático (YOVLO envía respuestas seguras por ti), y Pausa en cualquier momento. El Piloto automático y el deslizamiento automático no están disponibles en la UE, el EEE ni el Reino Unido.
- Tu propia IA: la IA integrada del navegador, Ollama o LM Studio en tu ordenador, o tu propia clave de API. O YOVLO Cloud AI, si inicias sesión y lo activas: 20 borradores gratis por cuenta, sin tarjeta, y más con un plan de pago. Recibe nombres, texto de perfiles, el texto reciente del chat, notas, planes de citas y tu propio perfil, tus usuarios de contacto y tu estilo al escribir, solo para escribir el borrador.

Privado por diseño: tus chats se guardan en tu navegador, y la IA que elijas recibe solo lo que un borrador necesita. No necesitas cuenta. No vendemos nada ni usamos nada para anuncios.

YOVLO no está afiliado ni respaldado por Tinder ni Match Group. Tinder puede restringir la automatización: qué hace YOVLO, qué no hace nunca y cómo reducir el riesgo están en la página de Seguridad del sitio de YOVLO.

### العربية (ar)

**Name:** YOVLO: مساعد مواعدة بالذكاء الاصطناعي

**Short description (≤132 chars):** رتّب محادثاتك في تيندر، واحصل على ردود بأسلوبك، وخطّط لمواعيد حقيقية. محلي أولًا وخاص بطبيعته.

**Screenshots:** `store-assets/ar/screenshot-1..4-1280x800.png` (Arabic panel, right to left).

**Description:**

يعمل YOVLO في لوحة جانبية بجانب تيندر على الويب، ويساعدك على تحويل المطابقات إلى مواعيد.

- اليوم: من ينتظر ردك، ومن توقف عن الرد، وما الخطوة التالية
- مسودات بأسلوبك، بالعربية أو الإنجليزية أو الإسبانية، جاهزة للتعديل أو الإرسال
- تخطيط الموعد عندما تكون المحادثة جاهزة له
- وضع المساعد (أنت ترسل) أو الوضع التلقائي (يرسل YOVLO ردودًا آمنة عنك)، مع إيقاف مؤقت في أي وقت. الوضع التلقائي والسحب التلقائي غير متاحين في الاتحاد الأوروبي والمنطقة الاقتصادية الأوروبية والمملكة المتحدة.
- ذكاؤك الاصطناعي الخاص: ذكاء المتصفح المدمج، أو Ollama أو LM Studio على جهازك، أو مفتاح API الخاص بك. أو YOVLO Cloud AI إذا سجّلت دخولك وشغّلته: 20 مسودة مجانية لكل حساب بدون بطاقة، والمزيد في الخطة المدفوعة. تصله الأسماء ونصوص الملفات الشخصية ونص المحادثة الأخير والملاحظات وخطط المواعيد وملفك ومعرّفات حساباتك وأسلوبك في الكتابة، فقط لكتابة المسودة.

خصوصيتك أولًا: محادثاتك محفوظة في متصفحك، والذكاء الاصطناعي الذي تختاره يستلم فقط ما تحتاجه المسودة. لا حاجة لحساب. لا نبيع شيئًا ولا نستخدم شيئًا للإعلانات.

YOVLO غير تابع لتيندر أو Match Group ولا معتمد منهما. قد يقيّد تيندر الأتمتة: ما يفعله YOVLO وما لا يفعله أبدًا وكيف تقلل المخاطر موضّح في صفحة الأمان على موقع YOVLO.

### Category and age

**Category:** Social & Communication (Chrome) / Social (Edge)

**Age:** 18+ (dating content).

## YOVLO Plus (billing) — owner setup

Free: everything, with the user's own AI (built-in, Ollama, LM Studio, own key), plus 20 YOVLO Cloud drafts per account, once, no card, only for drafts asked for by hand.
Plus: YOVLO Cloud AI (server checks the plan on every draft; `YOVLO_CLOUD_AI` feature).

Customer-facing name: **YOVLO Plus** everywhere (panel, pricing page, store listing, checkout, legal). `premium` is only the internal plan id.
Free trial: 7 days monthly, 14 days yearly, once per customer, set once in `PREMIUM_TRIAL_DAYS` (`packages/billing/shared/src/config/index.ts`); checkout, the pricing FAQ and the panel read it from there. Refunds: `/legal/refund-policy`, linked from pricing and checkout.

Before launch, in your billing provider (not done by code):

1. Create the product "YOVLO Plus": monthly and yearly prices. The trial comes from `PREMIUM_TRIAL_DAYS` at checkout; for store products, set the same trial (7 days monthly, 14 yearly) in App Store Connect and Google Play.
2. Set the price ids in the web app env: `NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID` and `NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID` (regional ones are optional). Amounts are in `packages/billing/shared/src/config/index.ts`.
3. Set the provider keys and webhook secret in the web app env; point the provider's webhook at the web app.
4. Review the refund policy text (`packages/cms/src/collections/legal/content/refund-policy/`) before taking payments.
5. Open sales: `NEXT_PUBLIC_BILLING_PLUS_ON_SALE=on` (see "Launch switches" in `docs/runbook.md`). Do it on staging first.
6. Test: sign in from the panel → Get YOVLO Plus → checkout (test mode) → panel shows Plus and Cloud drafts work; cancel → panel falls back to Free.
