import { pathsConfig } from "~/config/paths";
import { getLocale } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { LandingView } from "~/modules/marketing/analytics/landing-view";
import { Banner } from "~/modules/marketing/home/banner";
import { Beside } from "~/modules/marketing/home/beside";
import { Faq } from "~/modules/marketing/home/faq";
import { Hero } from "~/modules/marketing/home/hero";
import { How } from "~/modules/marketing/home/how";
import { Plan } from "~/modules/marketing/home/plan";
import { PricingSummary } from "~/modules/marketing/home/pricing-summary";
import { Privacy } from "~/modules/marketing/home/privacy";
import { Safety } from "~/modules/marketing/home/safety";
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
      <Beside />
      <How />
      <Plan />
      <Safety />
      <Privacy />
      <PricingSummary />
      <Faq />
      <Banner />
    </>
  );
}
