import { pathsConfig } from "~/config/paths";
import { getMetadata } from "~/lib/metadata";
import { Pricing } from "~/modules/billing/pricing/pricing";
import { ProductJsonLd } from "~/modules/marketing/seo/product-json-ld";

export const generateMetadata = getMetadata({
  title: "billing:pricing.label",
  description: "billing:pricing.description",
  path: pathsConfig.marketing.pricing,
});

const PricingPage = () => {
  return (
    <>
      <ProductJsonLd />
      <Pricing />
    </>
  );
};

export default PricingPage;
