"use client";

import { DataTable } from "@workspace/ui-web/data-table/data-table";
import { DataTableSkeleton } from "@workspace/ui-web/data-table/data-table-skeleton";

import { admin } from "~/modules/admin/lib/api";
import { useDataTable } from "~/modules/common/hooks/use-data-table";

import { useColumns } from "./columns";

interface SessionsDataTableProps {
  readonly userId: string;
}

export const SessionsDataTable = ({ userId }: SessionsDataTableProps) => {
  const columns = useColumns(userId);

  const { table, query } = useDataTable({
    persistance: "local",
    columns,
    initialState: { sorting: [{ id: "createdAt", desc: true }] },
    enableRowSelection: false,
    query: ({ page, perPage, sorting }) =>
      admin.queries.users.getSessions({
        id: userId,
        page: page.toString(),
        perPage: perPage.toString(),
        sort: JSON.stringify(sorting),
      }),
  });

  if (query.isLoading) {
    return (
      <DataTableSkeleton
        columnCount={4}
        filterCount={0}
        cellWidths={["10rem", "24rem", "7rem", "4rem"]}
        shrinkZero
      />
    );
  }

  return <DataTable table={table} />;
};
