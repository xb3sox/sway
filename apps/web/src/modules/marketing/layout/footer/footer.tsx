import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";
import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { I18nControls } from "~/modules/common/i18n/controls";
import { TurboLink } from "~/modules/common/turbo-link";
import { StoreButtons } from "~/modules/marketing/install/store-buttons";
import { FooterNavigation } from "~/modules/marketing/layout/footer/navigation";
import { StatusIndicator } from "~/modules/marketing/layout/status-indicator";

export const Footer = async () => {
  const { t } = await getTranslation({
    ns: ["common", "marketing", "billing"],
  });

  return (
    <footer className="bg-background mt-auto w-full border-t">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 py-12 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16 md:py-16">
          <div className="flex max-w-sm flex-col items-start gap-4">
            <TurboLink
              href={pathsConfig.index}
              className="focus-visible:ring-ring/50 -mx-2 flex min-h-11 shrink-0 items-center gap-2.5 rounded-[10px] px-2 outline-none focus-visible:ring-[3px]"
              aria-label={t("common:home")}
            >
              <Icons.Logo className="text-primary h-7" />
              <Icons.LogoText className="text-foreground h-3.5" />
            </TurboLink>

            <p className="text-foreground text-pretty">{t("product.title")}</p>
            <p className="text-muted-foreground text-sm text-pretty">
              {t("marketing:disclaimer")}
            </p>

            {appConfig.stores.length > 0 && (
              <StoreButtons links={appConfig.stores} />
            )}
            {/* No social links until YOVLO has its own accounts. */}
          </div>

          <FooterNavigation />
        </div>

        <div className="flex flex-col-reverse gap-4 border-t py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
            <p className="text-muted-foreground text-sm">
              {/* oxlint-disable-next-line i18next/no-literal-string */}
              &copy; {new Date().getFullYear()} {appConfig.name}.{" "}
              {t("legal.copyright")}.
            </p>
            <StatusIndicator />
          </div>

          <div className="w-full sm:w-48 [&_[data-slot=select-trigger]]:h-11 [&_[data-slot=select-trigger]]:w-full">
            <I18nControls />
          </div>
        </div>
      </div>
    </footer>
  );
};
