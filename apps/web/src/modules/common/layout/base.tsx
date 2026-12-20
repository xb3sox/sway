import {
  Geist_Mono,
  IBM_Plex_Sans_Arabic,
  Instrument_Serif,
  Plus_Jakarta_Sans,
  Source_Serif_4,
} from "next/font/google";

import { RtlLocales } from "@workspace/i18n";
import { cn, THEME_RADIUS_VALUES } from "@workspace/ui";

import { appConfig } from "~/config/app";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

// One italic cut, for the single accent word in a headline. Latin only:
// Arabic headlines fall back to the Arabic face.
const accent = Instrument_Serif({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-accent-face",
  weight: "400",
  style: "italic",
});

// globals.css swaps --font-sans to this on lang="ar" pages.
// Not preloaded: the layout is shared, so a preload ships all four weights
// to every locale. Arabic pages fetch the weights they use from the CSS.
// "optional", not "swap": a late swap from the system Arabic face moved the
// whole page (CLS 0.26 on /ar, #290); a cached face is used from then on.
const arabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  display: "optional",
  preload: false,
  // Where Arial is missing, the adjusted fallback alone drops to serif.
  fallback: ["system-ui", "sans-serif"],
  variable: "--font-arabic",
  weight: ["400", "500", "600", "700"],
});

// Serif and mono are opt-in (theme font, code blocks): fetched on first use.
const serif = Source_Serif_4({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-serif",
  weight: ["400", "500", "600", "700"],
});

const mono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-mono",
  weight: ["300", "400", "500"],
});

interface BaseLayoutProps {
  readonly locale: string;
  readonly children: React.ReactNode;
}

export const BaseLayout = ({ children, locale }: BaseLayoutProps) => {
  return (
    <html
      lang={locale}
      dir={RtlLocales.has(locale) ? "rtl" : "ltr"}
      className={cn(
        sans.variable,
        arabic.variable,
        accent.variable,
        serif.variable,
        mono.variable,
      )}
      data-scroll-behavior="smooth"
      data-theme={appConfig.theme.color}
      // The theme provider sets the same value after hydration: in the HTML
      // already, so that is a no-op instead of a whole-page style recalc.
      style={
        {
          "--radius": THEME_RADIUS_VALUES[appConfig.theme.radius],
        } as React.CSSProperties
      }
      suppressHydrationWarning
    >
      <body
        suppressHydrationWarning
        className="bg-background text-foreground flex min-h-screen flex-col font-sans antialiased"
      >
        <script
          // Light or dark class before first paint. next-themes' own script
          // is off (its type differs between server and client: React #418).
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
        {children}
      </body>
    </html>
  );
};

/** Mirrors next-themes (class attribute, "theme" key, colour scheme). */
const themeScript = `(() => {
  try {
    const root = document.documentElement;
    let theme = localStorage.getItem("theme") || ${JSON.stringify(appConfig.theme.mode)};
    if (theme === "system") {
      theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    if (theme !== "light" && theme !== "dark") return;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    root.style.colorScheme = theme;
  } catch {}
})()`;
