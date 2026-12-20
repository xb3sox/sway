"use client";

import dynamic from "next/dynamic";

/**
 * The toaster, loaded after hydration. Marketing pages only show toasts after
 * a form is sent, so the toast UI stays out of their first-load JS (#290).
 */
export const ToasterLazy = dynamic(
  () => import("./toast").then((mod) => mod.Toaster),
  { ssr: false },
);
