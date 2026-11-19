import {
  Geist_Mono,
  Geist,
  IBM_Plex_Sans_Arabic,
  Source_Serif_4,
} from "next/font/google";

import { cn } from "@workspace/ui";

import { appConfig } from "~/config/app";

const sans = Geist({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

const arabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  display: "swap",
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-arabic",
});

const serif = Source_Serif_4({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-serif",
  weight: ["400", "500", "600", "700"],
});

const mono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
  weight: ["300", "400", "500"],
});

interface BaseLayoutProps {
  readonly locale: string;
  readonly children: React.ReactNode;
}

const RTL_LOCALES = new Set(["ar"]);

export const BaseLayout = ({ children, locale }: BaseLayoutProps) => {
  return (
    <html
      lang={locale}
      dir={RTL_LOCALES.has(locale) ? "rtl" : "ltr"}
      className={cn(
        sans.variable,
        arabic.variable,
        serif.variable,
        mono.variable,
      )}
      data-scroll-behavior="smooth"
      data-theme={appConfig.theme.color}
      suppressHydrationWarning
    >
      <body
        suppressHydrationWarning
        className="bg-background text-foreground flex min-h-screen flex-col font-sans antialiased"
      >
        {children}
      </body>
    </html>
  );
};
