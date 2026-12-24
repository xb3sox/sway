import { toInternalPath } from "@workspace/shared/utils";

import { getMetadata } from "~/lib/metadata";
import { LoginFlow } from "~/modules/auth/login";
import { NoScript } from "~/modules/common/no-script";

export const generateMetadata = getMetadata({
  title: "auth:login.title",
});

const Login = async ({
  searchParams,
}: {
  searchParams: Promise<{
    redirectTo?: string;
    invitationId?: string;
    email?: string;
  }>;
}) => {
  const { redirectTo, invitationId, email } = await searchParams;

  return (
    <>
      <NoScript />
      <LoginFlow
        redirectTo={toInternalPath(redirectTo)}
        invitationId={invitationId}
        email={email}
      />
    </>
  );
};

export default Login;
