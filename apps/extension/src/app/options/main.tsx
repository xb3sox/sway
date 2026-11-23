import "~/lib/jitless";

import { Icons } from "@workspace/ui-web/icons";

import { Layout, render } from "~/modules/common/layout/layout";
import { AccountCard } from "~/modules/sway/components/panel/account";
import { useT } from "~/modules/sway/lib/hooks";
import { BRAND } from "~/modules/sway/lib/i18n";

const Options = () => {
  const { t } = useT();

  return (
    <main className="flex w-full max-w-sm flex-col items-center gap-6 text-center">
      <Icons.Logo className="text-primary w-16" />
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{BRAND}</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          {t("options.description")}
        </p>
      </div>
      <div className="w-full text-start">
        <AccountCard />
      </div>
    </main>
  );
};

render(
  "root",
  <Layout className="p-8">
    <Options />
  </Layout>,
);
