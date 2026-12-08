import { api } from "~/lib/api/client";

export const WaitlistResult = {
  JOINED: "joined",
  RATE_LIMITED: "rateLimited",
  ERROR: "error",
} as const;

export type WaitlistResult =
  (typeof WaitlistResult)[keyof typeof WaitlistResult];

const TOO_MANY_REQUESTS = 429;

/** Sends the email to the waitlist; network failures are an error result. */
export const joinWaitlist = async (email: string): Promise<WaitlistResult> => {
  try {
    const response = await api.waitlist.$post({ json: { email } });
    if (response.ok) return WaitlistResult.JOINED;
    return response.status === TOO_MANY_REQUESTS
      ? WaitlistResult.RATE_LIMITED
      : WaitlistResult.ERROR;
  } catch {
    return WaitlistResult.ERROR;
  }
};
