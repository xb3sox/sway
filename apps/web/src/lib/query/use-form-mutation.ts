"use client";

import { useMutation } from "@tanstack/react-query";

import { logger } from "@workspace/shared/logger";

import type { UseMutationOptions } from "@tanstack/react-query";

/**
 * For a form that shows `error` itself, in a `FormError`: no toast. Without a
 * connection it fails at once; by default it would wait, and say nothing.
 */
export const useFormMutation = <TData, TVariables, TContext = unknown>(
  options: UseMutationOptions<TData, Error, TVariables, TContext>,
) =>
  useMutation({
    networkMode: "always",
    onError: (error) => logger.error(error),
    ...options,
  });
