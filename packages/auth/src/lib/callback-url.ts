import { APIError, BASE_ERROR_CODES } from "better-auth";

import { isMalformedPath } from "./return-path";

import type { HookContext } from "../hooks/types";

/** Every field that says where to go next, in a body or a query. */
const FIELDS = new Set([
  "callbackURL",
  "errorCallbackURL",
  "newUserCallbackURL",
  "redirectTo",
]);

/**
 * Some routes use these only once they know the account. Refuse a malformed
 * one before that, so everybody gets one answer. Where a well-formed one may
 * lead is up to the list in `return-path.ts`.
 */
export const refuseMalformedCallback = ({ body, query }: HookContext) => {
  const values = [body, query].flatMap((input: unknown) =>
    input && typeof input === "object"
      ? Object.entries(input)
          .filter(([key]) => FIELDS.has(key))
          .flatMap(([, value]: [string, unknown]) => value)
      : [],
  );
  if (
    values.some((value) => typeof value === "string" && isMalformedPath(value))
  ) {
    throw APIError.from("FORBIDDEN", BASE_ERROR_CODES.INVALID_CALLBACK_URL);
  }
};
