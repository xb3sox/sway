"use client";

import dynamic from "next/dynamic";

// Banner and dialog code loads after hydration, off the first-load bundle.
// Client-only: c15t renders a divergent tree server-side (React #418).
const ConsentBanner = dynamic(
  () => import("@c15t/nextjs").then((m) => m.ConsentBanner),
  { ssr: false },
);

const ConsentDialog = dynamic(
  () => import("@c15t/nextjs").then((m) => m.ConsentDialog),
  { ssr: false },
);

export const ConsentUi = () => (
  <>
    <ConsentBanner
      hideBranding
      legalLinks={["privacyPolicy", "cookiePolicy"]}
      layout={["customize", ["reject", "accept"]]}
    />
    <ConsentDialog
      hideBranding
      legalLinks={["privacyPolicy", "cookiePolicy"]}
    />
  </>
);
