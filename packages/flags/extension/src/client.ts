import { OpenFeature } from "@openfeature/web-sdk";

import { createRemoteProvider } from "./providers/remote";

/**
 * Flags outside React (the background service worker), read from `url` (a
 * public endpoint): no user context, so only global flags such as kill
 * switches belong here. Call `refresh` before reading; a flag is `null` when
 * the latest refresh failed (the caller keeps what it knew, never the default).
 */
export const createFlagsClient = (url: string) => {
  const { provider, refresh } = createRemoteProvider(url);
  let ready: Promise<void> | null = null;

  const getBooleanFlag = async (
    flag: string,
    defaultValue: boolean,
  ): Promise<boolean | null> => {
    ready ??= OpenFeature.setProviderAndWait(provider).catch(
      (error: unknown) => {
        ready = null;
        throw error;
      },
    );
    await ready;
    const details = OpenFeature.getClient().getBooleanDetails(
      flag,
      defaultValue,
    );
    return details.errorCode ? null : details.value;
  };

  return { refresh, getBooleanFlag };
};

export type FlagsClient = ReturnType<typeof createFlagsClient>;
