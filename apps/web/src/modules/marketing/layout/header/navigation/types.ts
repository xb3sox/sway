import type { TranslationKey } from "@workspace/i18n";

export interface NavigationLink {
  readonly label: TranslationKey;
  readonly href: string;
}

export interface NavigationProps {
  readonly links: NavigationLink[] | readonly NavigationLink[];
}
