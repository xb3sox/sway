"use client";

import { useConsentState } from "./store";

/**
 * Opens the c15t preferences dialog. Until c15t has loaded it only keeps its
 * place, so the page does not move.
 */
export const ConsentDialogLink = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => {
  const { openDialog } = useConsentState();

  return (
    <button
      type="button"
      className={className}
      style={openDialog ? undefined : { visibility: "hidden" }}
      onClick={openDialog ?? undefined}
    >
      {children}
    </button>
  );
};
