import * as React from "react";
import { Heading, Link, Preview, Text } from "react-email";

import { getTranslation } from "@workspace/i18n/server";
import { getOrigin } from "@workspace/shared/utils";

import { Button } from "../_components/button";
import { Layout } from "../_components/layout/layout";

import type {
  EmailVariables,
  EmailTemplate,
  CommonEmailProps,
} from "../../types";

type Props = EmailVariables[typeof EmailTemplate.EXISTING_ACCOUNT] &
  CommonEmailProps;

export const ExistingAccount = async ({ url, resetUrl, locale }: Props) => {
  const { t } = await getTranslation({ locale, ns: "auth" });
  const origin = getOrigin(url);

  return (
    <Layout origin={origin} locale={locale}>
      <Preview>{t("account.email.existing.preview")}</Preview>
      <Heading className="m-0 mb-4 text-2xl leading-tight font-semibold">
        {t("account.email.existing.subject")}
      </Heading>

      <Text>{t("account.email.existing.body")}</Text>

      <Button href={url}>{t("login.cta")}</Button>

      <Text>
        {t("account.password.forgot.label")}{" "}
        <Link
          href={resetUrl}
          className="em-link text-foreground"
          style={{ textDecoration: "underline" }}
        >
          {t("account.password.update.email.cta")}
        </Link>
      </Text>

      <Text className="em-muted text-muted-foreground">
        {t("account.email.existing.disclaimer")}
      </Text>
    </Layout>
  );
};

ExistingAccount.subject = async ({ locale }: CommonEmailProps) => {
  const { t } = await getTranslation({ locale, ns: "auth" });
  return t("account.email.existing.subject");
};

ExistingAccount.PreviewProps = {
  url: "http://localhost:3000/auth/login",
  resetUrl: "http://localhost:3000/auth/password/forgot",
  locale: "en",
};

export default ExistingAccount;
