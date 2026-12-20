import Image from "next/image";

import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getLocale, getTranslation } from "~/lib/i18n";
import { AppProviders } from "~/lib/providers/app-providers";
import { RouteI18n } from "~/lib/providers/route-i18n";
import { TurboLink } from "~/modules/common/turbo-link";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = await getTranslation({ ns: ["common", "auth"] });
  const locale = await getLocale();
  const panel = locale === "ar" ? "today-ar" : "today-en";

  return (
    <main className="grid w-full flex-1 lg:grid-cols-2">
      <section className="flex h-full flex-col items-center justify-center p-6 lg:p-10">
        <header className="-mt-1 mb-auto flex self-start justify-self-start">
          <TurboLink
            href={pathsConfig.index}
            className="flex shrink-0 items-center gap-3"
            aria-label={t("common:home")}
          >
            <Icons.Logo className="text-primary h-8" />
            <Icons.LogoText className="text-foreground h-4" />
          </TurboLink>
        </header>
        <div className="mt-16 mb-auto flex w-full max-w-md flex-col gap-6 pb-16">
          <AppProviders>
            <RouteI18n ns={["auth", "organization"]}>{children}</RouteI18n>
          </AppProviders>
        </div>
      </section>

      <aside className="bg-peach/60 dark:bg-peach/40 text-on-tint relative hidden flex-col items-center justify-center gap-10 overflow-hidden border-s p-10 lg:flex">
        <div className="relative w-full max-w-xs">
          <Image
            src={`/images/panel/${panel}.png`}
            alt={t("auth:brand.alt")}
            width={760}
            height={1520}
            sizes="320px"
            className="relative h-auto w-full rounded-xl border"
          />
        </div>
        <div className="flex max-w-sm flex-col gap-2 text-center">
          <p className="text-xl font-semibold tracking-tight text-balance">
            {t("auth:brand.tagline")}
          </p>
          <p className="text-sm">{t("auth:brand.privacy")}</p>
        </div>
      </aside>
    </main>
  );
}
