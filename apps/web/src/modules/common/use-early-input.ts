"use client";

import {
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";

import type {
  FieldValues,
  Path,
  PathValue,
  UseFormReturn,
} from "react-hook-form";

const TEXT_TYPES = new Set(["email", "password", "text"]);
const subscribe = () => () => {};

/**
 * The server's page can be filled in (or autofilled) before React takes over,
 * and React would then put its own values back. Hands every named text field to
 * `onText` in time to keep what was typed. Put `ref` on the form and `isReady`
 * on its `SubmitButton`.
 */
export const useEarlyText = (onText: (name: string, value: string) => void) => {
  const ref = useRef<HTMLFormElement>(null);
  const isReady = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const handleText = useEffectEvent(onText);

  // Before the first update, which is when React would clear the fields.
  useLayoutEffect(() => {
    for (const element of ref.current?.elements ?? []) {
      const isText =
        element instanceof HTMLTextAreaElement ||
        (element instanceof HTMLInputElement && TEXT_TYPES.has(element.type));
      if (isText && element.name) handleText(element.name, element.value);
    }
  }, []);

  return { ref, isReady };
};

/** `useEarlyText` for React Hook Form. `onKept` runs when early text was kept. */
export const useEarlyInput = <T extends FieldValues, C, O>(
  form: UseFormReturn<T, C, O>,
  onKept?: () => void,
) =>
  useEarlyText((field, value) => {
    const name = field as Path<T>;
    const current: unknown = form.getValues(name);
    if (typeof current !== "string" || current === value) return;

    form.setValue(name, value as PathValue<T, Path<T>>, { shouldDirty: true });
    onKept?.();
  });
