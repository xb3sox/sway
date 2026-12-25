import { strategy } from "./providers/server";

export const {
  captureException,
  /** For a failure that is caught and already logged: only reports it. */
  reportFailure,
  initialize,
  onRequestError,
} = strategy;
