"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";

import { Hamburger } from "./hamburger";

import type { MobileNavigationSheetProps } from "./mobile-navigation-sheet";
import type { NavigationProps } from "./types";
import type { Session } from "~/lib/auth/client";

// The sheet (dialog, focus trap, portal) loads on the first tap, not with
// the page: most visitors never open the menu (#290).
const MobileNavigationSheet = dynamic<MobileNavigationSheetProps>(
  () => import("./mobile-navigation-sheet"),
  { ssr: false },
);

export const MobileNavigation = ({
  links,
  initialSession,
}: NavigationProps & {
  initialSession: Session | null;
}) => {
  const [open, setOpen] = useState(false);
  const [isRequested, setIsRequested] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const handleOpenChange: MobileNavigationSheetProps["onOpenChange"] = (
    next,
    details,
  ) => {
    // The menu button toggles on its own click; a press on it must not
    // also count as an outside press that closes the sheet first.
    const target = details.event.target;
    if (
      !next &&
      target instanceof Node &&
      buttonRef.current?.contains(target)
    ) {
      return;
    }
    setOpen(next);
  };

  return (
    <>
      <Hamburger
        ref={buttonRef}
        open={open}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="md:hidden"
        onClick={() => {
          setIsRequested(true);
          setOpen((value) => !value);
        }}
      />
      {isRequested ? (
        <MobileNavigationSheet
          links={links}
          initialSession={initialSession}
          open={open}
          onOpenChange={handleOpenChange}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
};
