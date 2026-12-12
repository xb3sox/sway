import { appConfig } from "~/config/app";
import { getTranslation } from "~/lib/i18n";
import {
  getOrganizationJsonLd,
  getSoftwareApplicationJsonLd,
  toJsonLdHtml,
} from "~/lib/seo/structured-data";

/** SoftwareApplication + Organization JSON-LD for the product pages. */
export const ProductJsonLd = async () => {
  const { t } = await getTranslation({ ns: "marketing" });
  const site = { name: appConfig.name, url: appConfig.url };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: toJsonLdHtml([
          getSoftwareApplicationJsonLd({
            ...site,
            description: t("product.description"),
          }),
          getOrganizationJsonLd(site),
        ]),
      }}
    />
  );
};
