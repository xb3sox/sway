import {
  BillingPlan,
  config as billingConfig,
  isPlusOnSale,
} from "@workspace/billing";
import { getPathname } from "@workspace/i18n";

/** hreflang links for one path: every locale plus x-default (the default locale). */
export const getAlternateLanguages = ({
  path,
  url,
  locales,
  defaultLocale,
}: {
  path: string;
  url: string;
  locales: readonly string[];
  defaultLocale: string;
}): Record<string, string> => {
  // "/es/" would 308 to "/es": keep only the root's slash.
  const localized = (locale: string) =>
    `${url}${getPathname({ path, locale, defaultLocale }).replace(/(.)\/$/, "$1")}`;

  return {
    ...Object.fromEntries(locales.map((locale) => [locale, localized(locale)])),
    "x-default": localized(defaultLocale),
  };
};

/**
 * The extension as a SoftwareApplication. Offers come from the billing
 * config (visible, priced variants on sale only); no ratings: YOVLO has none to cite.
 */
export const getSoftwareApplicationJsonLd = ({
  name,
  url,
  description,
}: SiteInfo & { description: string }) => ({
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name,
  url,
  description,
  applicationCategory: "BrowserApplication",
  operatingSystem: "Chrome, Edge",
  offers: getOffers(),
});

export const getOrganizationJsonLd = ({ name, url }: SiteInfo) => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  name,
  url,
  logo: `${url}/icon.svg`,
});

/** JSON for a `<script type="application/ld+json">`, with `<` escaped. */
export const toJsonLdHtml = (data: unknown) =>
  JSON.stringify(data).replaceAll("<", "\\u003c");

const getOffers = () => {
  const offers = new Map<string, JsonLdOffer>();

  for (const plan of billingConfig.plans) {
    if (plan.id !== BillingPlan.FREE && !isPlusOnSale()) continue;
    for (const variant of plan.variants) {
      if (variant.hidden || variant.custom || !("cost" in variant)) continue;
      const offer = {
        "@type": "Offer" as const,
        price: (variant.cost / 100).toFixed(2),
        priceCurrency: variant.currency.toUpperCase(),
      };
      offers.set(`${offer.price} ${offer.priceCurrency}`, offer);
    }
  }

  return [...offers.values()];
};

interface SiteInfo {
  readonly name: string;
  readonly url: string;
}

interface JsonLdOffer {
  readonly "@type": "Offer";
  readonly price: string;
  readonly priceCurrency: string;
}
