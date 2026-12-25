const CODE = /^[\w.-]{1,64}$/;

const read = (value: unknown, key: string): unknown =>
  typeof value === "object" && value !== null
    ? Reflect.get(value, key)
    : undefined;

/**
 * Only the codes: a provider's own words can repeat the address or the link.
 */
const createError = (code: unknown, status: unknown) =>
  Object.assign(new Error("Could not send email!"), {
    ...((typeof code === "string" || typeof code === "number") &&
      CODE.test(String(code)) && { code: String(code) }),
    ...(typeof status === "number" && { statusCode: status }),
  });

/** Why an email API refused the email. */
export const toResponseError = async (response: Response) => {
  const body: unknown = await response.json().catch(() => null);
  return createError(
    read(body, "name") ?? read(body, "code") ?? read(body, "ErrorCode"),
    response.status,
  );
};

/** Why the mail server refused the email. */
export const toSmtpError = (error: unknown) =>
  createError(read(error, "code"), read(error, "responseCode"));
