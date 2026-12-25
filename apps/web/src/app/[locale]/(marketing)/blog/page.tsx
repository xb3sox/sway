import dayjs from "dayjs";
import duration from "dayjs/plugin/duration";
import Image from "next/image";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import {
  CollectionType,
  ContentStatus,
  ContentTag,
  getContentItems,
} from "@workspace/cms";
import { SortOrder } from "@workspace/shared/constants";
import { intlLocale } from "@workspace/shared/utils";
import { Badge } from "@workspace/ui-web/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { TurboLink } from "~/modules/common/turbo-link";
import { TagsPicker } from "~/modules/marketing/blog/tags-picker";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

dayjs.extend(duration);

export const generateMetadata = getMetadata({
  title: "marketing:blog.label",
  description: "marketing:blog.description",
  canonical: pathsConfig.marketing.blog.index,
});

export default async function BlogPage({
  searchParams,
  params,
}: {
  searchParams: Promise<{ tag?: ContentTag }>;
  params: Promise<{ locale: string }>;
}) {
  const tag = (await searchParams).tag;
  const locale = (await params).locale;

  const { t } = await getTranslation({ ns: "marketing", locale });
  const { items } = getContentItems({
    collection: CollectionType.BLOG,
    tags: tag ? [tag] : [],
    sortBy: "publishedAt",
    sortOrder: SortOrder.DESCENDING,
    status: ContentStatus.PUBLISHED,
    locale,
  });

  const allItems = getContentItems({
    collection: CollectionType.BLOG,
    status: ContentStatus.PUBLISHED,
    locale,
  }).items;
  const usedTags = Object.values(ContentTag).filter((contentTag) =>
    allItems.some((item) => item.tags.includes(contentTag)),
  );

  return (
    <Section>
      <SectionHeader className="flex flex-col items-center justify-center gap-3">
        <SectionBadge>{t("blog.label")}</SectionBadge>
        <SectionTitle as="h1">{t("blog.title")}</SectionTitle>
        <SectionDescription>{t("blog.description")}</SectionDescription>
      </SectionHeader>

      <div className="-mt-2 sm:-mt-4 md:-mt-6 lg:-mt-10">
        <NuqsAdapter>
          <TagsPicker tags={usedTags} />
        </NuqsAdapter>
      </div>

      {items.length === 0 ? (
        <p className="text-muted-foreground max-w-prose rounded-xl border border-dashed px-6 py-12 text-center text-pretty">
          {t("blog.empty")}
        </p>
      ) : (
        <div className="grid grid-cols-1 items-start justify-center gap-x-6 gap-y-8 md:grid-cols-2 md:gap-y-12 lg:grid-cols-3 lg:gap-y-16">
          {items.map((post) => (
            <TurboLink
              key={post.slug}
              href={pathsConfig.marketing.blog.post(post.slug)}
              className="group h-full basis-136"
            >
              <Card className="group-hover:bg-muted/50 h-full border-none shadow-none">
                <CardHeader className="space-y-2 p-3 pb-2">
                  <div className="bg-muted -mx-3 -mt-3 mb-3 aspect-12/8 overflow-hidden rounded-lg border">
                    <div className="ease-out-soft relative h-full w-full transition-transform duration-(--duration-layout) motion-safe:group-hover:scale-105">
                      <Image
                        alt=""
                        fill
                        src={post.thumbnail}
                        className="object-cover"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 pb-1">
                    {post.tags.map((tag) => (
                      <Badge key={tag} variant="outline">
                        {t(`blog.tag.${tag}`)}
                      </Badge>
                    ))}
                  </div>
                  <CardTitle className="leading-tight">{post.title}</CardTitle>
                  <div className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-sm">
                    <time dateTime={post.publishedAt.toISOString()}>
                      {post.publishedAt.toLocaleDateString(intlLocale(locale), {
                        dateStyle: "long",
                      })}
                    </time>
                    <span>·</span>
                    <span>
                      {t("blog.timeToRead", {
                        count: Math.ceil(
                          dayjs.duration(post.timeToRead).asMinutes(),
                        ),
                      })}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="p-3 pt-0">
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {post.description}
                  </p>
                </CardContent>
              </Card>
            </TurboLink>
          ))}
        </div>
      )}
    </Section>
  );
}
