import * as Sentry from "@sentry/browser";

import { env } from "./env";

import type { MonitoringProviderStrategy } from "@workspace/monitoring";

/** Same opt-in as usage stats (chrome.storage.local, set by the extension). */
const allowed = async () => {
  try {
    const stored = await chrome.storage.local.get(["telemetryConsent"]);
    return stored.telemetryConsent === true;
  } catch {
    return false;
  }
};

/** Keeps the error, drops who and where: user id only, no URLs' queries. */
const scrub = (event: Sentry.ErrorEvent): Sentry.ErrorEvent => ({
  ...event,
  user: event.user?.id ? { id: event.user.id } : undefined,
  request: event.request?.url
    ? { url: event.request.url.split(/[?#]/)[0] }
    : undefined,
  breadcrumbs: event.breadcrumbs?.filter((b) => b.category !== "console"),
});

export const strategy = {
  captureException: (exception) => {
    Sentry.captureException(exception);
  },
  identify: (user: Sentry.User | null) => {
    Sentry.setUser(user?.id ? { id: user.id } : null);
  },
  initialize: () => {
    const environment = env.VITE_SENTRY_ENVIRONMENT;

    Sentry.init({
      dsn: env.VITE_SENTRY_DSN,
      environment,
      // Replay may only be enabled for the client-side
      integrations: [
        // add your desired integrations here
        // https://docs.sentry.io/platforms/javascript/configuration/integrations/
      ],

      // Set tracesSampleRate to 1.0 to capture 100%
      // of transactions for performance monitoring.
      // We recommend adjusting this value in production
      tracesSampleRate: 1.0,

      // Capture Replay for 10% of all sessions,
      // plus for 100% of sessions with an error
      replaysSessionSampleRate: 0.1,
      replaysOnErrorSampleRate: 1.0,

      // No IP, cookies or request bodies; only the user id, only after opt-in.
      sendDefaultPii: false,
      beforeSend: async (event) => ((await allowed()) ? scrub(event) : null),

      // Note: if you want to override the automatic release value, do not set a
      // `release` value here - use the environment variable `SENTRY_RELEASE`, so
      // that it will also get attached to your source maps,
    });
  },
} satisfies MonitoringProviderStrategy;
