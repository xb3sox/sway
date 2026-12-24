"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useTranslation } from "@workspace/i18n";
import { intlLocale } from "@workspace/shared/utils";
import { Button } from "@workspace/ui-web/button";
import { DataTableColumnHeader } from "@workspace/ui-web/data-table/data-table-column-header";
import { Icons } from "@workspace/ui-web/icons";
import { Spinner } from "@workspace/ui-web/spinner";
import { toast } from "@workspace/ui-web/toast";

import { admin } from "~/modules/admin/lib/api";

import type { ColumnDef } from "@tanstack/react-table";
import type { GetUserSessionsResponse } from "@workspace/api/schema";
import type { DataTableFeatures } from "@workspace/ui-web/data-table/data-table-features";

type Session = GetUserSessionsResponse["data"][number];

const SessionActions = ({
  session,
  userId,
}: {
  readonly session: Session;
  readonly userId: string;
}) => {
  const { t } = useTranslation(["common", "auth"]);
  const queryClient = useQueryClient();

  const revoke = useMutation({
    ...admin.mutations.users.sessions.revoke,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["admin", "users", userId, "sessions"],
      });
      toast.add({
        title: t("account.sessions.revoke.success"),
        type: "success",
      });
    },
  });

  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={revoke.isPending}
      onClick={() => revoke.mutate({ sessionToken: session.token })}
    >
      <span className="sr-only">{t("account.sessions.revoke.cta")}</span>
      {revoke.isPending ? (
        <Spinner className="size-4" />
      ) : (
        <Icons.Trash className="size-4" />
      )}
    </Button>
  );
};

export const useColumns = (
  userId: string,
): ColumnDef<DataTableFeatures, Session>[] => {
  const { t, i18n } = useTranslation("common");

  return [
    {
      id: "ipAddress",
      accessorKey: "ipAddress",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t("ipAddress")} />
      ),
      cell: ({ row }) => (
        <span className="font-medium">{row.original.ipAddress ?? "—"}</span>
      ),
      enableHiding: false,
    },
    {
      id: "userAgent",
      accessorKey: "userAgent",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t("userAgent")} />
      ),
      cell: ({ row }) => (
        <span
          className="text-muted-foreground block max-w-md truncate text-xs"
          title={row.original.userAgent ?? undefined}
        >
          {row.original.userAgent ?? "—"}
        </span>
      ),
      meta: { label: t("userAgent") },
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => (
        <div className="ml-auto w-fit">
          <DataTableColumnHeader column={column} title={t("createdAt")} />
        </div>
      ),
      cell: ({ row }) => (
        <div className="ml-auto text-right">
          {row.original.createdAt.toLocaleDateString(intlLocale(i18n.language))}
        </div>
      ),
      meta: { label: t("createdAt") },
    },
    {
      id: "actions",
      header: () => <span className="sr-only">{t("actions")}</span>,
      cell: ({ row }) => (
        <div className="ml-auto w-fit">
          <SessionActions session={row.original} userId={userId} />
        </div>
      ),
      enableHiding: false,
    },
  ];
};
