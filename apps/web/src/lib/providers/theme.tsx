"use client";

import { ThemeProvider as NextThemeProvider } from "next-themes";
import { memo, useEffect } from "react";

import { THEME_RADIUS_VALUES } from "@workspace/ui";

import { appConfig } from "~/config/app";

interface ThemeProviderProps {
  readonly children: React.ReactNode;
}

/** One look for everyone (#268): only light/dark is a choice. */
export const ThemeProvider = memo<ThemeProviderProps>(({ children }) => {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = appConfig.theme.color;
    root.style.setProperty(
      "--radius",
      THEME_RADIUS_VALUES[appConfig.theme.radius],
    );
    root.style.removeProperty("--font-sans");
    // Drop choices saved by the removed theme picker.
    try {
      localStorage.removeItem("theme-config");
    } catch {
      // Storage blocked: nothing saved to drop.
    }
  }, []);

  return (
    <NextThemeProvider
      attribute="class"
      defaultTheme={appConfig.theme.mode}
      enableSystem
      // No disableTransitionOnChange: it forced a whole-page style recalc on
      // every mount, the longest task after hydration on the landing page.
      scriptProps={{ type: "application/json" }}
    >
      {children}
    </NextThemeProvider>
  );
});

ThemeProvider.displayName = "ThemeProvider";
