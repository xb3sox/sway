import { storage } from "~/modules/yovlo/lib/storage";

import type { Settings } from "~/modules/yovlo/lib/storage";

/**
 * Version of what the data disclosure says. Bump it whenever what YOVLO reads,
 * or who gets it, changes: every user then sees the disclosure again.
 */
export const DISCLOSURE_VERSION = 1;

/** True until the user accepted the current disclosure (Chrome prominent-disclosure rule). */
export const needsDisclosure = (
  settings: Pick<Settings, "disclosureAccepted">,
  version: number = DISCLOSURE_VERSION,
) => settings.disclosureAccepted < version;

/** Stores the explicit Accept with the disclosure version it was given for. */
export const acceptDisclosure = () =>
  storage.setSettings({ disclosureAccepted: DISCLOSURE_VERSION });

/** The content script reads chats, names and profiles only after the Accept. */
export const mayReadPage = async () =>
  !needsDisclosure(await storage.getSettings());
