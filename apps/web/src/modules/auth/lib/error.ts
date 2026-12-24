/** What the server said, from an error `authClient` throws. */
export const getAuthFailure = (error: unknown) => {
  if (typeof error !== "object" || error === null) return {};
  const status =
    "status" in error && typeof error.status === "number"
      ? error.status
      : undefined;
  const body = "error" in error ? error.error : undefined;
  const code =
    typeof body === "object" &&
    body !== null &&
    "code" in body &&
    typeof body.code === "string"
      ? body.code
      : undefined;
  return { status, code };
};
