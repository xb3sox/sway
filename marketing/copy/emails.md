# Lifecycle emails

Five emails that nudge activation and paid conversion after sign-up. Voice: plain, warm, honest (`docs/BRAND.md`). No promises of matches or dates.

- **Source of truth:** `packages/i18n/src/translations/{en,es,ar}/email.json` (`lifecycle.*`). This file mirrors it; change both together.
- **Templates:** `packages/email/src/templates/lifecycle/`, built on the YOVLO layout by `_components/lifecycle-email.tsx`. Snapshot tests: `lifecycle.test.ts`.
- **Variables:** `url` (the CTA) and `unsubscribeUrl` (required by the type, rendered in every email).
- **Sending:** not wired yet. The provider choice is #167; the scheduler that fires the triggers below comes after it.

## Consent rules

1. Send only to users who agreed to product email and have not unsubscribed. Check this at send time, not when the job is queued.
2. Every email carries the unsubscribe link and the line saying why the user gets it. Before sending is wired, add the unsubscribe endpoint (it unsubscribes from all lifecycle email; auth emails are not affected) and RFC 8058 `List-Unsubscribe` / `List-Unsubscribe-Post` headers (the provider contract has no headers field yet).
3. Each email goes at most once per user (win-back: once per user, ever). Stop the sequence as soon as the user pays.
4. Every email says YOVLO is not affiliated with Tinder or Match Group.

## Triggers

| #   | Template id    | Trigger                                                                          |
| --- | -------------- | -------------------------------------------------------------------------------- |
| 1   | `welcome`      | Once, right after the user verifies their email address.                         |
| 2   | `activation`   | 2 days after sign-up, when the extension has not signed in yet.                  |
| 3   | `trial-ending` | 3 days before a trial ends, while the subscription is still trialing.            |
| 4   | `trial-ended`  | The day a trial ends without a paid subscription.                                |
| 5   | `win-back`     | 30 days without a sign-in, for users with no active subscription; once per user. |

## 1. Welcome (`welcome`)

**Trigger:** Once, right after the user verifies their email address.

### English

- **Subject:** Welcome to YOVLO
- **Preview:** Sort your chats, reply in your voice, plan real dates.
- **Heading:** Welcome to YOVLO
- **Body:** YOVLO helps you sort your chats, reply in your own voice and move good conversations toward a real date.
- **Detail:** Your chats are stored in your browser. The AI you choose gets only what a draft needs, and you decide what gets sent.
- **Button:** Open your dashboard

### Español

- **Subject:** Te damos la bienvenida a YOVLO
- **Preview:** Ordena tus chats, responde con tu voz y planea citas reales.
- **Heading:** Te damos la bienvenida a YOVLO
- **Body:** YOVLO te ayuda a ordenar tus chats, responder con tu propia voz y llevar las buenas conversaciones hacia una cita real.
- **Detail:** Tus chats se guardan en tu navegador. La IA que elijas recibe solo lo que un borrador necesita, y tú decides qué se envía.
- **Button:** Abrir tu panel

### العربية

<div dir="rtl">

- **Subject:** أهلًا بك في YOVLO
- **Preview:** رتّب محادثاتك، وردّ بأسلوبك، وخطّط لمواعيد حقيقية.
- **Heading:** أهلًا بك في YOVLO
- **Body:** يساعدك YOVLO على ترتيب محادثاتك والرد بأسلوبك ونقل المحادثات الجيدة نحو موعد حقيقي.
- **Detail:** محادثاتك محفوظة في متصفحك. الذكاء الاصطناعي الذي تختاره يستلم فقط ما تحتاجه المسودة، وأنت تقرر ما يُرسَل.
- **Button:** افتح لوحة التحكم

</div>

## 2. Activation (`activation`)

**Trigger:** 2 days after sign-up, when the extension has not signed in yet.

### English

- **Subject:** Set up YOVLO in two minutes
- **Preview:** Add the extension, open Tinder on the web and open the side panel.
- **Heading:** Two minutes to your first suggestion
- **Body:** Add the YOVLO extension to your browser, open Tinder on the web, then open the YOVLO side panel.
- **Detail:** Start in Copilot: YOVLO suggests a reply and you choose whether to send it.
- **Button:** Finish setup

### Español

- **Subject:** Configura YOVLO en dos minutos
- **Preview:** Añade la extensión, abre Tinder en la web y abre el panel lateral.
- **Heading:** Dos minutos para tu primera sugerencia
- **Body:** Añade la extensión de YOVLO a tu navegador, abre Tinder en la web y luego abre el panel lateral de YOVLO.
- **Detail:** Empieza en Copilot: YOVLO sugiere una respuesta y tú eliges si la envías.
- **Button:** Terminar la configuración

### العربية

<div dir="rtl">

