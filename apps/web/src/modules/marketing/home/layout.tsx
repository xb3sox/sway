import { cn } from "@workspace/ui";

import type { ComponentProps } from "react";

/** One idea of the home page, on the same lines as the header. */
export const HomeSection = ({
  className,
  ...props
}: ComponentProps<"section">) => (
  <section
    {...props}
    className={cn(
      "mx-auto w-full px-6 pb-[88px] sm:container md:pb-[104px] lg:pb-36 xl:max-w-[1280px]",
      className,
    )}
  />
);

/** A narrow column for the title, a wide one for what it says. */
export const rail =
  "grid gap-y-6 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] md:gap-x-12 xl:grid-cols-[340px_minmax(0,1fr)] xl:gap-x-[72px]";

export const HomeTitle = ({
  as: As = "h2",
  className,
  ...props
}: ComponentProps<"h2"> & { as?: "h1" | "h2" }) => (
  <As
    {...props}
    className={cn(
      "text-[clamp(33px,2vw+27px,56px)] leading-[1.06] font-[750] tracking-[-0.032em] text-balance rtl:leading-[1.3] rtl:tracking-normal",
      className,
    )}
  />
);

/** The title of a `rail`: long Spanish and Arabic words must fit the column. */
export const RailTitle = ({
  className,
  ...props
}: ComponentProps<typeof HomeTitle>) => (
  <HomeTitle
    {...props}
    className={cn(
      "md:text-[clamp(33px,1.2vw+23px,44px)] xl:ltr:text-[clamp(42px,2vw+19px,52px)]",
      className,
    )}
  />
);

export const textLink =
  "focus-visible:ring-ring/50 inline-flex min-h-11 items-center rounded-sm font-bold underline decoration-1 underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-[3px]";
