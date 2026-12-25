import { isPlusOnSale } from "@workspace/billing";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { AppProviders } from "~/lib/providers/app-providers";
import { Pricing } from "~/modules/billing/pricing/pricing";
import { ProductJsonLd } from "~/modules/marketing/seo/product-json-ld";

export const generateMetadata = getMetadata({
  title: "billing:pricing.label",
  description: isPlusOnSale()
    ? "billing:pricing.description"
    : "billing:pricing.descriptionFree",
  path: pathsConfig.marketing.pricing,
});

const PricingPage = async () => {
  const { t } = await getTranslation({ ns: "billing" });
  return (
    <>
      <h1 className="sr-only">{t("pricing.label")}</h1>
      <ProductJsonLd />
      <AppProviders toaster={false}>
        <Pricing />
      </AppProviders>
    </>
  );
};

export default PricingPage;
