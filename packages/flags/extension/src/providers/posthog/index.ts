import {
  OpenFeatureEventEmitter,
  ProviderEvents,
  StandardResolutionReasons,
} from "@openfeature/web-sdk";
import { PostHogWebProvider } from "@posthog/openfeature-web-provider";
import { posthog } from "posthog-js";
import * as z from "zod";

import {
  hasTechnicalAndInteractionConsent,
  onConsentChange,
} from "@workspace/analytics-extension/data-collection";
import { logger } from "@workspace/shared/logger";

import { env } from "./env";

import type {
  EvaluationContext,
  JsonValue,
  Provider,
  ResolutionDetails,
} from "@openfeature/web-sdk";
import type {
  FlagsClientStrategy,
  FlagsEvaluationContext,
} from "@workspace/flags";

/** Usage stats are on: PostHog may send. Off, every event is dropped. */
let consented = false;
/** The last identity the app set (`undefined`: none set yet). */
let identity: FlagsEvaluationContext | null | undefined;

/** Starts PostHog: only ever called with usage stats on. */
const ensurePostHog = () => {
  if (posthog.__loaded) {
    return posthog;
  }

  posthog.init(env.VITE_POSTHOG_KEY, {
    api_host: env.VITE_POSTHOG_HOST,
    autocapture: false,
    capture_pageleave: false,
    capture_pageview: false,
    disable_external_dependency_loading: true,
    persistence: "localStorage",
    // Usage stats turned off after the start: nothing more is sent.
    before_send: (event) => (consented ? event : null),
  });

  return posthog;
};

const applyIdentity = (context: FlagsEvaluationContext | null) => {
  if (context?.targetingKey) {
    const traits: Record<string, string> = {};
    const email = z.string().safeParse(context.email);
    const name = z.string().safeParse(context.name);

    if (email.success) {
      traits.email = email.data;
    }
    if (name.success) {
      traits.name = name.data;
    }

    posthog.identify(context.targetingKey, traits);
    return;
  }

  posthog.reset();
};

const byDefault = <T>(defaultValue: T): ResolutionDetails<T> => ({
  value: defaultValue,
  reason: StandardResolutionReasons.DEFAULT,
});

/**
 * PostHog flags only with usage stats on: until then (and after they are
 * turned off) PostHog is never contacted and every flag is its default.
 */
const createConsentProvider = (): Provider => {
  const events = new OpenFeatureEventEmitter();
  let inner: PostHogWebProvider | undefined;
  let context: EvaluationContext = {};
  /** One consent check at a time, in order. */
  let queue = Promise.resolve();

  const refresh = async () => {
    consented = await hasTechnicalAndInteractionConsent();
    if (!consented) {
      inner = undefined;
      return;
    }
    if (inner) return;
    const client = ensurePostHog();
    if (identity !== undefined) applyIdentity(identity);
    const next = new PostHogWebProvider(client);
    const started = context;
    await next.initialize(started);
    // The app's context changed while the first flags loaded.
    if (context !== started) await next.onContextChange(started, context);
    inner = next;
  };

  const enqueue = () => {
    queue = queue.then(refresh).catch((error: unknown) => {
      inner = undefined;
      logger.error("[flags] consent", error);
    });
    return queue;
  };

  return {
    metadata: { name: "ConsentPostHogWebProvider" },
    runsOn: "client",
    events,
    initialize: async (initial) => {
      context = initial ?? {};
      onConsentChange(() => {
        void (async () => {
          // An opt-out applies at once, even while a start is still loading.
          consented = await hasTechnicalAndInteractionConsent();
          await enqueue();
          events.emit(ProviderEvents.ConfigurationChanged);
        })();
      });
      await enqueue();
    },
    onContextChange: async (oldContext, newContext) => {
      context = newContext;
      await inner?.onContextChange(oldContext, newContext);
    },
    resolveBooleanEvaluation: (key, defaultValue) =>
      inner?.resolveBooleanEvaluation(key, defaultValue) ??
      byDefault(defaultValue),
    resolveStringEvaluation: (key, defaultValue) =>
      inner?.resolveStringEvaluation(key, defaultValue) ??
      byDefault(defaultValue),
    resolveNumberEvaluation: (key, defaultValue) =>
      inner?.resolveNumberEvaluation(key, defaultValue) ??
      byDefault(defaultValue),
    resolveObjectEvaluation: <T extends JsonValue>(
      key: string,
      defaultValue: T,
    ) =>
      inner?.resolveObjectEvaluation(key, defaultValue) ??
      byDefault(defaultValue),
  };
};

export const strategy = {
  getProvider: createConsentProvider,
  syncContext: (context) => {
    identity = context;
    // Before opt-in this waits: the start applies the latest identity.
    if (!consented || !posthog.__loaded) return;
    applyIdentity(context);
  },
} satisfies FlagsClientStrategy;
