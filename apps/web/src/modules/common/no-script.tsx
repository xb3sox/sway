import { getTranslation } from "~/lib/i18n";

/** For pages that stay empty until JavaScript runs. */
export const NoScript = async () => {
  const { t } = await getTranslation({ ns: "common" });
  return (
    <noscript>
      <p className="px-6 py-4 text-center text-sm font-medium">
        {t("noScript")}
      </p>
    </noscript>
  );
};
