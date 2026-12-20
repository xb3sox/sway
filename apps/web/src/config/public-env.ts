import { ThemeColor, ThemeMode } from "@workspace/ui";

/**
 * The `NEXT_PUBLIC_*` values the browser needs, without zod: `env.config.ts`
 * (envin + zod) validates them at build time and on the server, so client
 * code reads them from here and stays out of the validator's bundle.
 * Defaults and string→boolean rules mirror `env.config.ts` (see the test).
 */
export interface RawPublicEnv {
  NEXT_PUBLIC_AUTH_PASSWORD?: string;
  NEXT_PUBLIC_AUTH_MAGIC_LINK?: string;
  NEXT_PUBLIC_AUTH_EMAIL_OTP?: string;
  NEXT_PUBLIC_AUTH_PASSKEY?: string;
  NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID?: string;
  NEXT_PUBLIC_PRODUCT_NAME?: string;
  NEXT_PUBLIC_URL?: string;
  NEXT_PUBLIC_DEFAULT_LOCALE?: string;
  NEXT_PUBLIC_THEME_MODE?: string;
  NEXT_PUBLIC_THEME_COLOR?: string;
  NEXT_PUBLIC_CHROME_STORE_URL?: string;
  NEXT_PUBLIC_EDGE_STORE_URL?: string;
}

export interface PublicEnv {
  NEXT_PUBLIC_AUTH_PASSWORD: boolean;
  NEXT_PUBLIC_AUTH_MAGIC_LINK: boolean;
  NEXT_PUBLIC_AUTH_EMAIL_OTP: boolean;
  NEXT_PUBLIC_AUTH_PASSKEY: boolean;
  NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID: string;
  NEXT_PUBLIC_PRODUCT_NAME: string;
  NEXT_PUBLIC_URL: string;
  NEXT_PUBLIC_DEFAULT_LOCALE: string;
  NEXT_PUBLIC_THEME_MODE: ThemeMode;
  NEXT_PUBLIC_THEME_COLOR: ThemeColor;
  NEXT_PUBLIC_CHROME_STORE_URL: string | undefined;
  NEXT_PUBLIC_EDGE_STORE_URL: string | undefined;
}

/** `castStringToBool` (`@workspace/shared/schema`) with a default. */
const toBool = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined) return fallback;
  const lower = value.toLowerCase();
  if (lower === "1" || lower === "true") return true;
  if (lower === "0" || lower === "false") return false;
  return value !== "";
};

const pick = <T extends string>(
  value: string | undefined,
  allowed: readonly T[],
  fallback: T,
): T => allowed.find((option) => option === value) ?? fallback;

export const parsePublicEnv = (raw: RawPublicEnv): PublicEnv => ({
  NEXT_PUBLIC_AUTH_PASSWORD: toBool(raw.NEXT_PUBLIC_AUTH_PASSWORD, true),
  NEXT_PUBLIC_AUTH_MAGIC_LINK: toBool(raw.NEXT_PUBLIC_AUTH_MAGIC_LINK, false),
  NEXT_PUBLIC_AUTH_EMAIL_OTP: toBool(raw.NEXT_PUBLIC_AUTH_EMAIL_OTP, false),
  NEXT_PUBLIC_AUTH_PASSKEY: toBool(raw.NEXT_PUBLIC_AUTH_PASSKEY, true),
  NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID:
    raw.NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID ?? "",
  NEXT_PUBLIC_PRODUCT_NAME: raw.NEXT_PUBLIC_PRODUCT_NAME ?? "",
  NEXT_PUBLIC_URL: raw.NEXT_PUBLIC_URL ?? "",
  NEXT_PUBLIC_DEFAULT_LOCALE: raw.NEXT_PUBLIC_DEFAULT_LOCALE ?? "en",
  NEXT_PUBLIC_THEME_MODE: pick(
    raw.NEXT_PUBLIC_THEME_MODE,
    Object.values(ThemeMode),
    ThemeMode.SYSTEM,
  ),
  NEXT_PUBLIC_THEME_COLOR: pick(
    raw.NEXT_PUBLIC_THEME_COLOR,
    Object.values(ThemeColor),
    ThemeColor.VIOLET,
  ),
  NEXT_PUBLIC_CHROME_STORE_URL: raw.NEXT_PUBLIC_CHROME_STORE_URL || undefined,
  NEXT_PUBLIC_EDGE_STORE_URL: raw.NEXT_PUBLIC_EDGE_STORE_URL || undefined,
});

/**
 * Each `process.env.NEXT_PUBLIC_*` written out in full: Next.js inlines only
 * literal property reads into the client bundle.
 */
export const publicEnv = parsePublicEnv({
  NEXT_PUBLIC_AUTH_PASSWORD: process.env.NEXT_PUBLIC_AUTH_PASSWORD,
  NEXT_PUBLIC_AUTH_MAGIC_LINK: process.env.NEXT_PUBLIC_AUTH_MAGIC_LINK,
  NEXT_PUBLIC_AUTH_EMAIL_OTP: process.env.NEXT_PUBLIC_AUTH_EMAIL_OTP,
  NEXT_PUBLIC_AUTH_PASSKEY: process.env.NEXT_PUBLIC_AUTH_PASSKEY,
  NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID:
    process.env.NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID,
  NEXT_PUBLIC_PRODUCT_NAME: process.env.NEXT_PUBLIC_PRODUCT_NAME,
  NEXT_PUBLIC_URL: process.env.NEXT_PUBLIC_URL,
  NEXT_PUBLIC_DEFAULT_LOCALE: process.env.NEXT_PUBLIC_DEFAULT_LOCALE,
  NEXT_PUBLIC_THEME_MODE: process.env.NEXT_PUBLIC_THEME_MODE,
  NEXT_PUBLIC_THEME_COLOR: process.env.NEXT_PUBLIC_THEME_COLOR,
  NEXT_PUBLIC_CHROME_STORE_URL: process.env.NEXT_PUBLIC_CHROME_STORE_URL,
  NEXT_PUBLIC_EDGE_STORE_URL: process.env.NEXT_PUBLIC_EDGE_STORE_URL,
});
