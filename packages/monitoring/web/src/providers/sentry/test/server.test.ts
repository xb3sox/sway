import { createServer } from "node:http";
import { gunzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { areaOfRoute } from "../../../failure";

import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

interface Reported {
  tags: { area: string; route?: string };
}

const STATE = Symbol.for("yovlo.monitoring");

let server: Server;
let bodies: string[];
let connections: number;
let answer: "ok" | "error" | "hang";

const events = () =>
  bodies.map((body) => {
    const [, header, payload] = body.split("\n");
    expect(JSON.parse(header ?? "")).toMatchObject({ type: "event" });
    return JSON.parse(payload ?? "") as Reported;
  });

const load = async (dsn?: string) => {
  vi.resetModules();
  Reflect.deleteProperty(globalThis, STATE);
  vi.stubEnv("SENTRY_DSN", dsn);
  return import("../../../server");
};

const dsn = () =>
  `http://public@127.0.0.1:${(server.address() as AddressInfo).port}/1`;

beforeEach(async () => {
  bodies = [];
  connections = 0;
  answer = "ok";
  vi.spyOn(console, "error").mockReturnValue();
  vi.spyOn(console, "warn").mockReturnValue();
  server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const raw = Buffer.concat(chunks);
      bodies.push(
        (request.headers["content-encoding"] === "gzip"
          ? gunzipSync(raw)
          : raw
        ).toString(),
      );
      if (answer === "hang") return;
      response.writeHead(answer === "ok" ? 200 : 500).end("{}");
    });
  });
  server.on("connection", () => {
    connections += 1;
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
});

afterEach(() => {
  server.closeAllConnections();
  server.close();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 300));

describe("server monitoring", () => {
  it.each([undefined, ""])("sends nothing without a key (%o)", async (key) => {
    const { captureException, onRequestError, reportFailure } = await load(key);

    captureException(new Error("a"));
    reportFailure(new Error("b"), { area: "email" });
    onRequestError(
      new Error("c"),
      { path: "/", method: "GET", headers: {} },
      { routerKind: "App Router", routePath: "/", routeType: "render" },
    );
    await settle();

    expect(connections).toBe(0);
    expect(console.error).toHaveBeenCalledTimes(2);
  });

  it("sends one event per area", async () => {
    const { reportFailure } = await load(dsn());
    const areas = ["server", "sign-in", "email", "drafts", "payments"] as const;

    for (const area of areas) {
      reportFailure(new Error("Anna <anna@example.com>"), { area });
    }

    await vi.waitFor(() => expect(bodies).toHaveLength(5), 10_000);
    await settle();
    expect(
      events()
        .map(({ tags }) => tags.area)
        .toSorted(),
    ).toStrictEqual([...areas].toSorted());
    expect(bodies.join("")).not.toContain("example.com");
  });

  it("reports an error once, also when it comes back wrapped", async () => {
    const { captureException, reportFailure } = await load(dsn());
    const error = new Error("no mail");

    reportFailure(error, { area: "email" });
    captureException(error, { area: "sign-in" });
    captureException(new Error("wrapped", { cause: error }), {
      area: "sign-in",
    });

    await vi.waitFor(() => expect(bodies).toHaveLength(1), 10_000);
    await settle();
    expect(events().map(({ tags }) => tags.area)).toStrictEqual(["email"]);
  });

  it("holds back repeats of the same failure for a minute", async () => {
    const { reportFailure } = await load(dsn());

    for (let i = 0; i < 20; i++) {
      reportFailure(new Error(`down ${i}`), { area: "server", route: "/a" });
    }
    reportFailure(new Error("down"), { area: "server", route: "/b" });

    await vi.waitFor(() => expect(bodies).toHaveLength(2), 10_000);
    await settle();
    expect(bodies).toHaveLength(2);
  });

  it("sends the route pattern, never the path or headers", async () => {
    const { onRequestError } = await load(dsn());

    onRequestError(
      new Error("boom"),
      {
        path: "/en/auth/login?email=anna@example.com",
        method: "GET",
        headers: { cookie: "secret-cookie" },
      },
      {
        routerKind: "App Router",
        routePath: "/[locale]/auth/login",
        routeType: "render",
      },
    );

    await vi.waitFor(() => expect(bodies).toHaveLength(1), 10_000);
    expect(events()[0]?.tags).toStrictEqual({
      area: "sign-in",
      route: "/[locale]/auth/login",
    });
    expect(bodies[0]).not.toMatch(/anna|secret-cookie/);
  });

  it.each(["error", "hang"] as const)(
    "never throws or waits when Sentry answers with: %s",
    async (mode) => {
      answer = mode;
      const { captureException } = await load(dsn());
      const start = performance.now();

      expect(() => captureException(new Error("x"))).not.toThrow();
      expect(performance.now() - start).toBeLessThan(100);
      await vi.waitFor(() => expect(bodies).toHaveLength(1), 10_000);
    },
  );

  it("never throws on a broken key or a hostile error", async () => {
    const { captureException } = await load("not a key");
    const hostile = new Proxy(new Error("x"), {
      get: () => {
        throw new Error("no");
      },
    });

    expect(() => captureException(new Error("x"))).not.toThrow();
    expect(() => captureException(hostile)).not.toThrow();
    await settle();
  });
});

describe("areaOfRoute", () => {
  it.each([
    ["/api/auth/*", "sign-in"],
    ["/[locale]/auth/login", "sign-in"],
    ["/api/yovlo/draft", "drafts"],
    ["/api/yovlo/cloud", "drafts"],
    ["/api/yovlo/sync", "server"],
    ["/api/billing/webhook/stripe", "payments"],
    ["/api/authors", "server"],
    [undefined, "server"],
  ])("maps %s to %s", (route, area) => {
    expect(areaOfRoute(route)).toBe(area);
  });
});
