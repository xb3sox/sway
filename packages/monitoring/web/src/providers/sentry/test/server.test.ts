import { createServer } from "node:http";
import { gunzipSync } from "node:zlib";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { HttpException } from "@workspace/shared/utils";

import { areaOfRoute } from "../../../failure";

import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

interface Reported {
  tags: { area: string; route?: string; limit?: string };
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

// The first load of the SDK takes seconds.
beforeAll(() => import("@sentry/nextjs"), 60_000);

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

  it("holds back repeats, but not a different failure", async () => {
    const { reportFailure } = await load(dsn());
    const fail = (extra: object, route = "/a") =>
      reportFailure(Object.assign(new Error("x"), extra), {
        area: "drafts",
        route,
      });

    for (let i = 0; i < 20; i++) fail({ status: 429 });
    fail({ status: 401 });
    fail({ status: 500 });
    fail({ code: "42P01" });
    fail({ status: 429 }, "/b");
    // Unknown text never makes a new kind of failure.
    for (let i = 0; i < 20; i++) fail({ code: `made-up-${i}` });

    await vi.waitFor(() => expect(bodies).toHaveLength(6), 10_000);
    await settle();
    expect(bodies).toHaveLength(6);
  });

  it("sends the same failure again after ten minutes", async () => {
    const { reportFailure } = await load(dsn());
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);

    reportFailure(new Error("x"), { area: "email" });
    now.mockReturnValue(1_000_000 + 10 * 60_000);
    reportFailure(new Error("x"), { area: "email" });

    await vi.waitFor(() => expect(bodies).toHaveLength(2), 10_000);
  });

  it("tries again after a report that did not arrive", async () => {
    answer = "error";
    const { reportFailure } = await load(dsn());

    reportFailure(new Error("x"), { area: "email" });
    await vi.waitFor(() => expect(bodies).toHaveLength(1), 10_000);
    await settle();
    answer = "ok";
    reportFailure(new Error("x"), { area: "email" });

    await vi.waitFor(() => expect(bodies).toHaveLength(2), 10_000);
  });

  it("counts reports without an answer towards the limit", async () => {
    answer = "hang";
    const { reportFailure } = await load(dsn());

    for (let i = 0; i < 40; i++) {
      reportFailure(new Error("x"), { area: "server", route: `/${i}` });
    }
    await vi.waitFor(() => expect(bodies.length).toBeGreaterThan(5), 10_000);
    await new Promise((resolve) => setTimeout(resolve, 2_500));
    const sent = bodies.length;
    reportFailure(new Error("x"), { area: "server", route: "/late" });
    await settle();

    expect(sent).toBeLessThan(40);
    expect(bodies).toHaveLength(sent);
  }, 20_000);

  it("stops at an hourly limit and says so in the last event", async () => {
    const { reportFailure } = await load(dsn());

    for (let i = 0; i < 40; i++) {
      reportFailure(new Error("x"), { area: "server", route: `/${i}` });
    }

    await vi.waitFor(() => expect(bodies.length).toBeGreaterThan(5), 10_000);
    await settle();
    const marked = events().filter(({ tags }) => tags.limit === "reached");
    expect(bodies.length).toBeLessThan(40);
    expect(marked).toHaveLength(1);
    expect(marked[0]?.tags.route).toBe(`/${bodies.length - 1}`);
  });

  it("says a Cloud draft failed on the AI provider's refusal", async () => {
    const { captureException } = await load(dsn());
    const cause = Object.assign(new Error("Incorrect API key"), {
      name: "AI_APICallError",
      statusCode: 401,
    });

    captureException(
      new HttpException(503, { code: "extension:ai.err.cloud", cause }),
      { route: "/api/yovlo/draft" },
    );

    await vi.waitFor(() => expect(bodies).toHaveLength(1), 10_000);
    expect(events()[0]?.tags).toStrictEqual({
      area: "drafts",
      route: "/api/yovlo/draft",
    });
    expect(bodies[0]).toContain(
      "A Cloud draft failed (code other, status 5xx)",
    );
    expect(bodies[0]).toContain("The AI provider refused our key (status 401)");
    expect(bodies[0]).not.toContain("Incorrect API key");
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
