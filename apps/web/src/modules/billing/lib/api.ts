import { mutationOptions, queryOptions } from "@tanstack/react-query";

import { handle } from "@workspace/api/utils";

import { api } from "~/lib/api/client";

import type { InferRequestType } from "hono/client";

const KEY = "billing";

// Response schemas pull Drizzle and every table into the bundle: load them
// only when a dashboard query runs, not on pages that merely import this.
const loadSchemas = () => import("@workspace/api/schema");

const queries = {
  region: {
    get: () =>
      queryOptions({
        queryKey: [KEY, "region"],
        queryFn: () => handle(api.billing.region.$get)(),
        // The answer follows the visitor's network: always revalidate (on
        // mount, focus and reconnect) so a cached region cannot outlive it.
        staleTime: 0,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        // One retry: a failed lookup falls back to full prices quickly.
        retry: 1,
      }),
  },
  summary: {
    get: (id: string) =>
      queryOptions({
        queryKey: [KEY, "summary", id],
        queryFn: async () =>
          handle(api.billing.summary.$get, {
            schema: (await loadSchemas()).getBillingSummaryResponseSchema,
          })({
            query: {
              referenceId: id,
            },
          }),
      }),
  },
  usage: {
    getByMeterId: (
      meterId: string,
      query: InferRequestType<
        (typeof api.billing.usage)[":meterId"]["$get"]
      >["query"],
    ) =>
      queryOptions({
        queryKey: [KEY, "usage", meterId, query],
        queryFn: () =>
          handle(api.billing.usage[":meterId"].$get)({
            param: {
              meterId,
            },
            query,
          }),
      }),
  },
};

const mutations = {
  portal: {
    get: mutationOptions({
      mutationKey: [KEY, "portal"],
      mutationFn: (data: InferRequestType<typeof api.billing.portal.$get>) =>
        handle(api.billing.portal.$get)(data),
    }),
  },
  checkout: {
    create: mutationOptions({
      mutationKey: [KEY, "checkout"],
      mutationFn: (data: InferRequestType<typeof api.billing.checkout.$post>) =>
        handle(api.billing.checkout.$post)(data),
    }),
  },
};

export const billing = {
  queries,
  mutations,
} as const;
