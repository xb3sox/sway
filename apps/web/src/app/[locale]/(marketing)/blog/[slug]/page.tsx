import dayjs from "dayjs";
import duration from "dayjs/plugin/duration";
import Image from "next/image";
import { notFound } from "next/navigation";

import {
  CollectionType,
  getContentItemBySlug,
  getContentItems,
} from "@workspace/cms";
import { getPathname } from "@workspace/i18n";
import { intlLocale } from "@workspace/shared/utils";
import { badgeVariants } from "@workspace/ui-web/badge";

import { appConfig } from "~/config/app";
import { BLOG_PREFIX, pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { Mdx } from "~/modules/common/mdx";
import { TurboLink } from "~/modules/common/turbo-link";
import {
  Section,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

dayjs.extend(duration);

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string; locale: string }>;
}) {
  const { slug, locale } = await params;
  const item = getContentItemBySlug({
    collection: CollectionType.BLOG,
    slug,
    locale,
  });

  if (!item) {
    return notFound();
  }

  const { t } = await getTranslation({ ns: "marketing", locale });
  const pageUrl = new URL(
    getPostPath(item.slug, locale),
    appConfig.url,
  ).toString();
  const publisher = {
    "@type": "Organization",
    name: appConfig.name,
    url: appConfig.url,
    logo: {
      "@type": "ImageObject",
      url: `${appConfig.url}/icon.svg`,
    },
  };

  return (
    <Section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: item.title,
            description: item.description,
            image: new URL(item.thumbnail, appConfig.url).toString(),
            inLanguage: locale,
            author: publisher,
            publisher,
            datePublished: item.publishedAt.toISOString(),
            dateModified: item.lastModifiedAt,
            mainEntityOfPage: {
              "@type": "WebPage",
              "@id": pageUrl,
            },
          }).replaceAll("<", "\\u003c"),
        }}
      />
      <SectionHeader className="max-w-3xl">
        <div className="me-auto flex flex-wrap gap-1 md:gap-1.5">
          {item.tags.map((tag) => (
            <TurboLink
              key={tag}
              href={`${BLOG_PREFIX}?tag=${tag}`}
              className={badgeVariants({ variant: "outline" })}
            >
              {t(`blog.tag.${tag}`)}
            </TurboLink>
          ))}
        </div>
        <SectionTitle as="h1" dir="auto" className="mt-2 text-start">
          {item.title}
        </SectionTitle>
        <div className="text-muted-foreground me-auto flex flex-wrap items-center gap-1.5">
          <time
            className="text-muted-foreground"
            dateTime={item.publishedAt.toISOString()}
          >
            {item.publishedAt.toLocaleDateString(intlLocale(locale), {
              dateStyle: "long",
            })}
          </time>

          {item.timeToRead && <span>·</span>}
          {typeof item.timeToRead !== "undefined" && (
            <span>
              {t("blog.timeToRead", {
                count: Math.ceil(dayjs.duration(item.timeToRead).asMinutes()),
              })}
            </span>
          )}
        </div>

        <SectionDescription className="text-start">
          {item.description}
        </SectionDescription>

        <div className="relative -mx-2 mt-4 aspect-[12/8] w-[calc(100%+1rem)]">
          <Image
            alt={item.thumbnailAlt}
            fill
            src={item.thumbnail}
            className="rounded-lg border object-cover"
          />
        </div>
      </SectionHeader>

      <Mdx mdx={item.mdx} title={item.title} />
    </Section>
  );
}

export function generateStaticParams() {
  return getContentItems({ collection: CollectionType.BLOG }).items.map(
    (post) => ({
      slug: post.slug,
    }),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; locale: string }>;
}) {
  const { slug, locale } = await params;
  const item = getContentItemBySlug({
    collection: CollectionType.BLOG,
    slug,
    locale,
  });

  if (!item) {
    return notFound();
  }

  return getMetadata({
    title: item.title,
    description: item.description,
    type: "article",
    canonical: getPostPath(item.slug, locale),
    images: [
      {
        url: item.thumbnail,
        width: 1200,
        height: 800,
        alt: item.thumbnailAlt,
      },
    ],
  })({ params });
}

/** The post's path in its own locale ("/es/blog/x"), as the sitemap lists it. */
const getPostPath = (slug: string, locale: string) =>
  getPathname({
    path: pathsConfig.marketing.blog.post(slug),
    locale,
    defaultLocale: appConfig.locale,
  });
