import { LinkKind, LinkReason } from "@workspace/auth";

import { getMetadata } from "~/lib/metadata";
import { UpdatePasswordForm } from "~/modules/auth/form/password/update";
import { LinkProblem } from "~/modules/auth/link/link-problem";

export const generateMetadata = getMetadata({
  title: "auth:account.password.update.title",
});

interface UpdatePasswordPageProps {
  readonly searchParams: Promise<{
    readonly token?: string;
  }>;
}

const UpdatePassword = async ({ searchParams }: UpdatePasswordPageProps) => {
  const { token } = await searchParams;

  return token ? (
    <UpdatePasswordForm token={token} />
  ) : (
    <LinkProblem kind={LinkKind.RESET_PASSWORD} reason={LinkReason.SPENT} />
  );
};

export default UpdatePassword;
