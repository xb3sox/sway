import { OpenFeature, ProviderEvents } from "@openfeature/web-sdk";

import { strategy } from "./providers";

let ready: Promise<void> | null = null;

/**
 * Flags outside React (the background service worker): no user context, so
 * only global flags such as kill switches belong here.
 */
export const getBooleanFlag = async (flag: string, defaultValue: boolean) => {
  ready ??= OpenFeature.setProviderAndWait(strategy.getProvider()).catch(
    (error: unknown) => {
      ready = null;
      throw error;
    },
  );
  await ready;
  return OpenFeature.getClient().getBooleanValue(flag, defaultValue);
};

/** Calls `listener` when the provider reports new flag values. */
export const onFlagsChange = (listener: () => void) =>
  OpenFeature.addHandler(ProviderEvents.ConfigurationChanged, listener);
