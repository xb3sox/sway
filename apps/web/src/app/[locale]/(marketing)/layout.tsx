import { getSession } from "~/lib/auth/server";
import { getTranslation } from "~/lib/i18n";
import { RouteI18n } from "~/lib/providers/route-i18n";
import { ToasterLazy } from "~/modules/common/toaster-lazy";
import { Footer } from "~/modules/marketing/layout/footer/footer";
import { Header } from "~/modules/marketing/layout/header/header";

export default async function MainLayout(props: { children: React.ReactNode }) {
  const session = await getSession();
  const { t } = await getTranslation({ ns: "common" });

  return (
    <RouteI18n ns={["marketing", "billing", "auth"]}>
      <a
        href="#main"
        className="bg-background text-foreground focus-visible:ring-ring sr-only z-50 rounded-md border px-4 py-3 font-medium focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus-visible:ring-2 focus-visible:outline-none"
      >
        {t("skipToContent")}
      </a>
      <Header initialSession={session} />
      <main id="main" tabIndex={-1} className="w-full outline-none">
        {props.children}
      </main>
      <Footer />
      <ToasterLazy />
    </RouteI18n>
  );
}
