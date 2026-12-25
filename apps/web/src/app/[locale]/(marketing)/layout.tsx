import { getSession } from "~/lib/auth/server";
import { RouteI18n } from "~/lib/providers/route-i18n";
import { ToasterLazy } from "~/modules/common/toaster-lazy";
import { Footer } from "~/modules/marketing/layout/footer/footer";
import { Header } from "~/modules/marketing/layout/header/header";

export default async function MainLayout(props: { children: React.ReactNode }) {
  const session = await getSession();

  return (
    <RouteI18n ns={["marketing", "billing", "auth"]}>
      <Header initialSession={session} />
      <main id="main" tabIndex={-1} className="w-full outline-none">
        {props.children}
      </main>
      <Footer />
      <ToasterLazy />
    </RouteI18n>
  );
}
