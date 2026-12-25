"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Renders children only after hydration. For client-only third-party
 * components (c15t consent links) whose server markup diverges from the
 * client tree — the source of a full-document React #418 on every page.
 */
export const ClientOnly = ({ children }: { children: React.ReactNode }) => {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  if (!mounted) {
    return null;
  }

  return <>{children}</>;
};
