import { describe, expect, it } from "vitest";

import {
  getUserSessionsInputSchema,
  getUserSessionsResponseSchema,
} from "./admin";

describe("getUserSessionsInputSchema", () => {
  it("defaults to the first page of 10", () => {
    expect(getUserSessionsInputSchema.parse({})).toEqual({
      page: 1,
      perPage: 10,
    });
  });

  it("accepts rows-per-page from the table as strings", () => {
    expect(
      getUserSessionsInputSchema.parse({ page: "3", perPage: "50" }),
    ).toMatchObject({ page: 3, perPage: 50 });
  });

  it("rejects page sizes above 100 and non-positive pages", () => {
    expect(
      getUserSessionsInputSchema.safeParse({ perPage: "101" }).success,
    ).toBe(false);
    expect(getUserSessionsInputSchema.safeParse({ page: "0" }).success).toBe(
      false,
    );
  });
});

describe("getUserSessionsResponseSchema", () => {
  it("coerces dates and allows missing ip / user agent", () => {
    const parsed = getUserSessionsResponseSchema.parse({
      data: [
        {
          id: "s1",
          token: "t",
          ipAddress: null,
          userAgent: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          expiresAt: "2026-02-01T00:00:00.000Z",
        },
      ],
      total: 1,
    });
    expect(parsed.data[0]?.createdAt).toBeInstanceOf(Date);
  });
});
