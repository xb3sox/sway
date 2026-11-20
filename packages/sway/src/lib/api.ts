import {
  mutationOptions,
  queryOptions,
  useQueryClient,
} from "@tanstack/react-query";

import { handle } from "@workspace/api/utils";

import { getSwayApiClient } from "./client";

import type { SwayApiClient } from "./client";
import type { InferRequestType } from "hono/client";

const KEY = "sway";

type SwayRouter = SwayApiClient["sway"];

/** Invalidate every SWAY query after a mutation. */
export const invalidateSway = (
  queryClient: ReturnType<typeof useQueryClient>,
) => void queryClient.invalidateQueries({ queryKey: [KEY] });

const queries = {
  recommendations: {
    list: () =>
      queryOptions({
        queryKey: [KEY, "recommendations"],
        queryFn: () => handle(getSwayApiClient().sway.recommendations.$get)(),
      }),
  },
  matches: {
    list: () =>
      queryOptions({
        queryKey: [KEY, "matches"],
        queryFn: () => handle(getSwayApiClient().sway.matches.$get)(),
      }),
    get: (id: string) =>
      queryOptions({
        queryKey: [KEY, "matches", id],
        queryFn: () =>
          handle(getSwayApiClient().sway.matches[":id"].$get)({
            param: { id },
          }),
      }),
  },
  conversations: {
    list: () =>
      queryOptions({
        queryKey: [KEY, "conversations"],
        queryFn: () => handle(getSwayApiClient().sway.conversations.$get)(),
      }),
    get: (id: string) =>
      queryOptions({
        queryKey: [KEY, "conversations", id],
        queryFn: () =>
          handle(getSwayApiClient().sway.conversations[":id"].$get)({
            param: { id },
          }),
      }),
  },
  dates: {
    list: () =>
      queryOptions({
        queryKey: [KEY, "dates"],
        queryFn: () => handle(getSwayApiClient().sway.dates.$get)(),
      }),
  },
  profile: {
    get: () =>
      queryOptions({
        queryKey: [KEY, "profile"],
        queryFn: () => handle(getSwayApiClient().sway.profile.$get)(),
      }),
  },
  preferences: {
    get: () =>
      queryOptions({
        queryKey: [KEY, "preferences"],
        queryFn: () => handle(getSwayApiClient().sway.preferences.$get)(),
      }),
  },
  memory: {
    list: (matchId?: string) =>
      queryOptions({
        queryKey: [KEY, "memory", matchId ?? "all"],
        queryFn: () =>
          handle(getSwayApiClient().sway.memory.$get)({
            query: matchId ? { matchId } : {},
          }),
      }),
  },
  automation: {
    get: () =>
      queryOptions({
        queryKey: [KEY, "automation"],
        queryFn: () => handle(getSwayApiClient().sway.automation.$get)(),
      }),
  },
  automationRules: {
    list: () =>
      queryOptions({
        queryKey: [KEY, "automation", "rules"],
        queryFn: () => handle(getSwayApiClient().sway.automation.rules.$get)(),
      }),
  },
  usage: {
    today: () =>
      queryOptions({
        queryKey: [KEY, "usage"],
        queryFn: () => handle(getSwayApiClient().sway.usage.$get)(),
      }),
  },
  telegram: {
    status: () =>
      queryOptions({
        queryKey: [KEY, "telegram"],
        queryFn: () => handle(getSwayApiClient().sway.telegram.status.$get)(),
      }),
  },
};
/** JSON body type of a Hono RPC route. */
type JsonOf<T> = InferRequestType<T> extends { json: infer J } ? J : never;

