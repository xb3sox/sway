"use client";

import { isPlusOnSale, PREMIUM_TRIAL_DAYS } from "@workspace/billing";
import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui-web/accordion";

import { TurboLink } from "~/modules/common/turbo-link";

import { getBillingFaq, refundPolicyHref } from "./content";

export const BillingFaq = () => {
  const { t } = useTranslation("billing");

  return (
    <div id="billing-faq" className="flex w-full max-w-2xl flex-col gap-4">
      <h2 className="text-center text-2xl font-semibold tracking-tight">
        {t("pricing.faq.title")}
      </h2>
      <Accordion multiple>
        {getBillingFaq(isPlusOnSale()).map((key) => (
          <AccordionItem key={key} value={key}>
            <AccordionTrigger className="text-base">
              {t(`pricing.faq.${key}.question`)}
            </AccordionTrigger>
            <AccordionContent className="text-base">
              {t(`pricing.faq.${key}.answer`, {
                monthDays: PREMIUM_TRIAL_DAYS.month,
                yearDays: PREMIUM_TRIAL_DAYS.year,
              })}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      <RefundPolicyLink className="self-center" />
    </div>
  );
};

export const RefundPolicyLink = ({ className }: { className?: string }) => {
  const { t } = useTranslation("billing");

  return (
    <TurboLink
      href={refundPolicyHref}
      className={cn(
        "text-muted-foreground hover:text-foreground text-sm underline underline-offset-4",
        className,
      )}
    >
      {t("pricing.refundLink")}
    </TurboLink>
  );
};
