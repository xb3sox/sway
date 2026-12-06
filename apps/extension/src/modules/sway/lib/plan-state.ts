export interface PlanInput {
  signedIn: boolean;
  /** The plan check's answer, when it has one. */
  fetched?: boolean;
  /** The session or plan check failed (e.g. offline) with no answer. */
  failed: boolean;
  /** The last known answer, mirrored in storage. */
  stored: boolean;
}

export interface PlanState {
  cloudAi: boolean;
  /** What to write to storage; null = keep what's there. */
  mirror: boolean | null;
}

/**
 * Whether the plan includes YOVLO Cloud. A failed check keeps the last known
 * plan and never writes Free, so going offline doesn't downgrade Premium.
 */
export const planState = ({
  signedIn,
  fetched,
  failed,
  stored,
}: PlanInput): PlanState => {
  if (failed && fetched === undefined) return { cloudAi: stored, mirror: null };
  const cloudAi = signedIn && fetched === true;
  return { cloudAi, mirror: cloudAi };
};
