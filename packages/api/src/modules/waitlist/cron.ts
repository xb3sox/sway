import { createHash, timingSafeEqual } from "node:crypto";

/** Equal-length digests, so the comparison leaks nothing about the secret. */
const digest = (value: string) => createHash("sha256").update(value).digest();

/** Whether the header is the scheduler's; no secret set refuses everyone. */
export const isCronRequest = (
  authorization: string | undefined,
  secret: string | undefined,
) =>
  !!secret &&
  timingSafeEqual(digest(authorization ?? ""), digest(`Bearer ${secret}`));
