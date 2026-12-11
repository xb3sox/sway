import { getLocale } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { Pricing } from "~/modules/billing/pricing/pricing";
import { LandingView } from "~/modules/marketing/analytics/landing-view";
import { Banner } from "~/modules/marketing/home/banner";
import { Faq } from "~/modules/marketing/home/faq";
import { Features } from "~/modules/marketing/home/features";
import { Hero } from "~/modules/marketing/home/hero";

export const generateMetadata = getMetadata({
  title: "marketing:home.seo.title",
  description: "marketing:product.description",
});

export default async function HomePage() {
  return (
    <>
      <LandingView locale={await getLocale()} />
      <Hero />
      <Features />
      <Pricing />
      <Faq />
      <Banner />
    </>
  );
}
