import * as React from "react";
import { Heading, Preview, Row, Column } from "react-email";

import { isKey } from "@workspace/i18n";
import { getTranslation } from "@workspace/i18n/server";

import { Layout } from "./_components/layout/layout";

import type { CommonEmailProps, EmailTemplate } from "../types";
import type { EmailVariables } from "../types";

/** The form has no link of its own to take the site's address from. */
const SITE_URL = "https://www.yovlo.co";

type Props = EmailVariables[typeof EmailTemplate.CONTACT_FORM];

/** The topic's label, e.g. "Billing or refund"; unknown topics pass through. */
const topicLabel = async (topic: string, locale?: string) => {
  const { t, i18n } = await getTranslation({ locale, ns: "marketing" });
  const key = `contact.form.topic.options.${topic}`;
  return isKey(key, i18n, "marketing") ? t(key) : topic;
};

export const ContactForm = async (props: Props & CommonEmailProps) => {
  const { t, i18n } = await getTranslation({
    locale: props.locale,
    ns: ["common", "marketing"],
  });
  const topic = props.topic && (await topicLabel(props.topic, props.locale));

  // Only what was sent: no "locale" row, no empty "topic" row.
  const fields = Object.entries(props).filter(
    ([key, value]) => key !== "locale" && value !== undefined,
  );

  return (
    <Layout origin={SITE_URL} locale={props.locale}>
      <Preview>{t("contact.email.subject")}</Preview>
      <Heading className="m-0 mb-4 text-2xl leading-tight font-semibold">
        {t("contact.email.body")}
      </Heading>

      {fields.map(([key, value]) => (
        <Row key={key}>
          <Column>
            <strong>
              {key === "topic"
                ? t("marketing:contact.form.topic.label")
                : isKey(key, i18n, "common")
                  ? t(`common:${key}`)
                  : key}
            </strong>
            : <span dir="auto">{key === "topic" ? topic : value}</span>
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
