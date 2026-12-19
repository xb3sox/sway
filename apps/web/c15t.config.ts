import { policyRulePresets } from "@c15t/core";
import { defineConsentConfig, offline } from "@c15t/nextjs";
import { translations as en } from "@c15t/translations/en";
import { translations as es } from "@c15t/translations/es";

// A hosted backend uses its own policy: set it to opt-in everywhere too, as
// the cookie policy promises (legal/cookie-policy).
const hasHostedBackend = Boolean(process.env.NEXT_PUBLIC_C15T_BACKEND_URL);

export default defineConsentConfig({
  mode: hasHostedBackend
    ? undefined
    : offline({
        policyRules: [
          policyRulePresets.europeOptIn(),
          // Opt-in everywhere: analytics wait for a choice in every region.
          {
            id: "world-opt-in",
            match: { isDefault: true },
            model: "opt-in",
            prompt: "choice",
          },
        ],
      }),
  options: {
    // Load the stylesheet globally (globals.css) so server and client render
    // the same markup — the injected <style> was causing a hydration bail.
    styles: false,
    consentCategories: ["necessary", "measurement"],
    legalLinks: {
      privacyPolicy: { href: "/legal/privacy-policy", target: "_self" },
      cookiePolicy: { href: "/legal/cookie-policy", target: "_self" },
    },
    i18n: {
      detectBrowserLanguage: false,
      messages: {
        en,
        es,
      },
    },
    theme: {
      slots: {
        consentBanner: {
          style: {
            maxWidth: "calc(var(--consent-banner-max-width) + 3rem)",
          },
        },
      },
    },
  },
});
