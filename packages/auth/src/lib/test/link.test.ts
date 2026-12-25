import { describe, expect, it } from "vitest";

import {
  getLinkProblemPath,
  getLinkReason,
  getReturnPath,
  LinkKind,
  LinkReason,
  parseLinkProblem,
} from "../link";
import { answerLink } from "../link-answer";

const ORIGIN = "https://www.yovlo.co";

const jwt = (payload: object) =>
  `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;
const CONFIRM = `/verify-email?token=${jwt({ email: "sam@example.com" })}&callbackURL=%2Fdashboard`;
const CHANGE = `/verify-email?token=${jwt({ email: "sam@example.com", updateTo: "new@example.com" })}&callbackURL=%2Fdashboard`;
const MAGIC =
  "/magic-link/verify?token=secret&callbackURL=%2Fdashboard&errorCallbackURL=%2Fauth%2Ferror";
const RESET = "/reset-password/secret?callbackURL=%2Fauth%2Fpassword%2Fupdate";
const DELETE = "/delete-user/callback?token=secret&callbackURL=%2F";

const click = (path: string, init?: RequestInit) =>
  new Request(`${ORIGIN}/api/auth${path}`, {
    headers: { accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
    ...init,
  });
const redirect = (location: string, headers?: Record<string, string>) =>
  new Response(null, { status: 302, headers: { ...headers, location } });
const refuse = (status: number, code?: string) =>
  Response.json({ code }, { status });

const answer = async (path: string, response: Response) => {
  const { headers } = await answerLink(click(path), response);
  return new URL(headers.get("location") ?? "", ORIGIN);
};

describe("answerLink", () => {
  it.each([
    [
      "an expired confirm link",
      CONFIRM,
      redirect("/dashboard?error=TOKEN_EXPIRED"),
      LinkKind.CONFIRM_EMAIL,
      LinkReason.EXPIRED,
    ],
    [
      "a cut-off confirm link",
      CONFIRM,
      redirect("/dashboard?error=INVALID_TOKEN"),
      LinkKind.CONFIRM_EMAIL,
      LinkReason.BROKEN,
    ],
    [
      "a confirm link that was already used",
      CONFIRM,
      redirect("/dashboard"),
      LinkKind.CONFIRM_EMAIL,
      LinkReason.DONE,
    ],
    [
      "a used link to change an email",
      CHANGE,
      redirect("/dashboard?error=INVALID_TOKEN"),
      LinkKind.CHANGE_EMAIL,
      LinkReason.SPENT,
    ],
    [
      "a used sign-in link",
      MAGIC,
      redirect(`${ORIGIN}/auth/error?error=INVALID_TOKEN`),
      LinkKind.MAGIC_LINK,
      LinkReason.SPENT,
    ],
    [
      "a sign-in link opened too often",
      MAGIC,
      refuse(429),
      LinkKind.MAGIC_LINK,
      LinkReason.BUSY,
    ],
    [
      "a used reset link",
      RESET,
      redirect(`${ORIGIN}/auth/password/update?error=INVALID_TOKEN`),
      LinkKind.RESET_PASSWORD,
      LinkReason.SPENT,
    ],
    [
      "a used delete link",
      DELETE,
      refuse(404, "INVALID_TOKEN"),
      LinkKind.DELETE_ACCOUNT,
      LinkReason.SPENT,
    ],
    [
      "a delete link of an account that can't be deleted",
      DELETE,
      refuse(400, "ACCOUNT_DELETION_BLOCKED"),
      LinkKind.DELETE_ACCOUNT,
      LinkReason.BLOCKED,
    ],
    [
      "our own failure",
      DELETE,
      new Response(null, { status: 500 }),
      LinkKind.DELETE_ACCOUNT,
      LinkReason.FAILED,
    ],
  ])("explains %s", async (_name, path, response, kind, reason) => {
    const url = await answer(path, response);

    expect(url.pathname).toBe("/auth/error");
    expect(
      parseLinkProblem(Object.fromEntries(url.searchParams)),
    ).toMatchObject({ kind, reason });
  });

  it.each(["EMAIL_LIMIT_REACHED", "EMAIL_UNAVAILABLE", "TOO_MANY_REQUESTS"])(
    "leaves %s to the error page, which has words for it",
    async (code) => {
      const refused = redirect(`${ORIGIN}/auth/error?error=${code}`);
      expect(await answerLink(click(CHANGE), refused)).toBe(refused);
    },
  );

  it("never carries the token or an email address along", async () => {
    const url = await answer(
      `/magic-link/verify?token=secret&callbackURL=${encodeURIComponent("/dashboard?tab=i1&email=sam@example.com")}`,
      redirect("/auth/error?error=INVALID_TOKEN"),
    );

    expect(url.href).not.toMatch(/secret|sam|@|%40/);
    expect(url.searchParams.get("redirectTo")).toBe("/dashboard?tab=i1");
  });

  it.each([
    [
      "a confirm link that worked",
      click(CONFIRM),
      redirect("/dashboard", {
        "set-cookie": "__Secure-yovlo.session_token=x; Path=/",
      }),
    ],
    [
      "the first step of an email change",
      click(CHANGE),
      redirect("/dashboard"),
    ],
    [
      "a reset link that worked",
      click(RESET),
      redirect("/auth/password/update?token=secret"),
    ],
    [
      "an app that reads the answer itself",
      click(DELETE, { headers: { accept: "application/json" } }),
      refuse(404, "INVALID_TOKEN"),
    ],
    [
      "a link that returns to the mobile app",
      click(CONFIRM),
      redirect("yovlo://dashboard?error=TOKEN_EXPIRED"),
    ],
    [
      "another sign-in route",
      click("/callback/google"),
      redirect("/api/auth/error?error=access_denied"),
    ],
    [
      "a form",
      click("/verify-email", { method: "POST" }),
      refuse(404, "NOT_FOUND"),
    ],
  ])("leaves alone %s", async (_name, request, response) => {
    await expect(answerLink(request, response)).resolves.toBe(response);
  });
});

describe("getLinkReason", () => {
  it("falls back to a plain failure for a code we don't know", () => {
    expect(
      getLinkReason({ kind: LinkKind.MAGIC_LINK, code: "constructor" }),
    ).toBe(LinkReason.FAILED);
  });
});

describe("the address of the screen", () => {
  it("reads back what it wrote", () => {
    const problem = {
      kind: LinkKind.MAGIC_LINK,
      reason: LinkReason.SPENT,
      redirectTo: "/dashboard/settings",
    };
    const url = new URL(getLinkProblemPath(problem), ORIGIN);

    expect(parseLinkProblem(Object.fromEntries(url.searchParams))).toEqual(
      problem,
    );
  });

  it.each([
    {},
    { link: "magic-link" },
    { link: "magic-link", reason: "toString" },
    { link: "__proto__", reason: "spent" },
    { link: ["magic-link"], reason: "spent" },
  ])("ignores one written by hand: %o", (params) => {
    expect(parseLinkProblem(params)).toBeNull();
  });
});

describe("getReturnPath", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/dashboard?tab=1&email=a%40b.co", "/dashboard?tab=1"],
    ["https://evil.example/x", undefined],
    ["//evil.example", undefined],
    ["/\\evil.example", undefined],
    ["/.//evil.example", undefined],
    ["javascript:alert(1)", undefined],
    ["/api/auth/delete-user/callback?token=x", undefined],
    ["/x/../API/auth/delete-user/callback", undefined],
    ["", undefined],
    [undefined, undefined],
  ])("%s → %s", (path, expected) => {
    expect(getReturnPath(path)).toBe(expected);
  });
});
