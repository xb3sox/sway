import type { ClientRequestOptions } from "hono";
import type * as z from "zod";

export { readReplyOptions } from "./reply-options";

interface JsonResponse<T> {
  ok: boolean;
  json: () => Promise<T>;
}

type HandleReturn<
  T,
  E extends boolean,
  S extends z.ZodType | undefined = undefined,
> = E extends true
  ? S extends z.ZodType
    ? z.infer<S>
    : T
  : S extends z.ZodType
    ? z.infer<S> | null
    : T | null;

export interface APIError {
  code?: string;
  message: string;
  timestamp: string;
  path: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Hand-written, not a zod schema: this module runs in the browser on every
 * page that calls the API, and zod would ride along.
 */
export const isAPIError = (e: unknown): e is APIError =>
  isRecord(e) &&
  typeof e.message === "string" &&
  typeof e.timestamp === "string" &&
  typeof e.path === "string" &&
  (e.code === undefined || typeof e.code === "string");

interface HandleOptions<
  E extends boolean = true,
  S extends z.ZodType | undefined = undefined,
> {
  throwOnError?: E;
  schema?: S;
}

export const handle = <
  TResponse,
  TArgs,
  E extends boolean = true,
  S extends z.ZodType | undefined = undefined,
>(
  fn: (
    args: TArgs,
    options?: ClientRequestOptions,
  ) => Promise<JsonResponse<TResponse>>,
  options: HandleOptions<E, S> = {},
) => {
  const { throwOnError = true as E, schema } = options;

  const handler = async (
    args?: TArgs,
    requestOptions?: ClientRequestOptions,
  ): Promise<HandleReturn<TResponse, E, S>> => {
    const response = await fn(args as TArgs, requestOptions);

    let data: unknown;
    try {
      data = await response.json();
    } catch (e) {
      if (throwOnError) {
        throw new Error(
          e instanceof Error
            ? e.message
            : "Something went wrong. Please try again later.",
          { cause: e },
        );
      }
      return null as HandleReturn<TResponse, E, S>;
    }

    if (!response.ok) {
      if (throwOnError) {
        if (!isAPIError(data)) {
          throw new Error("Something went wrong. Please try again later.");
        }
        const error = new Error(data.message);
        // A `namespace:key` lets a page translate the reason, or offer a next
        // step. Any other code means nothing to it: the message has the words.
        throw data.code?.includes(":")
          ? Object.assign(error, { code: data.code })
          : error;
      }
      return null as HandleReturn<TResponse, E, S>;
    }

    if (schema) {
      const result = schema.safeParse(data);
      if (!result.success) {
        if (throwOnError) {
          throw result.error;
        }
        return null as HandleReturn<TResponse, E, S>;
      }
      return result.data as HandleReturn<TResponse, E, S>;
    }

    return data as HandleReturn<TResponse, E, S>;
  };

  return Object.assign(handler, {
    __responseType: {} as HandleReturn<TResponse, E, S>,
  });
};

export const withTimeout = <T>(
  promise: Promise<T>,
  timeoutMillis: number,
): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Request timed out!")), timeoutMillis),
    ),
  ]);
};
