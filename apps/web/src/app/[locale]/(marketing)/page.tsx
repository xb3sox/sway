import { Suspense } from "react";

import { pathsConfig } from "~/config/paths";
import { getLocale } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { Pricing } from "~/modules/billing/pricing/pricing";
import { LandingView } from "~/modules/marketing/analytics/landing-view";
import { Banner } from "~/modules/marketing/home/banner";
import { DatePlan } from "~/modules/marketing/home/date-plan";
import { Faq } from "~/modules/marketing/home/faq";
import { Features } from "~/modules/marketing/home/features";
import { Hero } from "~/modules/marketing/home/hero";
import { Limits } from "~/modules/marketing/home/limits";
import { Privacy } from "~/modules/marketing/home/privacy";
import { ProductBand } from "~/modules/marketing/home/product-band";
import { Steps } from "~/modules/marketing/home/steps";
import { ProductJsonLd } from "~/modules/marketing/seo/product-json-ld";

export const generateMetadata = getMetadata({
  title: "marketing:home.seo.title",
  description: "marketing:product.description",
  path: pathsConfig.index,
});

export default async function HomePage() {
  return (
    <>
      <ProductJsonLd />
      <LandingView locale={await getLocale()} />
      <Hero />
      <ProductBand />
      <Steps />
      <Features />
      <DatePlan />
      <Privacy />
      <Limits />
      {/* Client islands sit in Suspense boundaries so React hydrates them
          in separate tasks instead of one long one. */}
      <Suspense>
        <Pricing />
      </Suspense>
      <Faq />
      <Banner />
    </>
  );
}
