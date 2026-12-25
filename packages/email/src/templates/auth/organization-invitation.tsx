import * as React from "react";
import { Heading, Preview, Text } from "react-email";

import { Trans } from "@workspace/i18n";
import { getTranslation } from "@workspace/i18n/server";
import { getOrigin } from "@workspace/shared/utils";

import { toPlainName } from "../../utils/name";
import { Button } from "../_components/button";
import { Layout } from "../_components/layout/layout";

import type {
  EmailVariables,
  EmailTemplate,
  CommonEmailProps,
} from "../../types";

type Props = EmailVariables[typeof EmailTemplate.ORGANIZATION_INVITATION] &
  CommonEmailProps;

export const OrganizationInvitation = async ({
  url,
  locale,
  ...names
}: Props) => {
  const inviter = toPlainName(names.inviter);
  const organization = toPlainName(names.organization);
  const { t } = await getTranslation({ locale, ns: "organization" });
  const origin = getOrigin(url);

  return (
    <Layout origin={origin} locale={locale}>
      <Preview>{t("members.invite.email.preview", { inviter })}</Preview>
      <Heading className="m-0 mb-4 text-2xl leading-tight font-semibold">
        {t("members.invite.email.subject")}
      </Heading>

      <Text>
        <Trans
          i18nKey="members.invite.email.body"
          ns="organization"
          values={{ inviter, organization }}
          components={{
            bold: <strong />,
          }}
        />
      </Text>

      <Button href={url}>
        {t("members.invite.email.cta", { organization })}
      </Button>

      <Text>{t("members.invite.email.or")}</Text>

      <code
        dir="ltr"
        className="em-code border-border bg-muted inline-block rounded-lg border border-solid px-4 py-3 font-mono text-xs break-all"
      >
        {url}
      </code>

      <Text className="em-muted text-muted-foreground">
        {t("members.invite.email.disclaimer")}
      </Text>
    </Layout>
  );
};

OrganizationInvitation.subject = async ({ locale }: CommonEmailProps) => {
  const { t } = await getTranslation({ locale, ns: "organization" });
  return t("members.invite.email.subject");
};

OrganizationInvitation.PreviewProps = {
  url: "http://localhost:3000/auth/join?invitationId=h4zI2pKJrQkP5NQljdA8W57wG0V8LHrv",
  locale: "en",
  inviter: "John Doe",
  organization: "Acme Inc",
};

export default OrganizationInvitation;
