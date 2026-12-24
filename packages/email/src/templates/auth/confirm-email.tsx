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

type Props = EmailVariables[typeof EmailTemplate.CONFIRM_EMAIL] &
  CommonEmailProps;

export const ConfirmEmail = async ({ url, locale }: Props) => {
  const { t } = await getTranslation({ locale, ns: "auth" });
  const origin = getOrigin(url);

  return (
    <Layout origin={origin} locale={locale}>
      <Preview>{t("account.email.confirm.email.preview")}</Preview>
      <Heading className="m-0 mb-4 text-2xl leading-tight font-semibold">
        {t("account.email.confirm.email.subject")}
      </Heading>

      <Text>{t("account.email.confirm.email.body")}</Text>

      <Button href={url}>{t("account.email.confirm.email.cta")}</Button>

      <Text>{t("account.email.confirm.email.or")}</Text>

      <code
        dir="ltr"
        className="em-code border-border bg-muted inline-block rounded-lg border border-solid px-4 py-3 font-mono text-xs break-all"
      >
        {url}
      </code>

      <Text className="em-muted text-muted-foreground">
        {t("account.email.confirm.email.disclaimer")}
      </Text>
    </Layout>
  );
};

ConfirmEmail.subject = async ({ locale }: CommonEmailProps) => {
  const { t } = await getTranslation({ locale, ns: "auth" });
  return t("account.email.confirm.email.subject");
};

ConfirmEmail.PreviewProps = {
  url: "http://localhost:3000/api/auth/verify-email?token=123&callbackURL=/dashboard",
  locale: "en",
};

export default ConfirmEmail;
