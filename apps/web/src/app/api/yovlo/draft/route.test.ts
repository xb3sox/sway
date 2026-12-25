import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import vercel from "../../../../../vercel.json";

const DRAFT = "src/app/api/yovlo/draft/route.ts";

describe("functions Vercel may end when the client goes away", () => {
  // Webhooks, sign-in, deletion and the waitlist must finish what they began.
  it("are the draft route only", () => {
    expect(vercel.functions).toEqual({
      [DRAFT]: { supportsCancellation: true },
    });
    expect(existsSync(DRAFT)).toBe(true);
  });
});