const mutations = {
  onboarding: {
    complete: mutationOptions({
      mutationKey: [KEY, "onboarding"],
      mutationFn: (json: JsonOf<SwayRouter["onboarding"]["$post"]>) =>
        handle(getSwayApiClient().sway.onboarding.$post)({ json }),
    }),
  },
  profile: {
    upsert: mutationOptions({
      mutationKey: [KEY, "profile"],
      mutationFn: (json: JsonOf<SwayRouter["profile"]["$put"]>) =>
        handle(getSwayApiClient().sway.profile.$put)({ json }),
    }),
    analyze: mutationOptions({
      mutationKey: [KEY, "profile", "analyze"],
      mutationFn: () => handle(getSwayApiClient().sway.profile.analyze.$post)(),
    }),
    improveBio: mutationOptions({
      mutationKey: [KEY, "profile", "improve-bio"],
      mutationFn: () =>
        handle(getSwayApiClient().sway.profile["improve-bio"].$post)(),
    }),
  },
  matches: {
    create: mutationOptions({
      mutationKey: [KEY, "matches", "create"],
      mutationFn: (json: JsonOf<SwayRouter["matches"]["$post"]>) =>
        handle(getSwayApiClient().sway.matches.$post)({ json }),
    }),
    updateStatus: mutationOptions({
      mutationKey: [KEY, "matches", "status"],
      mutationFn: (input: {
        id: string;
        status: JsonOf<SwayRouter["matches"][":id"]["$patch"]>["status"];
      }) =>
        handle(getSwayApiClient().sway.matches[":id"].$patch)({
          param: { id: input.id },
          json: { status: input.status },
        }),
    }),
  },
  conversations: {
    create: mutationOptions({
      mutationKey: [KEY, "conversations", "create"],
      mutationFn: (matchId: string) =>
        handle(getSwayApiClient().sway.matches[":id"].conversation.$post)({
          param: { id: matchId },
        }),
    }),
    addMessage: mutationOptions({
      mutationKey: [KEY, "conversations", "message"],
      mutationFn: (input: {
        id: string;
        json: JsonOf<SwayRouter["conversations"][":id"]["messages"]["$post"]>;
      }) =>
        handle(getSwayApiClient().sway.conversations[":id"].messages.$post)({
          param: { id: input.id },
          json: input.json,
        }),
    }),
    suggest: mutationOptions({
      mutationKey: [KEY, "conversations", "suggest"],
      mutationFn: (input: {
        id: string;
        json: JsonOf<SwayRouter["conversations"][":id"]["suggest"]["$post"]>;
      }) =>
        handle(getSwayApiClient().sway.conversations[":id"].suggest.$post)({
          param: { id: input.id },
          json: input.json,
        }),
    }),
    summarize: mutationOptions({
      mutationKey: [KEY, "conversations", "summarize"],
      mutationFn: (id: string) =>
        handle(getSwayApiClient().sway.conversations[":id"].summarize.$post)({
          param: { id },
        }),
    }),
  },
  recommendations: {
    refresh: mutationOptions({
      mutationKey: [KEY, "recommendations", "refresh"],
      mutationFn: () =>
        handle(getSwayApiClient().sway.recommendations.refresh.$post)(),
    }),
    decide: mutationOptions({
      mutationKey: [KEY, "recommendations", "decision"],
      mutationFn: (input: {
        id: string;
        json: JsonOf<SwayRouter["recommendations"][":id"]["decision"]["$post"]>;
      }) =>
        handle(getSwayApiClient().sway.recommendations[":id"].decision.$post)({
          param: { id: input.id },
          json: input.json,
        }),
    }),
  },
  dates: {
    create: mutationOptions({
      mutationKey: [KEY, "dates", "create"],
      mutationFn: (json: JsonOf<SwayRouter["dates"]["$post"]>) =>
        handle(getSwayApiClient().sway.dates.$post)({ json }),
    }),
    update: mutationOptions({
      mutationKey: [KEY, "dates", "update"],
      mutationFn: (input: {
        id: string;
        json: JsonOf<SwayRouter["dates"][":id"]["$patch"]>;
      }) =>
        handle(getSwayApiClient().sway.dates[":id"].$patch)({
          param: { id: input.id },
          json: input.json,
        }),
    }),
  },
  memory: {
    create: mutationOptions({
      mutationKey: [KEY, "memory", "create"],
      mutationFn: (json: JsonOf<SwayRouter["memory"]["$post"]>) =>
        handle(getSwayApiClient().sway.memory.$post)({ json }),
    }),
    remove: mutationOptions({
      mutationKey: [KEY, "memory", "remove"],
      mutationFn: (id: string) =>
        handle(getSwayApiClient().sway.memory[":id"].$delete)({
          param: { id },
        }),
    }),
  },
  boundaries: {
    create: mutationOptions({
      mutationKey: [KEY, "boundaries", "create"],
      mutationFn: (json: JsonOf<SwayRouter["boundaries"]["$post"]>) =>
        handle(getSwayApiClient().sway.boundaries.$post)({ json }),
    }),
    remove: mutationOptions({
      mutationKey: [KEY, "boundaries", "remove"],
      mutationFn: (id: string) =>
        handle(getSwayApiClient().sway.boundaries[":id"].$delete)({
          param: { id },
        }),
    }),
  },
  voice: {
    update: mutationOptions({
      mutationKey: [KEY, "voice"],
      mutationFn: (json: JsonOf<SwayRouter["voice"]["$patch"]>) =>
        handle(getSwayApiClient().sway.voice.$patch)({ json }),
    }),
  },
  automation: {
    update: mutationOptions({
      mutationKey: [KEY, "automation", "update"],
      mutationFn: (json: JsonOf<SwayRouter["automation"]["$patch"]>) =>
        handle(getSwayApiClient().sway.automation.$patch)({ json }),
    }),
  },
  automationRules: {
    create: mutationOptions({
      mutationKey: [KEY, "automation", "rules", "create"],
      mutationFn: (json: JsonOf<SwayRouter["automation"]["rules"]["$post"]>) =>
        handle(getSwayApiClient().sway.automation.rules.$post)({ json }),
    }),
    update: mutationOptions({
      mutationKey: [KEY, "automation", "rules", "update"],
      mutationFn: (input: {
        id: string;
        json: JsonOf<SwayRouter["automation"]["rules"][":id"]["$patch"]>;
      }) =>
        handle(getSwayApiClient().sway.automation.rules[":id"].$patch)({
          param: { id: input.id },
          json: input.json,
        }),
    }),
    remove: mutationOptions({
      mutationKey: [KEY, "automation", "rules", "remove"],
      mutationFn: (id: string) =>
        handle(getSwayApiClient().sway.automation.rules[":id"].$delete)({
          param: { id },
        }),
    }),
  },
  feedback: {
    create: mutationOptions({
      mutationKey: [KEY, "feedback", "create"],
      mutationFn: (json: JsonOf<SwayRouter["feedback"]["$post"]>) =>
        handle(getSwayApiClient().sway.feedback.$post)({ json }),
    }),
  },
  telegram: {
    link: mutationOptions({
      mutationKey: [KEY, "telegram", "link"],
      mutationFn: () => handle(getSwayApiClient().sway.telegram.link.$post)(),
    }),
    unlink: mutationOptions({
      mutationKey: [KEY, "telegram", "unlink"],
      mutationFn: () => handle(getSwayApiClient().sway.telegram.link.$delete)(),
    }),
  },
  privacy: {
    deleteData: mutationOptions({
      mutationKey: [KEY, "privacy", "delete"],
      mutationFn: () =>
        handle(getSwayApiClient().sway.privacy.delete.$post)({
          json: { confirm: "DELETE" },
        }),
    }),
  },
};

export const swayQueries = queries;
export const swayMutations = mutations;
