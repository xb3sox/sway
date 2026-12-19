"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";

import { authClient } from "~/lib/auth/client";

// Mounted in the root layout, so the bar itself (admin API client, mutation,
// button) loads only while an admin is impersonating — not on every page.
const ImpersonatingBannerContent = dynamic(
  () =>
    import("./impersonating-banner-content").then(
      (mod) => mod.ImpersonatingBannerContent,
    ),
  { ssr: false },
);

export const ImpersonatingBanner = () => {
  const session = authClient.useSession();

  const isImpersonating = !!session.data?.session.impersonatedBy;

  useEffect(() => {
    if (isImpersonating) {
      document.body.style.setProperty("--banner-height", "2.5rem");
      document.body.style.paddingTop = "2.5rem";
    } else {
      document.body.style.removeProperty("--banner-height");
      document.body.style.paddingTop = "0";
    }
  }, [isImpersonating]);

  if (!isImpersonating) {
    return null;
  }

  return <ImpersonatingBannerContent />;
};
