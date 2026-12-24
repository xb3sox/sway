import "~/lib/jitless";
import { Layout, render } from "~/modules/common/layout/layout";
import { AccountCard } from "~/modules/yovlo/components/panel/account";
import { Section } from "~/modules/yovlo/components/panel/kit";
import { Logo } from "~/modules/yovlo/components/panel/logo";
import { useT } from "~/modules/yovlo/lib/hooks";
import { BRAND } from "~/modules/yovlo/lib/i18n";
import { useCloudDelete } from "~/modules/yovlo/lib/sync";

const Options = () => {
  const { t, locale, rtl } = useT();
  useCloudDelete();

  return (
    <main
      dir={rtl ? "rtl" : "ltr"}
      lang={locale}
      className="flex w-full max-w-170 flex-col gap-8"
    >
      <header className="flex items-center gap-4">
        <Logo className="size-14" />
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{BRAND}</h1>
          <p className="text-muted-foreground text-sm text-pretty">
            {t("options.description")}
          </p>
        </div>
      </header>
      <Section title={t("account.title")}>
        <AccountCard />
      </Section>
    </main>
  );
};

render(
  "root",
  <Layout className="justify-start gap-10 px-4 py-6 sm:px-8 sm:py-10">
    <Options />
  </Layout>,
);
