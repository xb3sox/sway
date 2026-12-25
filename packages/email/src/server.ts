import { randomUUID } from "node:crypto";

import { reportFailure } from "@workspace/monitoring-web/server";
import { logger } from "@workspace/shared/logger";

import { strategy } from "./providers";
import { getTemplate } from "./templates";

import type { EmailTemplate, EmailVariables } from "./types";

/** The provider's code for a failure, never its words (see `error.ts`). */
const toCode = (error: unknown) => {
  if (!(error instanceof Error)) return undefined;
  if ("code" in error) return error.code;
  return "statusCode" in error ? error.statusCode : error.name;
};

const sendEmail = async <T extends EmailTemplate>({
  to,
  template,
  locale,
  variables,
}: {
  to: string;
  template: T;
  variables: EmailVariables[T];
  locale?: string;
}) => {
  // Ties the lines about one email together, without its address.
  const id = randomUUID();
  logger.info(`Sending email ${template}`, { id });

  try {
    const { html, text, subject } = await getTemplate({
      id: template,
      variables,
      locale,
    });

    const result = await strategy.send({ to, subject, html, text });
    logger.info(`Email ${template} sent`, { id });

    return result;
  } catch (error) {
    logger.error(`Failed to send email ${template}`, {
      id,
      code: toCode(error),
    });
    reportFailure(error, { area: "email" });
    throw error;
  }
};

export { sendEmail };
