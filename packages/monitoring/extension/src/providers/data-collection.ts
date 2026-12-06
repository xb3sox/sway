const TECHNICAL_AND_INTERACTION_DATA = "technicalAndInteraction";

/** chrome.storage.local key: true once the user opted in to usage stats. */
const TELEMETRY_CONSENT_KEY = "telemetryConsent";

interface PermissionsWithDataCollection extends chrome.permissions.Permissions {
  data_collection?: string[];
}

/** Same opt-in as usage stats (analytics-extension's data-collection). */
export const hasTechnicalAndInteractionConsent = async () => {
  const permissions =
    (await chrome.permissions.getAll()) as PermissionsWithDataCollection;

  // Chrome/Edge have no install-time data consent: the extension's own
  // opt-in toggle decides (off until the user turns it on).
  if (!("data_collection" in permissions)) {
    const stored = await chrome.storage.local.get([TELEMETRY_CONSENT_KEY]);
    return stored[TELEMETRY_CONSENT_KEY] === true;
  }

  return (
    permissions.data_collection?.includes(TECHNICAL_AND_INTERACTION_DATA) ??
    false
  );
};

/**
 * Calls `listener` whenever consent may have changed: the usage-stats switch,
 * or (Firefox) the data-collection permission.
 */
export const onConsentChange = (listener: () => void) => {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && TELEMETRY_CONSENT_KEY in changes) listener();
  });
  chrome.permissions.onAdded.addListener(listener);
  chrome.permissions.onRemoved.addListener(listener);
};
