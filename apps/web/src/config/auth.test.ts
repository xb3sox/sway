import { expect, it, vi } from "vitest";

it("never offers sign-in by emailed code, whatever the switch says", async () => {
  vi.stubEnv("NEXT_PUBLIC_AUTH_EMAIL_OTP", "true");
  vi.stubEnv("NEXT_PUBLIC_AUTH_MAGIC_LINK", "true");
  const { authConfig } = await import("./auth");

  expect(authConfig.providers).toEqual({
    password: true,
    magicLink: true,
    emailOtp: false,
    passkey: true,
    anonymous: false,
    oAuth: ["apple", "google"],
  });
});
