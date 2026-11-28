import { OpenFeature, ProviderEvents } from "@openfeature/web-sdk";

import { strategy } from "./providers";

let ready: Promise<void> | null = null;

/**
 * Flags outside React (the background service worker): no user context, so
 * only global flags such as kill switches belong here. `null` when the flag
 * could not be evaluated (the caller keeps what it knew, never the default).
 */
export const getBooleanFlag = async (
  flag: string,
  defaultValue: boolean,
): Promise<boolean | null> => {
  ready ??= OpenFeature.setProviderAndWait(strategy.getProvider()).catch(
    (error: unknown) => {
      ready = null;
      throw error;
    },
  );
  await ready;
  const details = OpenFeature.getClient().getBooleanDetails(flag, defaultValue);
  return details.errorCode ? null : details.value;
};

/** Calls `listener` when the provider reports new flag values. */
export const onFlagsChange = (listener: () => void) =>
  OpenFeature.addHandler(ProviderEvents.ConfigurationChanged, listener);
