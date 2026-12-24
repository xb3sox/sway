import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import { describe, expect, it, vi } from "vitest";

import { isNotBilled } from "../errors";

/** The real SDK on a fake network: an update that changes its errors shows here. */
const failWith = async (answer: typeof fetch, abortSignal?: AbortSignal) => {
  const fetchFake = vi.fn<typeof fetch>(answer);
  const openai = createOpenAI({ apiKey: "test", fetch: fetchFake });
  const error: unknown = await generateText({
    model: openai.responses("test"),
    prompt: "p",
    maxRetries: 0,
    abortSignal,
  }).then(
    () => null,
    (cause: unknown) => cause,
  );
  expect(error).not.toBeNull();
  expect(fetchFake).toHaveBeenCalledOnce();
  return error;
};

const noConnection = (code: string) => () =>
  Promise.reject(
    new TypeError("fetch failed", {
      cause: Object.assign(new Error(code), { code }),
    }),
  );
const answers = (body: string, status: number) => () =>
  Promise.resolve(
    new Response(body, {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
const failed = JSON.stringify({ error: { message: "no", type: "t" } });

describe("a failed AI call", () => {
  it.each([
    ["refused with 400", answers(failed, 400)],
    ["refused with 401", answers(failed, 401)],
    ["over our limit", answers(failed, 429)],
    ["an outage", answers(failed, 500)],
    ["an outage without JSON", answers("<html>", 503)],
    ["nobody there", noConnection("ECONNREFUSED")],
    ["no such host", noConnection("ENOTFOUND")],
    ["no connection in time", noConnection("UND_ERR_CONNECT_TIMEOUT")],
  ])("is not billed: %s", async (_, answer) => {
    expect(isNotBilled(await failWith(answer))).toBe(true);
  });

  it.each([
    ["the line broke after we asked", noConnection("ECONNRESET")],
    ["the socket closed after we asked", noConnection("UND_ERR_SOCKET")],
    ["no answer in time", noConnection("UND_ERR_HEADERS_TIMEOUT")],
    ["half an answer", answers('{"id":"r","outp', 200)],
    [
      "an answer that broke off",
      () =>
        Promise.resolve(
          new Response(
            new ReadableStream({
              start: (stream) =>
                stream.error(
                  Object.assign(new Error("reset"), { code: "ECONNRESET" }),
                ),
            }),
          ),
        ),
    ],
    [
      "an error inside an answer",
      answers(
        JSON.stringify({ id: "r", error: { message: "no", code: "x" } }),
        200,
      ),
    ],
    ["an answer without output", answers(JSON.stringify({ id: "r" }), 200)],
  ])("may be billed: %s", async (_, answer) => {
    expect(isNotBilled(await failWith(answer))).toBe(false);
  });

  it("may be billed: we stopped waiting", async () => {
    const error = await failWith(
      (_, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason as Error),
          );
        }),
      AbortSignal.timeout(20),
    );
    expect(isNotBilled(error)).toBe(false);
  });

  it("may be billed: anything we don't know", () => {
    expect(isNotBilled(new Error("down"))).toBe(false);
    expect(isNotBilled(undefined)).toBe(false);
  });
});
