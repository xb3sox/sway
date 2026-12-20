"use client";

import { useConsentState } from "./store";

/** Opens the c15t preferences dialog once c15t has loaded. */
export const ConsentDialogLink = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => {
  const { openDialog } = useConsentState();

  if (!openDialog) {
    return null;
  }

  return (
    <button type="button" className={className} onClick={openDialog}>
      {children}
    </button>
  );
};
