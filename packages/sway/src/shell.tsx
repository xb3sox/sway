"use client";

import { createContext, useContext } from "react";

import { cn } from "@workspace/ui";

/**
 * The five in-product destinations. Shells map them to their own routing:
 * the web dashboard pushes Next.js routes, the extension switches tabs.
 */
export type SwayDestination =
  | "today"
  | "discover"
  | "conversations"
  | "dates"
  | "settings";

/**
 * Shell links are element-neutral: shells render different elements (web:
 * next/link anchor, extension: button) and own click behavior, so the
 * contract carries only destination data. Base UI `Button render={...}`
 * merges button props onto whatever element the shell renders.
 */
export type SwayLinkProps = {
  dest: SwayDestination;
  conversationId?: string;
  className?: string;
  children?: React.ReactNode;
};

interface SwayShellValue {
  /** Page-level column classes; shells tune width/spacing for their layout. */
  readonly pageClassName: string;
  /** Internal link to a destination (conversationId picks a conversation). */
  readonly Link: (props: SwayLinkProps) => React.ReactElement;
  /** Programmatic navigation to a destination. */
  readonly navigate: (dest: SwayDestination, conversationId?: string) => void;
}

const SwayShellContext = createContext<SwayShellValue | null>(null);

export const SwayShellProvider = ({
  value,
  children,
}: {
  value: SwayShellValue;
  children: React.ReactNode;
}) => (
  <SwayShellContext.Provider value={value}>
    {children}
  </SwayShellContext.Provider>
);

export const useSwayShell = () => {
  const value = useContext(SwayShellContext);

  if (!value) {
    throw new Error(
      "SWAY screens require SwayShellProvider from the app shell.",
    );
  }

  return value;
};

/** Readable content column for screens that own their page header. */
export const SwayPage = ({ children }: { children: React.ReactNode }) => {
  const { pageClassName } = useSwayShell();

  return <div className={pageClassName}>{children}</div>;
};

/**
 * Shell-routed link styled as a text/badge link when used outside a Button.
 * Inside `Button render={...}` the shell link provides the element and the
 * button supplies the styling.
 */
export const SwayLink = ({
  dest,
  conversationId,
  className,
  children,
}: SwayLinkProps) => {
  const { Link } = useSwayShell();

  return (
    <Link dest={dest} conversationId={conversationId} className={className}>
      {children}
    </Link>
  );
};

/** Focusable, keyboard-activatable default link for shells without routing. */
export const ButtonLink = ({
  onActivate,
  className,
  children,
}: {
  onActivate: () => void;
  className?: string;
  children?: React.ReactNode;
}) => (
  <button
    type="button"
    onClick={onActivate}
    className={cn("cursor-pointer", className)}
  >
    {children}
  </button>
);
