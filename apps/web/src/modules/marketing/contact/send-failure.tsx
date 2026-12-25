"use client";

import { useOffline } from "next/offline";

import { Trans, useTranslation } from "@workspace/i18n";
import { captureException } from "@workspace/monitoring-web";
import { FieldError } from "@workspace/ui-web/field";

/**
 * Why a support form did not send. The server only names the reason; the
 * page, which knows its language, has the words.
 */
export type SendError = "failed" | "invalid" | "tooMany";

export interface SendResult {
  readonly error: SendError | null;
}

/** An action that breaks is a failure to explain, not a page to lose. */
export const trySend = async (
  send: () => Promise<SendResult>,
): Promise<SendResult> => {
  try {
    return await send();
  } catch (error) {
    captureException(error);
    return { error: "failed" };
  }
};

interface SendFailureProps extends SendResult {
  readonly isSending: boolean;
  readonly supportEmail: string;
}

/** Beside the form, read out loud, and there until the next try. */
export const SendFailure = ({
  error,
  isSending,
  supportEmail,
}: SendFailureProps) => {
  const { t } = useTranslation("marketing");
  // Next.js holds the message and sends it when the connection is back.
  const isWaiting = useOffline() && isSending;
  const reason = isWaiting ? "offline" : isSending ? null : error;

  return reason ? (
    <FieldError data-slot="form-error">
      <Trans
        t={t}
        i18nKey={`contact.form.error.${reason}`}
        values={{ email: supportEmail }}
        components={{ email: <SupportLink email={supportEmail} /> }}
      />
    </FieldError>
  ) : null;
};

interface SupportLinkProps {
  readonly email: string;
  readonly children?: React.ReactNode;
}

const SupportLink = ({ email, children }: SupportLinkProps) => (
  <a
    href={`mailto:${email}`}
    dir="ltr"
    className="font-medium underline underline-offset-4"
  >
    {children}
  </a>
);
