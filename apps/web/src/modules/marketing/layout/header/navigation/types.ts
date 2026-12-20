import type { TranslationKey } from "@workspace/i18n";

/** The header's namespaces: its links name only these. */
type NavigationNamespaces = ["common", "marketing", "billing"];
export const NAVIGATION_NAMESPACES: NavigationNamespaces = [
  "common",
  "marketing",
  "billing",
];

export interface NavigationLink {
  readonly label: TranslationKey<NavigationNamespaces>;
  readonly href: string;
}

export interface NavigationProps {
  readonly links: NavigationLink[] | readonly NavigationLink[];
}
