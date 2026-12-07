export interface PlanInput {
  /** The signed-in account, or null. */
  userId: string | null;
  /** The plan check's answer, when it has one. */
  fetched?: boolean;
  /** The session or plan check failed (e.g. offline) with no answer. */
  failed: boolean;
  /** The last known answer, mirrored in storage... */
  stored: boolean;
  /** ...and the account it belongs to. */
  storedFor: string | null;
}

export interface PlanState {
  cloudAi: boolean;
  /** What to write to storage; null = keep what's there. */
  mirror: boolean | null;
}

/**
 * Whether the plan includes YOVLO Cloud. A failed check keeps the account's
 * last known plan and never writes Free, so going offline doesn't downgrade
 * Premium; another account's plan is never carried over.
 */
export const planState = ({
  userId,
  fetched,
  failed,
  stored,
  storedFor,
}: PlanInput): PlanState => {
  if (failed && fetched === undefined) {
    if (userId === null) return { cloudAi: false, mirror: null };
    if (storedFor === userId) return { cloudAi: stored, mirror: null };
    return { cloudAi: false, mirror: false };
  }
  const cloudAi = userId !== null && fetched === true;
  return { cloudAi, mirror: cloudAi };
};
