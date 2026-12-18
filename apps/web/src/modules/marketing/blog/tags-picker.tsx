"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { ContentTag } from "@workspace/cms";
import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";

interface TagsPickerProps {
  /** Tags the published posts use; the picker hides the rest. */
  tags: ContentTag[];
}

export const TagsPicker = ({ tags }: TagsPickerProps) => {
  const { t } = useTranslation("marketing");
  const [activeTag, setActiveTag] = useQueryState("tag", {
    ...parseAsStringLiteral(Object.values(ContentTag)),
    shallow: false,
  });

  return (
    <div className="mx-auto flex flex-wrap items-center justify-center gap-1.5">
      {tags.map((tag) => (
        <Button
          key={tag}
          variant={tag === activeTag ? "default" : "outline"}
          size="sm"
          aria-pressed={tag === activeTag}
          className={cn("min-h-11 rounded-xl px-4", {
            "border-primary border": tag === activeTag,
          })}
          onClick={() =>
            activeTag === tag ? setActiveTag(null) : setActiveTag(tag)
          }
        >
          {t(`blog.tag.${tag}`)}
        </Button>
      ))}
    </div>
  );
};
