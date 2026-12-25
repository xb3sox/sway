import { formatHex, oklch } from "culori";
import {
  Body,
  Container,
  Head,
  Html,
  pixelBasedPreset,
  Section,
  Tailwind,
} from "react-email";

import { mapValues } from "@workspace/shared/utils";
import { ThemeMode, themes } from "@workspace/ui";

import { env } from "../../../env";
import { Footer } from "./footer";
import { Header } from "./header";

import type { PropsWithChildren } from "react";

/** The shared theme as hex: mail clients do not support CSS variables. */
const toColors = (mode: Exclude<ThemeMode, typeof ThemeMode.SYSTEM>) =>
  mapValues(themes[env.EMAIL_THEME][mode], ([l, c, h, alpha]) =>
    formatHex(oklch({ mode: "oklch", l, c, h, alpha })),
  );

export const colors = toColors(ThemeMode.LIGHT);
const dark = toColors(ThemeMode.DARK);

/**
 * For mail apps that read `prefers-color-scheme`. `!important` beats the inline
 * light styles. Apps that invert colors themselves ignore this.
 */
const DARK_STYLES = `
@media (prefers-color-scheme: dark) {
  .em-page, .em-page > table > tbody > tr > td { background-color: ${dark.background} !important; color: ${dark.foreground} !important; }
  .em-card { background-color: ${dark.card} !important; border-color: ${dark.border} !important; color: ${dark["card-foreground"]} !important; }
  .em-muted { color: ${dark["muted-foreground"]} !important; }
  .em-link, .em-logo { color: ${dark.foreground} !important; }
  .em-code { background-color: ${dark.muted} !important; border-color: ${dark.border} !important; }
  .em-rule { border-color: ${dark.border} !important; }
  .em-button { background-color: ${dark.primary} !important; color: ${dark["primary-foreground"]} !important; }
}`;

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export const Layout = ({
  children,
  origin,
  locale,
}: PropsWithChildren<{ origin?: string | null; locale?: string }>) => {
  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <Html lang={locale} dir={dir}>
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{DARK_STYLES}</style>
      </Head>
      <Tailwind
        config={{
          // Pixels, not rem: Outlook on Windows ignores rem.
          presets: [pixelBasedPreset],
          theme: { extend: { colors } },
        }}
      >
        <Body
          lang={locale}
          dir={dir}
          className="em-page bg-background text-foreground m-0 p-0"
          style={{ fontFamily: FONT_STACK }}
        >
          <Section className="px-4 py-10">
            <Container dir={dir} className="max-w-[600px]">
              {origin && <Header origin={origin} />}
              <Section className="em-card bg-card text-card-foreground border-border rounded-2xl border border-solid px-8 py-10">
                {children}
              </Section>
              <Footer
                origin={origin}
                productName={env.PRODUCT_NAME ?? "YOVLO"}
              />
            </Container>
          </Section>
        </Body>
      </Tailwind>
    </Html>
  );
};
