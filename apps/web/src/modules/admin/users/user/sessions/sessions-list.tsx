"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useTranslation } from "@workspace/i18n";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Spinner } from "@workspace/ui-web/spinner";
import { toast } from "@workspace/ui-web/toast";

import { admin } from "~/modules/admin/lib/api";

import { SessionsDataTable } from "./data-table/sessions-data-table";

interface SessionsListProps {
  readonly id: string;
}

export const SessionsList = ({ id }: SessionsListProps) => {
  const { t } = useTranslation(["common", "auth", "admin"]);
  const queryClient = useQueryClient();

  const revokeAll = useMutation({
    ...admin.mutations.users.sessions.revokeAll,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["admin", "users", id, "sessions"],
      });
      toast.add({
        title: t("users.user.sessions.revokeAll.success"),
        type: "success",
      });
    },
  });

  return (
    <section className="flex w-full flex-col gap-4">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight">
          {t("sessions")}
        </h2>

        <Button
          variant="outline"
          size="sm"
          onClick={() => revokeAll.mutate({ userId: id })}
          disabled={revokeAll.isPending}
        >
          {revokeAll.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <Icons.Trash className="size-4" />
          )}
          {t("revokeAll")}
        </Button>
      </header>

      <SessionsDataTable userId={id} />
    </section>
  );
};
