import * as React from "react";
import { Heading, Preview, Row, Column } from "react-email";

import { isKey } from "@workspace/i18n";
import { getTranslation } from "@workspace/i18n/server";

import { Layout } from "./_components/layout/layout";

import type { CommonEmailProps, EmailTemplate } from "../types";
import type { EmailVariables } from "../types";

type Props = EmailVariables[typeof EmailTemplate.CONTACT_FORM];

/** The topic's label, e.g. "Billing or refund"; unknown topics pass through. */
const topicLabel = async (topic: string, locale?: string) => {
  const { t, i18n } = await getTranslation({ locale, ns: "marketing" });
  const key = `contact.form.topic.options.${topic}`;
  return isKey(key, i18n, "marketing") ? t(key) : topic;
};

export const ContactForm = async (props: Props & CommonEmailProps) => {
  const { t, i18n } = await getTranslation({ ns: ["common", "marketing"] });
  const topic = props.topic && (await topicLabel(props.topic, props.locale));

  return (
    <Layout>
      <Preview>{t("contact.email.subject")}</Preview>
      <Heading className="m-0 mb-4 text-2xl leading-tight font-semibold tracking-tight">
        {t("contact.email.body")}
      </Heading>

      {Object.entries(props).map(([key, value]) => (
        <Row key={key}>
          <Column>
            <strong>
              {isKey(key, i18n, "common") ? t(`common:${key}`) : key}
            </strong>
            : {key === "topic" ? topic : value}
          </Column>
        </Row>
      ))}
    </Layout>
  );
};

ContactForm.subject = async ({
  topic,
  locale,
}: Partial<Props> & CommonEmailProps) => {
  const { t } = await getTranslation({ locale, ns: "marketing" });
  const subject = t("contact.email.subject");
  return topic ? `[${await topicLabel(topic, locale)}] ${subject}` : subject;
};

ContactForm.PreviewProps = {
  topic: "billing",
  name: "John Doe",
  email: "john.doe@example.com",
  message: "Hello, I'm interested in your services.",
};

export default ContactForm;