- **Subject:** جهّز YOVLO في دقيقتين
- **Preview:** أضف الإضافة، وافتح Tinder على الويب، ثم افتح اللوحة الجانبية.
- **Heading:** دقيقتان تفصلانك عن أول اقتراح
- **Body:** أضف إضافة YOVLO إلى متصفحك، وافتح Tinder على الويب، ثم افتح لوحة YOVLO الجانبية.
- **Detail:** ابدأ بوضع Copilot: يقترح YOVLO ردًا وأنت تختار إرساله أو لا.
- **Button:** أكمل الإعداد

</div>

## 3. Trial ending (`trial-ending`)

**Trigger:** 3 days before a trial ends, while the subscription is still trialing.

### English

- **Subject:** Your YOVLO trial ends in 3 days
- **Preview:** Pick a plan to keep the premium features.
- **Heading:** Your trial ends in 3 days
- **Body:** Pick a plan before your trial ends to keep the premium features without a break.
- **Detail:** You can cancel any time from your billing settings.
- **Button:** Choose a plan

### Español

- **Subject:** Tu prueba de YOVLO termina en 3 días
- **Preview:** Elige un plan para conservar las funciones premium.
- **Heading:** Tu prueba termina en 3 días
- **Body:** Elige un plan antes de que termine tu prueba para conservar las funciones premium sin interrupciones.
- **Detail:** Puedes cancelar cuando quieras desde la configuración de facturación.
- **Button:** Elegir un plan

### العربية

<div dir="rtl">

- **Subject:** تنتهي تجربتك لـ YOVLO بعد 3 أيام
- **Preview:** اختر خطة لتحتفظ بالميزات المميزة.
- **Heading:** تنتهي تجربتك بعد 3 أيام
- **Body:** اختر خطة قبل انتهاء تجربتك لتحتفظ بالميزات المميزة دون انقطاع.
- **Detail:** يمكنك الإلغاء في أي وقت من إعدادات الفوترة.
- **Button:** اختر خطة

</div>

## 4. Trial ended (`trial-ended`)

**Trigger:** The day a trial ends without a paid subscription.

### English

- **Subject:** Your YOVLO trial has ended
- **Preview:** Your chats are still in your browser.
- **Heading:** Your trial has ended
- **Body:** The premium features are off for now. Your chats and notes are still in your browser.
- **Detail:** Pick a plan whenever you are ready to turn them back on.
- **Button:** Choose a plan

### Español

- **Subject:** Tu prueba de YOVLO ha terminado
- **Preview:** Tus chats siguen en tu navegador.
- **Heading:** Tu prueba ha terminado
- **Body:** Las funciones premium están desactivadas por ahora. Tus chats y notas siguen en tu navegador.
- **Detail:** Elige un plan cuando quieras volver a activarlas.
- **Button:** Elegir un plan

### العربية

<div dir="rtl">

- **Subject:** انتهت تجربتك لـ YOVLO
- **Preview:** محادثاتك ما زالت في متصفحك.
- **Heading:** انتهت تجربتك
- **Body:** الميزات المميزة متوقفة الآن. محادثاتك وملاحظاتك ما زالت في متصفحك.
- **Detail:** اختر خطة متى أردت إعادة تشغيلها.
- **Button:** اختر خطة

</div>

## 5. Win-back (`win-back`)

**Trigger:** 30 days without a sign-in, for users with no active subscription; once per user.

### English

- **Subject:** Still dating?
- **Preview:** YOVLO is ready when you are.
- **Heading:** Still dating?
- **Body:** It has been a while. Your settings and notes are where you left them.
- **Detail:** Open YOVLO to see which chats are waiting for a reply.
- **Button:** Back to YOVLO

### Español

- **Subject:** ¿Sigues buscando cita?
- **Preview:** YOVLO te espera cuando quieras.
- **Heading:** ¿Sigues buscando cita?
- **Body:** Ha pasado un tiempo. Tu configuración y tus notas están donde las dejaste.
- **Detail:** Abre YOVLO para ver qué chats esperan una respuesta.
- **Button:** Volver a YOVLO

### العربية

<div dir="rtl">

- **Subject:** هل ما زلت تبحث عن موعد؟
- **Preview:** YOVLO جاهز متى كنت جاهزًا.
- **Heading:** هل ما زلت تبحث عن موعد؟
- **Body:** مرّ بعض الوقت. إعداداتك وملاحظاتك في مكانها كما تركتها.
- **Detail:** افتح YOVLO لترى أي المحادثات تنتظر ردك.
- **Button:** عُد إلى YOVLO

</div>

## Footer (every email)

- **English:** You get this email because you have a YOVLO account. [Unsubscribe]. YOVLO is not affiliated with or endorsed by Tinder or Match Group.
- **Español:** Recibes este correo porque tienes una cuenta de YOVLO. [Darse de baja]. YOVLO no está afiliado a Tinder ni a Match Group, ni cuenta con su respaldo.
- **العربية:** تصلك هذه الرسالة لأن لديك حسابًا في YOVLO. [إلغاء الاشتراك]. YOVLO غير تابع لـ Tinder أو Match Group ولا يحظى بتأييدهما.
