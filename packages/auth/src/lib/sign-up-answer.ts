import { APIError } from "better-auth/api";

import { UserRole } from "../types";
import { getUserName } from "./utils";

import type { betterAuth } from "better-auth/minimal";

type EmailAndPassword = NonNullable<
  Parameters<typeof betterAuth>[0]["emailAndPassword"]
>;

/** As Postgres would have kept it: it takes no NUL, and only whole characters. */
const asStored = (value: string) => {
  if (value.includes("\0")) {
    throw APIError.from("UNPROCESSABLE_ENTITY", {
      code: "FAILED_TO_CREATE_USER",
      message: "Failed to create user",
    });
  }
  return Buffer.from(value).toString();
};

/**
 * The answer to a sign-up with an email that is taken: what a new account
 * would have looked like. Better Auth adds the default of every other field.
 */
export const getTakenEmailAnswer: NonNullable<
  EmailAndPassword["customSyntheticUser"]
> = ({ coreFields, additionalFields, id }) => ({
  ...coreFields,
  name: asStored(getUserName(coreFields)),
  image: coreFields.image === null ? null : asStored(coreFields.image),
  // The admin plugin sets it on creation, so its schema has no default.
  role: UserRole.USER,
  ...additionalFields,
  id,
});
