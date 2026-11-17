import { mutationOptions, queryOptions } from "@tanstack/react-query";

import { handle } from "@workspace/api/utils";

import { api } from "~/lib/api/client";

import type { InferRequestType } from "hono/client";

const KEY = "sway";

const queries = {
  recommendations: {
    list: () =>
      queryOptions({
        queryKey: [KEY, "recommendations"],
        queryFn: () => handle(api.sway.recommendations.$get)(),
      }),
  },
  matches: {
    list: () =>
      queryOptions({
        queryKey: [KEY, "matches"],
        queryFn: () => handle(api.sway.matches.$get)(),
      }),
    get: (id: string) =>
      queryOptions({
        queryKey: [KEY, "matches", id],
        queryFn: () =>
          handle(api.sway.matches[":id"].$get)({
            param: { id },
          }),
      }),
  },
  conversations: {
    list: () =>
      queryOptions({
        queryKey: [KEY, "conversations"],
        queryFn: () => handle(api.sway.conversations.$get)(),
      }),
    get: (id: string) =>
      queryOptions({
        queryKey: [KEY, "conversations", id],
        queryFn: () =>
          handle(api.sway.conversations[":id"].$get)({
            param: { id },
          }),
      }),
  },
  dates: {
    list: () =>
      queryOptions({
        queryKey: [KEY, "dates"],
        queryFn: () => handle(api.sway.dates.$get)(),
      }),
  },
  profile: {
    get: () =>
      queryOptions({
        queryKey: [KEY, "profile"],
        queryFn: () => handle(api.sway.profile.$get)(),
      }),
  },
  preferences: {
    get: () =>
      queryOptions({
        queryKey: [KEY, "preferences"],
        queryFn: () => handle(api.sway.preferences.$get)(),
      }),
  },
  memory: {
    list: (matchId?: string) =>
      queryOptions({
        queryKey: [KEY, "memory", matchId ?? "all"],
        queryFn: () =>
          handle(api.sway.memory.$get)({
            query: matchId ? { matchId } : {},
          }),
      }),
  },
  automation: {
    get: () =>
      queryOptions({
        queryKey: [KEY, "automation"],
        queryFn: () => handle(api.sway.automation.$get)(),
      }),
  },
  telegram: {
    status: () =>
      queryOptions({
        queryKey: [KEY, "telegram"],
        queryFn: () => handle(api.sway.telegram.status.$get)(),
      }),
  },
};
/** JSON body type of a Hono RPC route. */
type JsonOf<T> = InferRequestType<T> extends { json: infer J } ? J : never;

