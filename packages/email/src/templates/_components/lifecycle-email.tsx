import { Heading, Hr, Link, Preview, Text } from "react-email";

import { getTranslation } from "@workspace/i18n/server";
import { getOrigin } from "@workspace/shared/utils";

import { Button } from "./button";
import { colors, Layout } from "./layout/layout";

import type { CommonEmailProps } from "../../types";

type LifecycleKey =
  | "welcome"
  | "activation"
  | "trialEnding"
  | "trialEnded"
  | "winBack"
  | "waitlistLaunch";

export interface LifecycleEmailProps extends CommonEmailProps {
  readonly url: string;
  readonly unsubscribeUrl: string;
}

/** Builds a lifecycle (marketing) email: copy from `email:lifecycle.<key>`, CTA and unsubscribe footer. */
export const createLifecycleEmail = (key: LifecycleKey) => {
  const Email = async ({
    url,
    unsubscribeUrl,
    locale,
  }: LifecycleEmailProps) => {
    const { t } = await getTranslation({ locale, ns: "email" });

    return (
      <Layout origin={getOrigin(url)} locale={locale}>
        <Preview>{t(`lifecycle.${key}.preview`)}</Preview>
        <Heading className="m-0 mb-4 text-2xl leading-tight font-semibold">
          {t(`lifecycle.${key}.heading`)}
        </Heading>

        <Text>{t(`lifecycle.${key}.body`)}</Text>
        <Text>{t(`lifecycle.${key}.detail`)}</Text>

        <Button href={url}>{t(`lifecycle.${key}.cta`)}</Button>

        <Hr
          className="em-rule mt-10"
          // Its own default line is not a theme color.
          style={{ borderTop: `1px solid ${colors.border}` }}
        />
        <Text className="em-muted text-muted-foreground text-xs">
          {t(
            key === "waitlistLaunch"
              ? "lifecycle.footer.waitlistReason"
              : "lifecycle.footer.reason",
          )}{" "}
          <Link
            href={unsubscribeUrl}
            className="em-muted text-muted-foreground"
            style={{ textDecoration: "underline" }}
          >
            {t("lifecycle.footer.unsubscribe")}
          </Link>
        </Text>
        <Text className="em-muted text-muted-foreground text-xs">
          {t("lifecycle.footer.disclaimer")}
        </Text>
      </Layout>
    );
  };

  Email.subject = async ({ locale }: CommonEmailProps) => {
    const { t } = await getTranslation({ locale, ns: "email" });
    return t(`lifecycle.${key}.subject`);
  };

  Email.PreviewProps = {
    url: "http://localhost:3000/dashboard",
    unsubscribeUrl: "http://localhost:3000/api/email/unsubscribe?token=123",
    locale: "en",
  };

  return Email;
};
