import { redirect } from "next/navigation";

import { authConfig } from "~/config/auth";
import { pathsConfig } from "~/config/paths";
import { getSession } from "~/lib/auth/server";
import { getMetadata } from "~/lib/metadata";
import { PageHeader } from "~/modules/common/layout/dashboard/page-header";
import { EditEmail } from "~/modules/user/settings/general/edit-email";
import { Accounts } from "~/modules/user/settings/security/accounts";
import { EditPassword } from "~/modules/user/settings/security/edit-password";
import { Passkeys } from "~/modules/user/settings/security/passkeys";
import { Sessions } from "~/modules/user/settings/security/sessions";
import { TwoFactorAuthentication } from "~/modules/user/settings/security/two-factor/two-factor";

export const generateMetadata = getMetadata({
  title: "auth:account.settings.security.title",
  description: "auth:account.settings.security.description",
});

export default async function SettingsPage() {
  const session = await getSession();

  if (!session?.user) {
    return redirect(pathsConfig.auth.login);
  }

  const { user } = session;

  return (
    <>
      <PageHeader
        title="auth:account.settings.security.title"
        description="auth:account.settings.security.description"
      />
      <div className="grid min-w-0 items-start gap-3 lg:grid-cols-2">
        <div className="grid min-w-0 gap-3">
          <EditEmail user={user} />

          <Accounts />
          {authConfig.providers.passkey && <Passkeys />}
        </div>
        <div className="grid min-w-0 gap-3">
          <EditPassword />
          <TwoFactorAuthentication />
        </div>
      </div>
      <Sessions />
    </>
  );
}
