"use client";

import { motion } from "motion/react";
import Image from "next/image";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";

import { panelCapture, tinderHost } from "~/modules/marketing/home/content";
import { PlayButton, useLoop } from "~/modules/marketing/home/demo-loop";

import type { ReactNode } from "react";
import type { HeroScene } from "~/modules/marketing/home/content";

/**
 * A browser window with the panel docked beside the page. The page sketch and
 * the panel move together: a profile, the match list, then one chat.
 */
export const HeroFrame = ({ scenes }: { scenes: readonly HeroScene[] }) => {
  const { t } = useTranslation("marketing");
  const [ref, loop] = useLoop({ steps: scenes.length, ms: 3600, rest: 0 });

  return (
    <div
      ref={ref}
      className="bg-card relative overflow-hidden rounded-2xl border"
    >
      <div
        aria-hidden="true"
        className="hidden items-center gap-3 border-b px-4 py-2.5 sm:flex"
      >
        <span className="flex gap-1.5">
          <span className="bg-muted size-2.5 rounded-full" />
          <span className="bg-muted size-2.5 rounded-full" />
          <span className="bg-muted size-2.5 rounded-full" />
        </span>
        <span
          dir="ltr"
          className="bg-muted text-muted-foreground mx-auto flex h-6 w-1/2 items-center justify-center rounded-md text-xs"
        >
          {tinderHost}
        </span>
        <span className="w-10" />
      </div>
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div aria-hidden="true" className="relative hidden sm:block">
          {scenes.map(({ page }, index) => (
            <Layer key={page} isActive={loop.step === index} fade={loop.fade}>
              {sketches[page]}
            </Layer>
          ))}
        </div>
        <div className="relative col-span-2 aspect-[4/5] overflow-hidden sm:col-span-1 sm:border-s">
          {scenes.map(({ src, alt, page }, index) => (
            <Layer key={src} isActive={loop.step === index} fade={loop.fade}>
              <Image
                src={src}
                alt={t(alt)}
                width={panelCapture.width}
                height={panelCapture.height}
                sizes="(max-width: 640px) 420px, 360px"
                className={cn(
                  "absolute inset-x-0 top-0 h-auto w-full",
                  page === "chat" && "-translate-y-[23%]",
                )}
                loading={index === 0 ? "eager" : "lazy"}
                fetchPriority={index === 0 ? "high" : "auto"}
              />
            </Layer>
          ))}
        </div>
      </div>
      {scenes.length > 1 && <PlayButton loop={loop} />}
    </div>
  );
};

const Layer = ({
  isActive,
  fade,
  children,
}: {
  isActive: boolean;
  fade: number;
  children: ReactNode;
}) => (
  <motion.div
    initial={false}
    animate={{ opacity: isActive ? 1 : 0 }}
    transition={{ duration: fade, ease: "easeOut" }}
    aria-hidden={!isActive}
    className="absolute inset-0"
  >
    {children}
  </motion.div>
);

/** Grey sketches of the page beside the panel: shapes only, no Tinder UI. */
const sketches = {
  profile: (
    <div className="flex h-full flex-col gap-3 p-4">
      <span className="bg-muted aspect-[3/4] w-full rounded-xl" />
      <span className="bg-muted h-3 w-2/3 rounded-full" />
      <span className="bg-muted h-3 w-1/2 rounded-full" />
      <span className="mt-auto flex justify-center gap-3">
        <span className="bg-muted size-9 rounded-full" />
        <span className="bg-muted size-9 rounded-full" />
        <span className="bg-muted size-9 rounded-full" />
      </span>
    </div>
  ),
  list: (
    <div className="flex h-full flex-col gap-4 p-4">
      <span className="bg-muted h-3 w-1/3 rounded-full" />
      {[0, 1, 2, 3, 4].map((row) => (
        <span key={row} className="flex items-center gap-3">
          <span className="bg-muted size-9 shrink-0 rounded-full" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="bg-muted h-2.5 w-1/2 rounded-full" />
            <span className="bg-muted h-2.5 w-4/5 rounded-full" />
          </span>
        </span>
      ))}
    </div>
  ),
  chat: (
    <div className="flex h-full flex-col gap-3 p-4">
      <span className="flex items-center gap-3">
        <span className="bg-muted size-9 rounded-full" />
        <span className="bg-muted h-3 w-1/3 rounded-full" />
      </span>
      <span className="bg-muted mt-2 h-8 w-3/5 rounded-2xl" />
      <span className="bg-primary/25 ms-auto h-8 w-2/3 rounded-2xl" />
      <span className="bg-muted h-8 w-1/2 rounded-2xl" />
      <span className="bg-muted mt-auto h-9 w-full rounded-full" />
    </div>
  ),
} as const;
