import { formatHex, oklch } from "culori";
import { Body, Container, Head, Html, Section, Tailwind } from "react-email";

import { mapValues } from "@workspace/shared/utils";
import { ThemeColor, ThemeMode, themes } from "@workspace/ui";

import { env } from "../../../env";
import { Footer } from "./footer";
import { Header } from "./header";

import type { PropsWithChildren } from "react";

/** Email-safe YOVLO palette (hex only: mail clients do not support CSS variables). */
const yovlo = {
  background: "#FAF8F5",
  foreground: "#251B19",
  card: "#FFFFFF",
  "card-foreground": "#251B19",
  border: "#EADFD6",
  input: "#EADFD6",
  muted: "#FFE1CC",
  "muted-foreground": "#6B5B55",
  // Espresso on Persimmon is 5.09:1; white would be 3.30:1.
  primary: "#FA5425",
  "primary-foreground": "#251B19",
  secondary: "#FFE1CC",
  "secondary-foreground": "#251B19",
  destructive: "#B42318",
  "destructive-foreground": "#FFFFFF",
};

/** The default theme gets the fixed palette; an explicit EMAIL_THEME keeps its own colours. */
const colors =
  env.EMAIL_THEME === ThemeColor.ORANGE
    ? yovlo
    : mapValues(themes[env.EMAIL_THEME][ThemeMode.LIGHT], ([l, c, h, alpha]) =>
        formatHex(oklch({ mode: "oklch", l, c, h, alpha })),
      );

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
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
      </Head>
      <Tailwind config={{ theme: { extend: { colors } } }}>
        <Body
          lang={locale}
          dir={dir}
          className="bg-background text-foreground m-0 p-0"
          style={{ fontFamily: FONT_STACK }}
        >
          <Section className="px-4 py-10">
            <Container className="max-w-[600px]">
              {origin && <Header origin={origin} />}
              <Section className="bg-card text-card-foreground border-border rounded-2xl border border-solid px-8 py-10">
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
