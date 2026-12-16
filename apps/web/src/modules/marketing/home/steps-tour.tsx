"use client";

import { motion } from "motion/react";
import Image from "next/image";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";

import { panelCapture, steps } from "~/modules/marketing/home/content";
import { PlayButton, useLoop } from "~/modules/marketing/home/demo-loop";

const STEP_MS = 4000;

/** The three steps play in turn; picking one stops the loop there. */
export const StepsTour = () => {
  const { t } = useTranslation("marketing");
  const [ref, loop] = useLoop({ steps: steps.length, ms: STEP_MS, rest: 0 });

  return (
    <div
      ref={ref}
      className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-12"
    >
      <ol className="order-2 flex flex-col gap-3 lg:order-1">
        {steps.map(({ key }, index) => {
          const isActive = loop.step === index;
          return (
            <li key={key}>
              <button
                type="button"
                aria-current={isActive ? "step" : undefined}
                onClick={() => {
                  loop.select(index);
                }}
                className={cn(
                  "focus-visible:ring-ring relative flex w-full gap-4 overflow-hidden rounded-xl border p-5 text-start transition-colors duration-200 outline-none focus-visible:ring-2",
                  isActive
                    ? "bg-card border-primary/40"
                    : "hover:bg-card border-transparent",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-colors duration-200",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "bg-primary/10 text-primary",
                  )}
                >
                  {index + 1}
                </span>
                <span className="flex flex-col gap-1.5">
                  <span
                    role="heading"
                    aria-level={3}
                    className="text-lg leading-tight font-semibold"
                  >
                    {t(`steps.step.${key}.title`)}
                  </span>
                  <span className="text-muted-foreground text-pretty">
                    {t(`steps.step.${key}.body`)}
                  </span>
                </span>
                {isActive && loop.isRunning && (
                  <motion.span
                    key={key}
                    aria-hidden="true"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: STEP_MS / 1000, ease: "linear" }}
                    className="bg-primary absolute inset-x-0 bottom-0 h-0.5 origin-left rtl:origin-right"
                  />
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="bg-card relative order-1 mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-xl border lg:order-2">
        {steps.map(({ key, image, anchor }, index) => (
          <motion.div
            key={key}
            initial={false}
            animate={{ opacity: loop.step === index ? 1 : 0 }}
            transition={{ duration: loop.fade, ease: "easeOut" }}
            aria-hidden={loop.step !== index}
            className="absolute inset-0"
          >
            <Image
              src={image}
              alt={t(`steps.step.${key}.alt`)}
              width={panelCapture.width}
              height={panelCapture.height}
              sizes="(max-width: 768px) 90vw, 384px"
              className={cn(
                "absolute inset-x-0 top-0 h-auto w-full",
                anchor === "draft" && "-translate-y-[23%]",
              )}
            />
          </motion.div>
        ))}
        <PlayButton loop={loop} />
      </div>
    </div>
  );
};
