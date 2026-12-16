import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";

export async function NotFound({ locale }: { locale?: string } = {}) {
  const { t } = await getTranslation({ ns: "common", locale });

  return (
    <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-8 p-6">
      <Icons.Logo className="text-primary h-10" aria-hidden />

      <div className="flex flex-col items-center justify-center gap-4">
        <h1 className="text-center text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          {t("notFoundPage.title")}
        </h1>
        <p className="text-muted-foreground max-w-md text-center text-balance">
          {t("notFoundPage.description")}
        </p>
      </div>

      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <TurboLink
          href={pathsConfig.index}
          className={buttonVariants({ variant: "default" })}
        >
          {t("notFoundPage.home")}
        </TurboLink>
        <TurboLink
          href={pathsConfig.marketing.safety}
          className={buttonVariants({ variant: "ghost" })}
        >
          {t("notFoundPage.safetyLink")}
        </TurboLink>
      </div>
    </main>
  );
}
