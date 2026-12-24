import { reportFailure } from "@workspace/monitoring-web/server";
import { logger } from "@workspace/shared/logger";

import { strategy } from "./providers";
import { getTemplate } from "./templates";

import type { EmailTemplate, EmailVariables } from "./types";

const sendEmail = async <T extends EmailTemplate>({
  to,
  template,
  locale,
  variables,
  headers,
}: {
  to: string;
  template: T;
  variables: EmailVariables[T];
  locale?: string;
  headers?: Record<string, string>;
}) => {
  logger.info(`Sending email ${template} to ${to}`);

  try {
    const { html, text, subject } = await getTemplate({
      id: template,
      variables,
      locale,
    });

    const result = await strategy.send({
      to,
      subject,
      html,
      text,
      headers,
    });
    logger.info(`Email sent successfully to ${to}`);

    return result;
  } catch (error) {
    logger.error(error, `Failed to send email ${template} to ${to}`);
    reportFailure(error, { area: "email" });
    throw error;
  }
};

export { sendEmail };
