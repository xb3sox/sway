import {
  ErrorCode,
  StandardResolutionReasons,
  type Provider,
  type ResolutionDetails,
} from "@openfeature/web-sdk";
import * as z from "zod";

const TIMEOUT_MS = 15_000;

/** Lenient on purpose: a field added later never breaks installed builds. */
const remoteFlagsSchema = z
  .record(z.string(), z.unknown())
  .transform((raw) =>
    Object.fromEntries(
      Object.entries(raw).filter(
        (entry): entry is [string, boolean] => typeof entry[1] === "boolean",
      ),
    ),
  );

const unknownFlag = <T>(value: T): ResolutionDetails<T> => ({
  value,
  reason: StandardResolutionReasons.ERROR,
  errorCode: ErrorCode.FLAG_NOT_FOUND,
});

/**
 * Global boolean flags read from a public endpoint (no auth, no cookies, no
 * user data sent). Only the latest fetch counts: before one succeeds, or
 * after one fails, every flag errors, so callers keep their last value.
 */
export const createRemoteProvider = (url: string) => {
  let values: Record<string, boolean> | null = null;

  const provider = {
    metadata: { name: "remote" },
    runsOn: "client",
    resolveBooleanEvaluation: (flag: string, defaultValue: boolean) => {
      const value = values?.[flag];
      return value === undefined
        ? unknownFlag(defaultValue)
        : { value, reason: StandardResolutionReasons.STATIC };
    },
    resolveStringEvaluation: (_flag: string, defaultValue: string) =>
      unknownFlag(defaultValue),
    resolveNumberEvaluation: (_flag: string, defaultValue: number) =>
      unknownFlag(defaultValue),
    resolveObjectEvaluation: <T>(_flag: string, defaultValue: T) =>
      unknownFlag(defaultValue),
  } satisfies Provider;

  /** Fetches the flags; throws (leaving every flag unknown) on any failure. */
  const refresh = async () => {
    values = null;
    const response = await fetch(url, {
      credentials: "omit",
      // A request that hangs would hold up every later one.
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`flags: HTTP ${response.status}`);
    values = remoteFlagsSchema.parse(await response.json());
  };

  return { provider, refresh };
};
