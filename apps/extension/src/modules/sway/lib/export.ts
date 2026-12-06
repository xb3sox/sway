/** Settings → Export: every YOVLO key on this device, as one JSON file. */

import { storage as browserStorage } from "wxt/utils/storage";

import { CONSENT_KEY, KEYS } from "./storage";

/** App-wide keys written outside KEYS (`~/lib/i18n`, `~/lib/storage`). */
export const APP_KEYS = ["uiLocale", "theme"] as const;

/** Every chrome.storage key YOVLO writes. AI keys live in `secrets.ts`, never here. */
export const EXPORT_KEYS: string[] = [
  ...Object.values(KEYS),
  CONSENT_KEY,
  ...APP_KEYS,
];

export interface DataExport {
  app: string;
  exportedAt: number;
  data: Record<string, unknown>;
}

/** Raw stored values → the export, with any leftover AI key removed. */
export const toExport = (
  raw: Record<string, unknown>,
  exportedAt: number,
): DataExport => ({
  app: "YOVLO",
  exportedAt,
  data: Object.fromEntries(
    EXPORT_KEYS.map((key) => {
      const value = raw[key] ?? null;
      return [key, key === KEYS.settings ? withoutSecrets(value) : value];
    }),
  ),
});

export const readExport = async (): Promise<DataExport> => {
  const values = await Promise.all(
    EXPORT_KEYS.map((key) =>
      browserStorage.getItem<unknown>(`local:${key}` as const),
    ),
  );
  return toExport(
    Object.fromEntries(EXPORT_KEYS.map((key, i) => [key, values[i]])),
    Date.now(),
  );
};

/** Saves the export as a JSON file (panel only: needs a document). */
export const downloadExport = async () => {
  const data = await readExport();
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `yovlo-data-${new Date(data.exportedAt).toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoked later: an immediate revoke can cancel the download.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Drops the legacy `openaiKey` and each provider's `key` (keeps `keySet`). */
const withoutSecrets = (settings: unknown): unknown => {
  if (!isRecord(settings)) return settings;
  const { openaiKey: _legacy, providers, ...rest } = settings;
  if (!isRecord(providers)) return rest;
  return {
    ...rest,
    providers: Object.fromEntries(
      Object.entries(providers).map(([id, config]) => {
        if (!isRecord(config)) return [id, config];
        const { key: _key, ...kept } = config;
        return [id, kept];
      }),
    ),
  };
};
