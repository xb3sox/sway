"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { getLinkReason, LinkKind, LinkReason } from "@workspace/auth";
import { useTranslation } from "@workspace/i18n";
import { Button, buttonVariants } from "@workspace/ui-web/button";
import { Spinner } from "@workspace/ui-web/spinner";

import { pathsConfig } from "~/config/paths";
import { TurboLink } from "~/modules/common/turbo-link";
import { user } from "~/modules/user/lib/api";

import { AuthHeader } from "../layout/header";
import { getAuthFailure } from "../lib/error";
import { LinkProblem } from "./link-problem";

interface ConfirmDeletionProps {
  readonly token: string;
  readonly email: string;
}

/** The server checks again that the link belongs to the signed-in account. */
export const ConfirmDeletion = ({ token, email }: ConfirmDeletionProps) => {
  const { t } = useTranslation("auth");
  const router = useRouter();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState<LinkReason>();

  const deletion = useMutation({
    ...user.mutations.delete.user,
    onSuccess: () => {
      queryClient.clear();
      router.replace(pathsConfig.auth.deleted);
    },
    onError: (error, ...args) => {
      const reason = getLinkReason({
        kind: LinkKind.DELETE_ACCOUNT,
        ...getAuthFailure(error),
      });
      if (reason === LinkReason.SPENT || reason === LinkReason.BLOCKED) {
        setReason(reason);
        return;
      }
      queryClient.getDefaultOptions().mutations?.onError?.(error, ...args);
    },
  });

  if (reason) {
    return (
      <LinkProblem kind={LinkKind.DELETE_ACCOUNT} reason={reason} isSignedIn />
    );
  }

  const isBusy = deletion.isPending || deletion.isSuccess;

  return (
    <>
      <AuthHeader
        title={t("link.delete.confirm.title")}
        description={t("link.delete.confirm.description")}
      />
      <p className="font-medium break-all">
        <bdi>{email}</bdi>
      </p>
      <div className="flex flex-col gap-2">
        <Button
          variant="destructive"
          size="lg"
          onClick={() => deletion.mutate({ token })}
          disabled={isBusy}
        >
          {isBusy ? <Spinner /> : t("account.delete.cta")}
        </Button>
        <TurboLink
          href={pathsConfig.dashboard.user.index}
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          {t("link.delete.confirm.keep")}
        </TurboLink>
      </div>
    </>
  );
};
