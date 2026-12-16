import Image from "next/image";

import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getLocale, getTranslation } from "~/lib/i18n";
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
        <header className="text-navy -mt-1 mb-auto flex self-start justify-self-start">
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
          {children}
        </div>
      </section>

      <aside className="bg-card relative hidden flex-col items-center justify-center gap-10 overflow-hidden border-s p-10 lg:flex">
        <div className="relative w-full max-w-xs">
          <div
            aria-hidden
            className="bg-primary/20 absolute inset-0 rounded-full blur-3xl"
          />
          <Image
            src={`/images/panel/${panel}.png`}
            alt={t("auth:brand.alt")}
            width={760}
            height={1520}
            sizes="320px"
            priority
            className="relative h-auto w-full rounded-xl border"
          />
        </div>
        <div className="flex max-w-sm flex-col gap-2 text-center">
          <p className="text-foreground text-xl font-semibold tracking-tight text-balance">
            {t("auth:brand.tagline")}
          </p>
          <p className="text-muted-foreground text-sm">
            {t("auth:brand.privacy")}
          </p>
        </div>
      </aside>
    </main>
  );
}
