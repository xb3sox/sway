import { redirect } from "next/navigation";

import { pathsConfig } from "~/config/paths";
import { getSession } from "~/lib/auth/server";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { PageHeader } from "~/modules/common/layout/dashboard/page-header";
import { DeleteAccount } from "~/modules/user/settings/general/delete-account";
import { EditAvatar } from "~/modules/user/settings/general/edit-avatar";
import { EditName } from "~/modules/user/settings/general/edit-name";
import { LanguageSwitcher } from "~/modules/user/settings/general/language-switcher";

export const generateMetadata = getMetadata({
  title: "auth:account.settings.title",
  description: "auth:account.settings.header.description",
});

export default async function SettingsPage() {
  const session = await getSession();

  if (!session?.user) {
    return redirect(pathsConfig.auth.login);
  }

  const { user } = session;
  const { t } = await getTranslation({ ns: "dashboard" });

  return (
    <div className="mx-auto grid w-full max-w-[920px] gap-4">
      <PageHeader
        title="auth:account.settings.title"
        description="auth:account.settings.header.description"
      />
      <div className="grid min-w-0 gap-3 lg:grid-cols-2 lg:[&_[data-slot=card-footer]]:mt-auto lg:[&>[data-slot=card]]:flex lg:[&>[data-slot=card]]:h-full lg:[&>[data-slot=card]]:flex-col">
        <EditAvatar user={user} />
        <EditName user={user} />
      </div>
      <h2 className="mt-1 text-sm font-semibold">
        {t("user.yovlo.settingsSections.section")}
      </h2>
      <LanguageSwitcher />
      <h2 className="mt-1 text-sm font-semibold">
        {t("user.yovlo.settingsSections.danger")}
      </h2>
      <DeleteAccount user={user} />
    </div>
  );
}
