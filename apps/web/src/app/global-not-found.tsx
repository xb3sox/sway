import "~/assets/styles/globals.css";
import { headers } from "next/headers";

import { appConfig } from "~/config/app";
import { Providers } from "~/lib/providers/providers";
import { PATHNAME_HEADER, localeFromPathname } from "~/lib/resolve-locale";
import { BaseLayout } from "~/modules/common/layout/base";
import { NotFound } from "~/modules/common/not-found";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Not found",
  robots: { index: false, follow: false },
};

export default async function GlobalNotFound() {
  const locale = localeFromPathname(
    (await headers()).get(PATHNAME_HEADER),
    appConfig.locale,
  );

  return (
    <BaseLayout locale={locale}>
      <Providers locale={locale}>
        <NotFound locale={locale} />
      </Providers>
    </BaseLayout>
  );
}
