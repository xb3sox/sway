import { queryOptions } from "@tanstack/react-query";

import { authClient } from "~/lib/auth/client";

export const organizationListQueryKey = (userId: string | undefined) =>
  ["organization", "list", userId ?? null] as const;

/** Lists the user's organizations; never fires for guests (no 401). */
export const organizationListQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: organizationListQueryKey(userId),
    queryFn: () =>
      authClient.organization.list({ fetchOptions: { throw: true } }),
    enabled: !!userId,
    // Membership changes only refresh Better Auth's own cache.
    staleTime: 0,
  });