const mutations = {
  onboarding: {
    complete: mutationOptions({
      mutationKey: [KEY, "onboarding"],
      mutationFn: (json: JsonOf<typeof api.sway.onboarding.$post>) =>
        handle(api.sway.onboarding.$post)({ json }),
    }),
  },
  profile: {
    upsert: mutationOptions({
      mutationKey: [KEY, "profile"],
      mutationFn: (json: JsonOf<typeof api.sway.profile.$put>) =>
        handle(api.sway.profile.$put)({ json }),
    }),
    analyze: mutationOptions({
      mutationKey: [KEY, "profile", "analyze"],
      mutationFn: () => handle(api.sway.profile.analyze.$post)(),
    }),
    improveBio: mutationOptions({
      mutationKey: [KEY, "profile", "improve-bio"],
      mutationFn: () => handle(api.sway.profile["improve-bio"].$post)(),
    }),
  },
  matches: {
    create: mutationOptions({
      mutationKey: [KEY, "matches", "create"],
      mutationFn: (json: JsonOf<typeof api.sway.matches.$post>) =>
        handle(api.sway.matches.$post)({ json }),
    }),
    updateStatus: mutationOptions({
      mutationKey: [KEY, "matches", "status"],
      mutationFn: (input: {
        id: string;
        status: JsonOf<(typeof api.sway.matches)[":id"]["$patch"]>["status"];
      }) =>
        handle(api.sway.matches[":id"].$patch)({
          param: { id: input.id },
          json: { status: input.status },
        }),
    }),
    remove: mutationOptions({
      mutationKey: [KEY, "matches", "remove"],
      mutationFn: (id: string) =>
        handle(api.sway.matches[":id"].$delete)({ param: { id } }),
    }),
  },
  conversations: {
    create: mutationOptions({
      mutationKey: [KEY, "conversations", "create"],
      mutationFn: (matchId: string) =>
        handle(api.sway.matches[":id"].conversation.$post)({
          param: { id: matchId },
        }),
    }),
    addMessage: mutationOptions({
      mutationKey: [KEY, "conversations", "message"],
      mutationFn: (input: {
        id: string;
        json: JsonOf<
          (typeof api.sway.conversations)[":id"]["messages"]["$post"]
        >;
      }) =>
        handle(api.sway.conversations[":id"].messages.$post)({
          param: { id: input.id },
          json: input.json,
        }),
    }),
    suggest: mutationOptions({
      mutationKey: [KEY, "conversations", "suggest"],
      mutationFn: (input: {
        id: string;
        json: JsonOf<
          (typeof api.sway.conversations)[":id"]["suggest"]["$post"]
        >;
      }) =>
        handle(api.sway.conversations[":id"].suggest.$post)({
          param: { id: input.id },
          json: input.json,
        }),
    }),
    summarize: mutationOptions({
      mutationKey: [KEY, "conversations", "summarize"],
      mutationFn: (id: string) =>
        handle(api.sway.conversations[":id"].summarize.$post)({
          param: { id },
        }),
    }),
  },
  recommendations: {
    refresh: mutationOptions({
      mutationKey: [KEY, "recommendations", "refresh"],
      mutationFn: () => handle(api.sway.recommendations.refresh.$post)(),
    }),
    decide: mutationOptions({
      mutationKey: [KEY, "recommendations", "decision"],
      mutationFn: (input: {
        id: string;
        json: JsonOf<
          (typeof api.sway.recommendations)[":id"]["decision"]["$post"]
        >;
      }) =>
        handle(api.sway.recommendations[":id"].decision.$post)({
          param: { id: input.id },
          json: input.json,
        }),
    }),
  },
  dates: {
    create: mutationOptions({
      mutationKey: [KEY, "dates", "create"],
      mutationFn: (json: JsonOf<typeof api.sway.dates.$post>) =>
        handle(api.sway.dates.$post)({ json }),
    }),
    update: mutationOptions({
      mutationKey: [KEY, "dates", "update"],
      mutationFn: (input: {
        id: string;
        json: JsonOf<(typeof api.sway.dates)[":id"]["$patch"]>;
      }) =>
        handle(api.sway.dates[":id"].$patch)({
          param: { id: input.id },
          json: input.json,
        }),
    }),
  },
  memory: {
    create: mutationOptions({
      mutationKey: [KEY, "memory", "create"],
      mutationFn: (json: JsonOf<typeof api.sway.memory.$post>) =>
        handle(api.sway.memory.$post)({ json }),
    }),
    update: mutationOptions({
      mutationKey: [KEY, "memory", "update"],
      mutationFn: (input: {
        id: string;
        json: JsonOf<(typeof api.sway.memory)[":id"]["$patch"]>;
      }) =>
        handle(api.sway.memory[":id"].$patch)({
          param: { id: input.id },
          json: input.json,
        }),
    }),
    remove: mutationOptions({
      mutationKey: [KEY, "memory", "remove"],
      mutationFn: (id: string) =>
        handle(api.sway.memory[":id"].$delete)({ param: { id } }),
    }),
  },
  boundaries: {
    create: mutationOptions({
      mutationKey: [KEY, "boundaries", "create"],
      mutationFn: (json: JsonOf<typeof api.sway.boundaries.$post>) =>
        handle(api.sway.boundaries.$post)({ json }),
    }),
    remove: mutationOptions({
      mutationKey: [KEY, "boundaries", "remove"],
      mutationFn: (id: string) =>
        handle(api.sway.boundaries[":id"].$delete)({ param: { id } }),
    }),
  },
  voice: {
    update: mutationOptions({
      mutationKey: [KEY, "voice"],
      mutationFn: (json: JsonOf<typeof api.sway.voice.$patch>) =>
        handle(api.sway.voice.$patch)({ json }),
    }),
  },
  preferences: {
    update: mutationOptions({
      mutationKey: [KEY, "preferences", "update"],
      mutationFn: (json: JsonOf<typeof api.sway.preferences.$patch>) =>
        handle(api.sway.preferences.$patch)({ json }),
    }),
  },
  automation: {
    update: mutationOptions({
      mutationKey: [KEY, "automation", "update"],
      mutationFn: (json: JsonOf<typeof api.sway.automation.$patch>) =>
        handle(api.sway.automation.$patch)({ json }),
    }),
    updatePermission: mutationOptions({
      mutationKey: [KEY, "automation", "permission"],
      mutationFn: (json: JsonOf<typeof api.sway.automation.permissions.$put>) =>
        handle(api.sway.automation.permissions.$put)({ json }),
    }),
  },
  telegram: {
    link: mutationOptions({
      mutationKey: [KEY, "telegram", "link"],
      mutationFn: () => handle(api.sway.telegram.link.$post)(),
    }),
    unlink: mutationOptions({
      mutationKey: [KEY, "telegram", "unlink"],
      mutationFn: () => handle(api.sway.telegram.link.$delete)(),
    }),
  },
  privacy: {
    deleteData: mutationOptions({
      mutationKey: [KEY, "privacy", "delete"],
      mutationFn: () => handle(api.sway.privacy.delete.$post)(),
    }),
  },
};

export const swayQueries = queries;
export const swayMutations = mutations;
