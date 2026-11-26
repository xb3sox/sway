import { StrictMode, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";

import {
  ThemeFont,
  ThemeMode,
  ThemeRadius,
  cn,
  THEME_RADIUS_VALUES,
} from "@workspace/ui";

import "~/assets/styles/globals.css";
import { Providers } from "~/lib/providers/providers";
import { StorageKey, useStorage } from "~/lib/storage";
import { ErrorBoundary } from "~/modules/common/error-boundary";
import { Footer } from "~/modules/common/layout/footer";
import { Header } from "~/modules/common/layout/header";
import { Suspense } from "~/modules/common/suspense";
import { Toaster } from "~/modules/common/toast";

interface ShellProps {
  readonly children: React.ReactNode;
  readonly loadingFallback?: React.ReactNode;
  readonly errorFallback?: React.ReactNode;
}

/** Providers, theme, error + loading boundaries — no page chrome. */
export const Shell = ({
  children,
  loadingFallback,
  errorFallback,
}: ShellProps) => {
  const { data: theme } = useStorage(StorageKey.THEME);

  const isDark =
    theme.mode === ThemeMode.DARK ||
    (theme.mode === ThemeMode.SYSTEM &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  // Popups (selects, menus, dialogs) render on <body>, outside the themed
  // wrapper below: theme the root too, or they lose their colors.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", isDark);
    root.classList.toggle("light", !isDark);
    root.dataset.theme = theme.color;
    root.style.setProperty(
      "--radius",
      THEME_RADIUS_VALUES[theme.radius ?? ThemeRadius.MEDIUM],
    );
  }, [isDark, theme.color, theme.radius]);

  return (
    <Providers>
      <div
        className={cn({
          dark: isDark,
        })}
      >
        <div
          id="main"
          className="bg-background text-foreground flex min-h-screen w-full min-w-92 flex-col font-sans text-base"
          data-theme={theme.color}
          style={
            {
              "--radius":
                THEME_RADIUS_VALUES[theme.radius ?? ThemeRadius.MEDIUM],
              // "sans" is --font-sans itself: pointing it at itself is invalid
              // CSS and drops the app font (Geist / IBM Plex Arabic).
              ...(theme.font !== ThemeFont.SANS && {
                "--font-sans": `var(--font-${theme.font})`,
              }),
            } as React.CSSProperties
          }
        >
          <ErrorBoundary fallback={errorFallback}>
            <Suspense fallback={loadingFallback}>
              <Toaster />
              {children}
            </Suspense>
          </ErrorBoundary>
        </div>
      </div>
    </Providers>
  );
};

interface LayoutProps extends ShellProps {
  readonly className?: string;
}

export const Layout = ({ children, className, ...props }: LayoutProps) => {
  return (
    <Shell {...props}>
      <div
        className={cn(
          "mx-auto flex w-full max-w-7xl grow flex-col items-center justify-between gap-16 p-4",
          className,
        )}
      >
        <Header />
        {children}
        <Footer />
      </div>
    </Shell>
  );
};

const REACT_ROOT = Symbol.for("@turbostarter/extension.reactRoot");

type RootContainer = HTMLElement & { [REACT_ROOT]?: Root };

export const render = (id: string, element: React.ReactElement) => {
  const container = document.getElementById(id) as RootContainer | null;
  if (!container) {
    return;
  }

  let root = container[REACT_ROOT];
  if (!root) {
    root = createRoot(container);
    container[REACT_ROOT] = root;
  }

  root.render(<StrictMode>{element}</StrictMode>);
};
