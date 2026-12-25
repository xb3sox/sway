import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { beforeEach, describe, expect, it } from "vitest";

import {
  endDeletedSession,
  findHeldDeleteLink,
  holdDeleteLink,
} from "../delete-link";

const ORIGIN = "http://localhost:3000";
const PASSWORD = "a-long-password";

/** The real Better Auth, with only the database and the mail replaced. */
const createApp = () => {
  const sent: string[] = [];
  const state = { isBlocked: false };
  const auth = betterAuth({
    baseURL: ORIGIN,
    secret: crypto.randomUUID(),
    database: memoryAdapter({
      user: [],
      session: [],
      account: [],
      verification: [],
    }),
    emailAndPassword: { enabled: true },
    session: { cookieCache: { enabled: true, maxAge: 300 } },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: () => {
          if (state.isBlocked) throw new APIError("BAD_REQUEST");
          return Promise.resolve();
        },
        sendDeleteAccountVerification: ({ url }) => {
          sent.push(url);
          return Promise.resolve();
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(holdDeleteLink),
      after: createAuthMiddleware((ctx) => {
        endDeletedSession(ctx);
        return Promise.resolve();
      }),
    },
  });
  return { auth, sent, state };
};

const setCookies = (response: Response) =>
  response.headers.getSetCookie().map((cookie) => cookie.split(";")[0] ?? "");

describe("delete links", () => {
  let app: ReturnType<typeof createApp>;

  const post = (path: string, body: object, cookie = "") =>
    app.auth.handler(
      new Request(`${ORIGIN}/api/auth/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN, cookie },
        body: JSON.stringify(body),
      }),
    );

  const open = (url: string, cookie = "") =>
    app.auth.handler(
      new Request(url, { headers: { accept: "text/html", cookie } }),
    );

  const signUp = async (email: string) => {
    const response = await post("sign-up/email", {
      email,
      password: PASSWORD,
      name: "Test",
    });
    return setCookies(response).join("; ");
  };

  const emails = async () => {
    const { internalAdapter } = await app.auth.$context;
    return (await internalAdapter.listUsers()).map(({ email }) => email);
  };

  const askToDelete = async (cookie: string) => {
    await post("delete-user", { callbackURL: "/auth/deleted" }, cookie);
    return app.sent.at(-1) ?? "";
  };

  const held = async (response: Response) =>
    findHeldDeleteLink(
      await app.auth.$context,
      new Headers({ cookie: setCookies(response).join("; ") }),
    );

  beforeEach(() => {
    app = createApp();
  });

  it("deletes at once when the owner opens it", async () => {
    const owner = await signUp("owner@example.com");
    const response = await open(await askToDelete(owner), owner);
    expect(response.headers.get("location")).toBe("/auth/deleted");
    expect(await emails()).toEqual([]);
  });

  it("waits for the owner to sign in, and keeps the token to itself", async () => {
    const link = await askToDelete(await signUp("owner@example.com"));
    const token = new URL(link).searchParams.get("token");

    const response = await open(link);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/auth/delete-account");
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect(response.headers.get("set-cookie")).toMatch(/SameSite=Lax/i);
    expect(await emails()).toEqual(["owner@example.com"]);
    expect(await held(response)).toMatchObject({ token });
  });

  it("leaves someone else's account alone, and still works after", async () => {
    const owner = await signUp("owner@example.com");
    const stranger = await signUp("stranger@example.com");
    const link = await askToDelete(owner);

    const response = await open(link, stranger);
    expect(response.headers.get("location")).toBe("/auth/delete-account");
    expect(await emails()).toHaveLength(2);

    await open(link, owner);
    expect(await emails()).toEqual(["stranger@example.com"]);
  });

  it("never deletes the signed-in account with someone else's token", async () => {
    const owner = await signUp("owner@example.com");
    const stranger = await signUp("stranger@example.com");
    const token = new URL(await askToDelete(owner)).searchParams.get("token");

    const response = await post("delete-user", { token }, stranger);
    expect(response.status).toBe(404);
    expect(setCookies(response)).not.toContain("better-auth.session_token=");
    expect(await emails()).toHaveLength(2);
  });

  it("signs the browser out when a deletion is confirmed by token", async () => {
    const owner = await signUp("owner@example.com");
    const token = new URL(await askToDelete(owner)).searchParams.get("token");

    const response = await post("delete-user", { token }, owner);
    expect(response.status).toBe(200);
    expect(await emails()).toEqual([]);
    expect(setCookies(response)).toEqual(
      expect.arrayContaining([
        "better-auth.session_token=",
        "better-auth.session_data=",
        "better-auth.delete_account=",
      ]),
    );
  });

  it.each(["link", "token"])(
    "works later when the account must stay for now (%s)",
    async (how) => {
      const owner = await signUp("owner@example.com");
      const link = await askToDelete(owner);
      const token = new URL(link).searchParams.get("token");
      const confirm = () =>
        how === "link"
          ? open(link, owner)
          : post("delete-user", { token }, owner);

      app.state.isBlocked = true;
      expect((await confirm()).status).toBe(400);
      expect(await emails()).toHaveLength(1);

      app.state.isBlocked = false;
      expect((await confirm()).status).toBeLessThan(400);
      expect(await emails()).toEqual([]);
    },
  );

  it("explains a used or unknown link", async () => {
    const response = await open(
      `${ORIGIN}/api/auth/delete-user/callback?token=old`,
    );
    expect(response.headers.get("location")).toBe(
      "/auth/error?link=delete-account&reason=spent",
    );
    expect(await held(response)).toBeNull();
  });

  it("forgets a held link once it has been used", async () => {
    const owner = await signUp("owner@example.com");
    const link = await askToDelete(owner);
    const visit = await open(link);
    await open(link, owner);
    expect(await held(visit)).toBeNull();
  });
});
