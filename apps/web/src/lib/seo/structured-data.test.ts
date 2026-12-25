import { afterEach, describe, expect, it, vi } from "vitest";

// Prices from env are read at import time.
vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID", "price_m");
vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID", "price_y");
const { config: billingConfig } = await import("@workspace/billing");
const {
  getAlternateLanguages,
  getOrganizationJsonLd,
  getSoftwareApplicationJsonLd,
  toJsonLdHtml,
} = await import("./structured-data");

const site = { name: "YOVLO", url: "https://yovlo.app" };

describe("getAlternateLanguages", () => {
  it("links every locale plus x-default to the default locale", () => {
    expect(
      getAlternateLanguages({
        path: "/pricing",
        url: site.url,
        locales: ["en", "ar", "es"],
        defaultLocale: "en",
      }),
    ).toEqual({
      en: "https://yovlo.app/pricing",
      ar: "https://yovlo.app/ar/pricing",
      es: "https://yovlo.app/es/pricing",
      "x-default": "https://yovlo.app/pricing",
    });
  });

  it("keeps the home page at the bare root, without a trailing slash", () => {
    const languages = getAlternateLanguages({
      path: "/",
      url: site.url,
      locales: ["en", "es"],
      defaultLocale: "en",
    });
    expect(languages["x-default"]).toBe("https://yovlo.app/");
    expect(languages.es).toBe("https://yovlo.app/es");
  });
});

describe("getSoftwareApplicationJsonLd", () => {
  const jsonLd = getSoftwareApplicationJsonLd({ ...site, description: "d" });
  const offered = billingConfig.plans.flatMap((plan) =>
    plan.variants.filter((variant) => !variant.hidden && !variant.custom),
  );

  it("describes a browser extension for Chrome and Edge", () => {
    expect(jsonLd["@type"]).toBe("SoftwareApplication");
    expect(jsonLd.operatingSystem).toBe("Chrome, Edge");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("offers only the Free plan while Plus is not on sale", () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_PLUS_ON_SALE", undefined);
    const { offers } = getSoftwareApplicationJsonLd({
      ...site,
      description: "d",
    });
    expect(offers.map((offer) => offer.price)).toEqual(["0.00"]);
  });

  it("takes every offer from the billing config, never hidden or unpriced ones", () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_PLUS_ON_SALE", "on");
    const jsonLd = getSoftwareApplicationJsonLd({ ...site, description: "d" });
    const prices = new Set(
      offered.map((variant) =>
        "cost" in variant ? (variant.cost / 100).toFixed(2) : "",
      ),
    );
    expect(jsonLd.offers.map((offer) => offer.price).sort()).toEqual(
      [...prices].sort(),
    );
    for (const offer of jsonLd.offers) expect(offer.priceCurrency).toBe("USD");
  });

  it("claims no ratings or reviews it does not have", () => {
    expect(jsonLd).not.toHaveProperty("aggregateRating");
    expect(jsonLd).not.toHaveProperty("review");
  });
});

describe("getOrganizationJsonLd", () => {
  it("names the organization with its site and logo", () => {
    expect(getOrganizationJsonLd(site)).toEqual({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "YOVLO",
      url: "https://yovlo.app",
      logo: "https://yovlo.app/icon.svg",
    });
  });
});

describe("toJsonLdHtml", () => {
  it("escapes < so the script tag cannot be closed early", () => {
    expect(toJsonLdHtml({ name: "</script>" })).not.toContain("<");
  });
});
