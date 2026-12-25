import { storage as browserStorage } from "wxt/utils/storage";

/**
 * Account id → when it was marked. Nothing else is kept. Outside `KEYS` on
 * purpose: Delete all data must not forget a cloud copy that still exists,
 * and neither the export nor `toSnapshot` includes them.
 */
export type CloudMarks = Record<string, number>;

export const CLOUD_MARKS = {
  /** Accounts whose cloud copy still has to be deleted. */
  pending: "cloudDeletePending",
  /** Accounts that may have a cloud copy (an upload was sent, no delete since). */
  copies: "cloudCopies",
  /** Uploads sent but never answered: they may still land on the server. */
  unanswered: "cloudUploads",
  /** Accounts whose notice the user dismissed. Hides it, forgets nothing. */
  dismissed: "cloudDismissed",
} as const;

/** Stands in `copies` for an account that synced before ids were kept. */
export const UNKNOWN_ACCOUNT = "unknown";

type MarkKey = (typeof CLOUD_MARKS)[keyof typeof CLOUD_MARKS];

/** Stored value → marks. Older versions kept one account id as a string. */
export const toMarks = (raw: string | CloudMarks | null): CloudMarks =>
  typeof raw === "string" ? { [raw]: 0 } : (raw ?? {});

export const readMarks = async (key: MarkKey) =>
  toMarks(await browserStorage.getItem<string | CloudMarks>(`local:${key}`));

/** One change at a time across every open panel, so none is lost. */
const change = (key: MarkKey, next: (marks: CloudMarks) => CloudMarks) =>
  navigator.locks.request(`yovlo:${key}`, async () =>
    browserStorage.setItem(`local:${key}`, next(await readMarks(key))),
  );

export const addMark = (key: MarkKey, userId: string) =>
  change(key, (marks) => ({ ...marks, [userId]: Date.now() }));

/** Removes the account's mark; with `at`, only that exact one. */
export const dropMark = (key: MarkKey, userId: string, at?: number) =>
  change(key, (marks) =>
    at !== undefined && marks[userId] !== at
      ? marks
      : Object.fromEntries(
          Object.entries(marks).filter(([id]) => id !== userId),
        ),
  );
