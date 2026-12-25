import { config as i18nConfig, isKey } from "@workspace/i18n";
import { themes, toHex } from "@workspace/ui";

import { appConfig } from "~/config/app";
import { getTranslation } from "~/lib/i18n";
import { getAlternateLanguages } from "~/lib/seo/structured-data";

import type { TranslationKey } from "@workspace/i18n";
import type { Metadata, Viewport } from "next";

type OpenGraphType =
  | "article"
  | "book"
  | "music.song"
  | "music.album"
  | "music.playlist"
  | "music.radio_station"
  | "profile"
  | "website"
  | "video.tv_show"
  | "video.other"
  | "video.movie"
  | "video.episode";

interface SeoProps {
  readonly title?: TranslationKey | (string & Record<never, never>);
  readonly description?: TranslationKey | (string & Record<never, never>);
  readonly image?: string;
  readonly url?: string;
  readonly canonical?: string;
  /** Unlocalized route ("/pricing"): adds hreflang for every locale. */
  readonly path?: string;
  readonly type?: OpenGraphType;
  readonly images?: {
    url: string;
    width: number;
    height: number;
    alt?: string;
  }[];
}

const SITE_NAME_SEPARATOR = " | ";
export const SITE_NAME_TEMPLATE = `%s${SITE_NAME_SEPARATOR}${appConfig.name}`;

export const getMetadata =
  (
    {
      title,
      description = "marketing:product.description",
      url,
      canonical,
      path,
      images: ownImages,
      type = "website",
    } = {} as SeoProps,
  ) =>
  async ({
    params,
  }: {
    params?: Promise<{ locale: string }>;
  }): Promise<Metadata> => {
    const locale = (await params)?.locale;
    const { t, i18n } = await getTranslation({ locale });
    // The share picture carries words, so each language has its own.
    const images = ownImages ?? [
      {
        url: `${appConfig.url}/images/share/${locale ?? appConfig.locale}.png`,
        width: 1200,
        height: 630,
        alt: `${appConfig.name}: ${t("marketing:hero.headline.lead")} ${t("marketing:hero.headline.accent")}`,
      },
    ];
    const languages =
      path === undefined
        ? undefined
        : getAlternateLanguages({
            path,
            url: appConfig.url,
            locales: i18nConfig.locales,
            defaultLocale: appConfig.locale,
          });

    const common = {
      ...(title && {
        title: isKey(title, i18n) ? (t(title) as string) : title,
      }),
      description: isKey(description, i18n)
        ? (t(description) as string)
        : description,
    };

    return {
      ...common,
      openGraph: {
        ...common,
        url: url ?? canonical ?? appConfig.url,
        siteName: appConfig.name,
        type,
        images,
      },
      ...((canonical ?? languages) && {
        alternates: {
          canonical: canonical ?? languages?.[locale ?? appConfig.locale],
          languages,
        },
      }),
      twitter: {
        card: "summary_large_image" as const,
        images,
      },
    };
  };

export const DEFAULT_METADATA: Metadata = {
  ...(await getMetadata()({
    params: Promise.resolve({ locale: appConfig.locale }),
  })),
  title: {
    template: SITE_NAME_TEMPLATE,
    default: appConfig.name,
  },
  metadataBase: appConfig.url ? new URL(appConfig.url) : null,
};

export const DEFAULT_VIEWPORT: Viewport = {
  themeColor: [
    {
      media: "(prefers-color-scheme: light)",
      color: toHex(themes.orange.light.background),
    },
    {
      media: "(prefers-color-scheme: dark)",
      color: toHex(themes.orange.dark.background),
    },
  ],
};
