import type { FailureArea } from "../../failure";

/** What the alert says when nothing more exact is known. */
export const AREAS: Record<FailureArea, string> = {
  server: "The server failed",
  "sign-in": "A sign-in failed",
  email: "An email was not sent",
  drafts: "A Cloud draft failed",
  payments: "A payment event or checkout failed",
};

/**
 * The only error codes that may leave the server, with what they mean. Any
 * other code is sent as `other`; error messages are never sent.
 */
export const CODES: Record<string, string> = {
  // Postgres
  "23502": "A required database value is missing",
  "23503": "A database row points to one that does not exist",
  "23505": "A database row already exists",
  "22P02": "A value has the wrong form for the database",
  "28P01": "The database refused our password",
  "3D000": "The database does not exist",
  "40001": "Two database writes collided",
  "40P01": "Two database writes blocked each other",
  "42501": "The database refused permission",
  "42703": "A database column is missing: run the migrations",
  "42P01": "A database table is missing: run the migrations",
  "53300": "The database has too many connections",
  "57014": "A database query took too long",
  "57P01": "The database closed the connection",
  CONNECT_TIMEOUT: "The database did not answer",
  CONNECTION_CLOSED: "The database closed the connection",
  CONNECTION_DESTROYED: "The database connection was cut",
  CONNECTION_ENDED: "The database connection had ended",

  // Network
  EAI_AGAIN: "A server name could not be looked up",
  ECONNREFUSED: "A service refused the connection",
  ECONNRESET: "A service cut the connection",
  EHOSTUNREACH: "A service could not be reached",
  ENOTFOUND: "A server name does not exist",
  EPIPE: "A service cut the connection",
  ETIMEDOUT: "A service did not answer",
  UND_ERR_CONNECT_TIMEOUT: "A service did not answer",
  UND_ERR_HEADERS_TIMEOUT: "A service did not answer",
  UND_ERR_SOCKET: "A service cut the connection",

  // Email over SMTP
  EAUTH: "The mail server refused our login",
  ECONNECTION: "The mail server could not be reached",
  EENVELOPE: "The mail server refused the sender or recipient",
  EMESSAGE: "The mail server refused the message",
  ESOCKET: "The mail server could not be reached",
  ETLS: "The mail server connection was not secure",

  // Sign-in
  invalid_code: "Google or Apple refused our sign-in request: check its secret",
  unable_to_get_user_info: "Google or Apple did not return the user",
  unable_to_create_user: "A new account could not be saved",
  unable_to_create_session: "A sign-in session could not be saved",
  FAILED_TO_CREATE_USER: "A new account could not be saved",
  FAILED_TO_CREATE_SESSION: "A sign-in session could not be saved",
  FAILED_TO_CREATE_VERIFICATION: "A sign-in check could not be saved",
  FAILED_TO_UPDATE_USER: "An account change could not be saved",
  FAILED_TO_GET_SESSION: "A sign-in session could not be read",

  // Payments
  subscription_after_deletion:
    "A payment came in while its account was deleted: check for a refund",
  webhook_secret_mismatch:
    "Stripe's webhook secret is wrong: payment events are refused",
  "billing:error.checkout": "A checkout could not be started",
  "billing:error.checkoutRetrieve": "A checkout could not be read from Stripe",
  "billing:error.customerNotFound": "A payment has no matching customer",
  "billing:error.portal": "The billing page could not be opened",
  "billing:error.promotionCodeRetrieve": "A discount code could not be read",
  "billing:error.subscriptionNotFound": "A subscription was not found",
  "billing:error.variantNotFound": "A payment is for an unknown plan",
  "billing:error.webhook.signatureInvalid":
    "A real payment event was refused: check the webhook secret",
};

/** Services whose refusals are explained by the status. */
export const SERVICES: [prefix: string, statuses: Record<string, string>][] = [
  [
    "AI_",
    {
      "401": "The AI provider refused our key",
      "403": "The AI provider refused our key",
      "404": "The AI model does not exist",
      "429": "The AI provider's limit or credit is used up",
      "5xx": "The AI provider is down",
    },
  ],
  [
    "Stripe",
    {
      "401": "Stripe refused our key",
      "403": "Stripe refused our key",
      "429": "Stripe's request limit is reached",
      "5xx": "Stripe is down",
    },
  ],
];

/** Names a library sets by hand; other errors go by their class. */
export const TYPES = new Set([
  "AbortError",
  "AI_APICallError",
  "AI_EmptyResponseBodyError",
  "AI_InvalidResponseDataError",
  "AI_LoadAPIKeyError",
  "AI_NoOutputGeneratedError",
  "AI_RetryError",
  "AI_TypeValidationError",
  "APIError",
  "PostgresError",
  "StripeAPIError",
  "StripeAuthenticationError",
  "StripeCardError",
  "StripeConnectionError",
  "StripeInvalidRequestError",
  "StripePermissionError",
  "StripeRateLimitError",
  "TimeoutError",
  "ZodError",
]);

/** Statuses sent as they are; others only as `4xx` or `5xx`. */
export const STATUSES = new Set([400, 401, 403, 404, 409, 422, 429]);
