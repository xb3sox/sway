import { MDXContent } from "@content-collections/mdx/react";

import { cn } from "@workspace/ui";

import type { ComponentProps } from "react";

interface MdxProps {
  readonly mdx: string;
  readonly className?: string;
  /** Names the document's tables for screen readers. */
  readonly title: string;
}

export const Mdx = ({ mdx, className, title }: MdxProps) => {
  return (
    <div
      className={cn(
        "typeset typeset-prose w-full max-w-[65ch] min-w-0 pb-6",
        className,
      )}
    >
      <MDXContent
        code={mdx}
        components={{
          // Text wraps, so a table fits a computer screen. On phones it still
          // scrolls sideways: reachable by keyboard too.
          table: (props: ComponentProps<"table">) => (
            <div
              role="region"
              aria-label={title}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrollable region needs a tab stop (axe: scrollable-region-focusable)
              tabIndex={0}
              className="typeset-scroll focus-visible:outline-ring focus-visible:outline-2 [&_:is(th,td)]:min-w-32 [&_table]:w-full"
            >
              <table {...props} />
            </div>
          ),
        }}
      />
    </div>
  );
};
