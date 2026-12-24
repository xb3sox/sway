import * as React from "react";
import { Heading, Preview, Text } from "react-email";

import { getTranslation } from "@workspace/i18n/server";
import { getOrigin } from "@workspace/shared/utils";

import { Button } from "../_components/button";
import { Layout } from "../_components/layout/layout";

import type {
  EmailVariables,
  EmailTemplate,
  CommonEmailProps,
} from "../../types";

type Props = EmailVariables[typeof EmailTemplate.MAGIC_LINK] & CommonEmailProps;

export const MagicLink = async ({ url, locale }: Props) => {
  const { t } = await getTranslation({ locale, ns: "auth" });
  const origin = getOrigin(url);

  return (
    <Layout origin={origin} locale={locale}>
      <Preview>{t("login.magicLink.email.preview")}</Preview>
      <Heading className="m-0 mb-4 text-2xl leading-tight font-semibold">
        {t("login.magicLink.email.subject")}
      </Heading>

      <Text>{t("login.magicLink.email.body")}</Text>

      <Button href={url}>{t("login.magicLink.email.cta")}</Button>

      <Text>{t("login.magicLink.email.or")}</Text>

      <code
        dir="ltr"
        className="em-code border-border bg-muted inline-block rounded-lg border border-solid px-4 py-3 font-mono text-xs break-all"
      >
        {url}
      </code>

      <Text className="em-muted text-muted-foreground">
        {t("login.magicLink.email.disclaimer")}
      </Text>
    </Layout>
  );
};

MagicLink.subject = async ({ locale }: CommonEmailProps) => {
  const { t } = await getTranslation({ locale, ns: "auth" });
  return t("login.magicLink.email.subject");
};

MagicLink.PreviewProps = {
  url: "http://localhost:3000/api/auth/magic-link/verify?token=123&callbackURL=/dashboard",
  locale: "en",
};

export default MagicLink;
